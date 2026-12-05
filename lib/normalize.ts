// Don't trust the AI's spelling (spec v4). Called by /api/extract before saving,
// and again when the caregiver edits a record on the review screen.
import {
  PANELS,
  type Allergy,
  type Condition,
  type Extracted,
  type ExtractResponse,
  type FollowUp,
  type Lang,
  type Medicine,
  type Panel,
  type RecordType,
  type Test,
} from "./types";

const RECORD_TYPES: RecordType[] = ["discharge_summary", "prescription", "lab_report", "pharmacy_bill", "other"];

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());
const arr = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === "object") : [];

/** Case-insensitive match to the fixed panel list ("Thyroid function test" -> Thyroid); anything else -> "Other". */
export function normalizePanel(v: unknown): Panel {
  const s = str(v).toLowerCase().replace(/\s+/g, " ");
  return (
    PANELS.find((p) => p.toLowerCase() === s) ??
    PANELS.find((p) => p !== "Other" && s.startsWith(p.toLowerCase())) ??
    "Other"
  );
}

/** Trim, collapse spaces, Title Case. Empty -> null (caregiver fills it in). */
export function normalizeGeneric(v: unknown): string | null {
  const s = str(v).replace(/\s+/g, " ");
  if (!s || s.toLowerCase() === "null") return null;
  return s.toLowerCase().replace(/(^|[\s(/+-])(\p{L})/gu, (_, sep: string, c: string) => sep + c.toUpperCase());
}

/** Compare two generics case-insensitively (rules 1–2). */
export function sameGeneric(a: string | null, b: string | null): boolean {
  return !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();
}

/** Rule 2 helper: "40 mg" = "40mg", and a bare number means mg ("75" = "75 mg", change log C6). */
export function normalizeDose(dose: string): string {
  const d = dose.toLowerCase().replace(/\s+/g, "");
  return /^\d+(\.\d+)?$/.test(d) ? `${d}mg` : d;
}

function normalizeDate(v: unknown): string | null {
  const s = str(v);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
}

export function normalizeExtracted(raw: unknown): Extracted {
  const e = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  const medicines: Medicine[] = arr(e.medicines)
    .map((m) => ({
      name: str(m.name),
      generic: normalizeGeneric(m.generic),
      dose: str(m.dose),
      frequency: str(m.frequency),
      source_text: str(m.source_text),
    }))
    .filter((m) => m.name || m.generic);

  const named = (x: Record<string, unknown>) => ({ name: str(x.name), source_text: str(x.source_text) });
  const conditions: Condition[] = arr(e.conditions).map(named).filter((c) => c.name);
  const allergies: Allergy[] = arr(e.allergies).map(named).filter((a) => a.name);

  const tests: Test[] = arr(e.tests)
    .map((t) => ({
      name: str(t.name),
      panel: normalizePanel(t.panel),
      value: str(t.value),
      unit: str(t.unit),
      date: normalizeDate(t.date),
      source_text: str(t.source_text),
    }))
    .filter((t) => t.name);

  const follow_up: FollowUp[] = arr(e.follow_up).map((f) => {
    const base = { text: str(f.text), source_text: str(f.source_text) };
    return str(f.kind).toLowerCase() === "test"
      ? { kind: "test" as const, test_name: normalizePanel(f.test_name), ...base }
      : { kind: "visit" as const, test_name: null, ...base };
  });

  return { medicines, conditions, allergies, tests, follow_up };
}

/** Clean the whole /api/extract answer: enums, dates, and every extracted item. */
export function normalizeExtractResponse(raw: unknown): ExtractResponse {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const type = str(r.type).toLowerCase() as RecordType;
  const language: Lang = str(r.language).toLowerCase() === "ta" ? "ta" : "en";
  return {
    provider: str(r.provider) || null,
    type: RECORD_TYPES.includes(type) ? type : "other",
    record_date: normalizeDate(r.record_date),
    language,
    extracted: normalizeExtracted(r.extracted),
  };
}
