// One summary builder (spec v4). /api/summary and /api/share both call buildSummary, so they can't drift.
// Applies SUMMARY RULES 1–7 in code. Facts only: no advice, no scores, no "risk" words.
import { isHighAttention } from "./high-attention";
import { normalizeDose } from "./normalize";
import type {
  Gap,
  Lang,
  MedicalRecord,
  NeedsCheckingMedicine,
  NotYetChecked,
  Source,
  Summary,
  SummaryAllergy,
  SummaryCondition,
  SummaryFollowUp,
  SummaryMedicine,
  SummaryTest,
  VisitType,
} from "./types";

const key = (s: string) => s.trim().toLowerCase();
const dateOf = (r: MedicalRecord) => r.record_date ?? ""; // undated records sort as oldest

/** Oldest first; same date -> earlier created_at first. */
function byDate(a: MedicalRecord, b: MedicalRecord) {
  return dateOf(a).localeCompare(dateOf(b)) || a.created_at.localeCompare(b.created_at);
}

function source(r: MedicalRecord, source_text: string): Source {
  return { record_id: r.id, provider: r.provider, record_date: r.record_date, source_text };
}

const TYPE_LABEL: Record<MedicalRecord["type"], string> = {
  discharge_summary: "discharge summary",
  prescription: "prescription",
  lab_report: "lab report",
  pharmacy_bill: "bill",
  other: "record",
};

/** "2026-10-08" -> "08 Oct 2026" */
function fmt(d: string | null): string {
  if (!d) return "undated";
  const [y, m, day] = d.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${day} ${months[Number(m) - 1] ?? m} ${y}`;
}

/**
 * Build the visit summary from ALL records (confirmed + ai_read).
 * Only confirmed records feed the facts and rules; ai_read records are listed as "not yet checked".
 */
export function buildSummary(records: MedicalRecord[], visitType: VisitType, language: Lang = "en"): Summary {
  const confirmed = records.filter((r) => r.status === "confirmed").sort(byDate);
  const unchecked = records.filter((r) => r.status === "ai_read").sort(byDate);

  // Rule 1: current medicine per generic = latest prescription / discharge summary that has it.
  const current = new Map<string, SummaryMedicine>();
  const currentRecord = new Map<string, MedicalRecord>();
  for (const r of confirmed) {
    if (r.type !== "prescription" && r.type !== "discharge_summary") continue;
    for (const m of r.extracted.medicines) {
      if (!m.generic) continue; // rule 7
      const k = key(m.generic);
      current.set(k, {
        name: m.name,
        generic: m.generic,
        dose: m.dose,
        frequency: m.frequency,
        high_attention: isHighAttention(m.generic),
        ...source(r, m.source_text),
      });
      currentRecord.set(k, r);
    }
  }

  const gaps: Gap[] = [];

  // Rule 2: a record dated AFTER the latest prescription shows a different dose for the same generic.
  for (const [k, med] of current) {
    const rx = currentRecord.get(k)!;
    let later: SummaryMedicine | null = null;
    let laterType: MedicalRecord["type"] = "other";
    for (const r of confirmed) {
      if (!r.record_date || !rx.record_date || r.record_date <= rx.record_date) continue;
      for (const m of r.extracted.medicines) {
        if (!m.generic || key(m.generic) !== k || !m.dose) continue;
        if (normalizeDose(m.dose) !== normalizeDose(med.dose)) {
          laterType = r.type;
          later = { name: m.name, generic: m.generic, dose: m.dose, frequency: m.frequency, high_attention: med.high_attention, ...source(r, m.source_text) };
        }
      }
    }
    if (later) {
      const asWritten = key(later.name) !== key(later.generic) ? ` (as "${later.name}")` : "";
      gaps.push({
        kind: "dose_mismatch",
        medicine: med.generic,
        prescribed: med,
        later,
        message: `${med.generic}: ${med.dose} on the ${med.provider} ${TYPE_LABEL[rx.type]} (${fmt(med.record_date)}); ${later.dose}${asWritten} on the ${later.provider} ${TYPE_LABEL[laterType]} (${fmt(later.record_date)}). The doses differ.`,
      });
    }
  }

  // Rule 3: follow-up test with no lab report of that panel dated after the follow-up's record.
  const follow_ups: SummaryFollowUp[] = [];
  const flaggedPanels = new Map<string, Gap>();
  for (const r of confirmed) {
    for (const f of r.extracted.follow_up) {
      const fu = { ...f, ...source(r, f.source_text) } as SummaryFollowUp;
      follow_ups.push(fu);
      if (f.kind !== "test") continue;
      const done = confirmed.some(
        (lab) =>
          lab.type === "lab_report" &&
          !!lab.record_date &&
          !!r.record_date &&
          lab.record_date > r.record_date &&
          lab.extracted.tests.some((t) => t.panel === f.test_name),
      );
      const k = key(f.test_name);
      if (done) {
        flaggedPanels.delete(k); // a later follow-up for the same panel that was done replaces an older flag
      } else {
        flaggedPanels.set(k, {
          kind: "missing_follow_up_test",
          follow_up: fu,
          message: `Follow-up "${f.text}" (${r.provider}, ${fmt(r.record_date)}): no ${f.test_name} report after that date is in the records.`,
        });
      }
    }
  }
  gaps.push(...flaggedPanels.values());

  // Facts, each cited.
  const conditions = dedupe(
    confirmed.flatMap((r) => r.extracted.conditions.map((c): SummaryCondition => ({ name: c.name, ...source(r, c.source_text) }))),
    (c) => key(c.name),
  );
  const allergies = dedupe(
    confirmed.flatMap((r) => r.extracted.allergies.map((a): SummaryAllergy => ({ name: a.name, ...source(r, a.source_text) }))),
    (a) => key(a.name),
  );
  const key_tests = dedupe(
    confirmed.flatMap((r) =>
      r.extracted.tests.map((t): SummaryTest => ({ ...t, ...source(r, t.source_text), date: t.date ?? r.record_date })),
    ),
    (t) => key(t.name),
  );

  // Rule 4
  if (allergies.length === 0) {
    gaps.push({ kind: "no_allergy_recorded", message: "No allergy is recorded in any checked record." });
  }

  // Rule 7: medicines with no generic yet.
  const needs_checking: NeedsCheckingMedicine[] = confirmed.flatMap((r) =>
    r.extracted.medicines
      .filter((m) => !m.generic)
      .map((m) => ({ name: m.name, dose: m.dose, frequency: m.frequency, ...source(r, m.source_text) })),
  );

  // Rule 6
  const not_yet_checked: NotYetChecked[] = unchecked.map((r) => ({
    record_id: r.id,
    provider: r.provider,
    record_date: r.record_date,
    type: r.type,
  }));

  const lastDischarge = confirmed.filter((r) => r.type === "discharge_summary").at(-1);
  const last_discharge: Source | null = lastDischarge
    ? source(lastDischarge, lastDischarge.extracted.conditions[0]?.source_text ?? "Discharge summary")
    : null;

  // Ordering. Newest first everywhere; Emergency puts blood thinners and insulin first (rule 5).
  const newestFirst = <T extends { record_date: string | null }>(a: T, b: T) =>
    (b.record_date ?? "").localeCompare(a.record_date ?? "");
  const medicines = [...current.values()].sort(newestFirst);
  if (visitType === "emergency") medicines.sort((a, b) => Number(b.high_attention) - Number(a.high_attention));

  return {
    visit_type: visitType,
    language,
    medicines,
    needs_checking,
    conditions: conditions.sort(newestFirst),
    allergies: allergies.sort(newestFirst),
    key_tests: key_tests.sort(newestFirst),
    follow_ups: follow_ups.sort(newestFirst),
    last_discharge,
    gaps,
    not_yet_checked,
    generated_at: new Date().toISOString(),
  };
}

/** Keep the newest item per key (input is oldest first). */
function dedupe<T>(items: T[], k: (x: T) => string): T[] {
  const m = new Map<string, T>();
  for (const x of items) {
    const kk = k(x);
    m.delete(kk);
    m.set(kk, x);
  }
  return [...m.values()];
}
