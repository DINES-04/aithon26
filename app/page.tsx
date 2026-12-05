"use client";

// Dashboard (home). One look at the patient: what is on record, what to look at together, and every record in order.
// Reads the same confirmed-records summary the doctor gets, so nothing here can disagree with the share.
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { fmtDate } from "@/components/ui/Cited";
import { useLang } from "@/components/ui/lang";
import { Stamp } from "@/components/ui/Stamp";
import { getRecords, getSummary } from "@/lib/api-client";
import { CAREGIVER, PATIENT } from "@/lib/patient";
import type { MedicalRecord, Summary } from "@/lib/types";

type Data = { lang: string; summary?: Summary; records?: MedicalRecord[]; error?: boolean };

export default function Dashboard() {
  const { t, lang } = useLang();
  const d = t.dash;
  const [data, setData] = useState<Data | null>(null);
  const loading = data?.lang !== lang;

  useEffect(() => {
    let cancelled = false;
    Promise.all([getSummary("new_specialist", lang), getRecords()])
      .then(([summary, records]) => !cancelled && setData({ lang, summary, records }))
      .catch((err) => {
        console.error("[dashboard]", err);
        if (!cancelled) setData({ lang, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  const ready = !loading && data?.summary && data.records ? { s: data.summary, records: data.records } : null;
  const s = ready?.s;
  const records = ready?.records ?? [];
  const confirmed = records.filter((r) => r.status === "confirmed").length;
  const unchecked = records.length - confirmed;
  const thinners = s?.medicines.filter((m) => m.high_attention) ?? [];
  const others = s?.medicines.filter((m) => !m.high_attention) ?? [];
  const timeline = [...records].sort((a, b) => (a.record_date ?? "").localeCompare(b.record_date ?? ""));

  return (
    <div data-wide className="flex flex-col gap-6">
      {/* Who */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">
            {d.overview} · {t.landing.caregiver}: {CAREGIVER.name}
          </p>
          <h1 className="mt-0.5 text-3xl font-semibold tracking-tight">
            {PATIENT.name}, {PATIENT.age}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span>{t.landing.bloodGroup} <b className="font-medium text-ink">{PATIENT.blood_group}</b></span>
            <span>{t.landing.emergencyContact}: <b className="font-medium text-ink">{PATIENT.emergency_contact.name}</b> <span className="font-mono">{PATIENT.emergency_contact.phone}</span></span>
          </p>
        </div>
        <div className="flex gap-2">
          <ButtonLink href="/records/new" variant="secondary">{t.home.addRecord}</ButtonLink>
          <ButtonLink href="/visit" variant="secondary">{t.home.prepare}</ButtonLink>
        </div>
      </header>

      {/* One tap */}
      <Link
        href="/visit?type=emergency"
        className="flex flex-col gap-1 rounded-2xl bg-primary p-5 text-white shadow-sm transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:flex-row sm:items-center sm:justify-between sm:p-6"
      >
        <span>
          <span className="block text-2xl font-semibold">{t.home.emergency}</span>
          <span className="mt-1 block max-w-xl text-sm leading-relaxed text-white/90">{t.home.emergencySub}</span>
        </span>
        <span className="mt-3 inline-flex min-h-11 w-fit items-center rounded-lg bg-white px-5 text-sm font-semibold text-primary sm:mt-0">
          {t.summary.share}
        </span>
      </Link>

      {data?.error && <p className="rounded-xl bg-notice p-4 text-sm text-notice-ink">{t.summary.loadError}</p>}

      {/* At a glance */}
      <section aria-label={d.overview} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tile href="/records" label={d.recordsTile} value={ready ? String(records.length) : "–"} sub={ready ? d.recordsSub(confirmed, unchecked) : undefined} />
        <Tile href="/visit" label={d.medicinesTile} value={ready ? String(s!.medicines.length) : "–"} sub={ready ? d.medicinesSub(thinners.length) : undefined} />
        <Tile href="/visit" label={d.gapsTile} value={ready ? String(s!.gaps.length) : "–"} sub={d.gapsSub} />
        <Tile
          href="/visit?type=emergency"
          label={d.allergiesTile}
          value={ready ? (s!.allergies.length ? String(s!.allergies.length) : d.allergiesNone) : "–"}
          sub={d.allergiesSub}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="flex flex-col gap-6 lg:col-span-3">
          {/* Medicines */}
          <Panel title={d.currentMedicines} action={<Link href="/visit" className="text-sm font-medium text-primary underline-offset-4 hover:underline">{d.viewAll}</Link>}>
            {!ready && !data?.error && <p className="text-sm text-muted">{t.common.loading}</p>}
            {ready && (
              <div className="flex flex-col gap-4">
                {thinners.length > 0 && (
                  <MedGroup label={t.summary.bloodThinners} items={thinners} />
                )}
                {others.length > 0 && (
                  <MedGroup label={thinners.length > 0 ? t.summary.otherMedicines : undefined} items={others} />
                )}
              </div>
            )}
          </Panel>

          {/* Gaps */}
          <Panel title={t.summary.gaps} action={<Link href="/visit" className="text-sm font-medium text-primary underline-offset-4 hover:underline">{d.openSummary}</Link>}>
            {ready && s!.gaps.length === 0 && <p className="text-sm text-muted">{d.gapsNone}</p>}
            {ready && s!.gaps.length > 0 && (
              <ul className="flex flex-col gap-2">
                {s!.gaps.map((g, i) => (
                  <li key={i} className="rounded-lg bg-primary-soft p-3 text-sm leading-relaxed">{g.message}</li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="flex flex-col gap-6 lg:col-span-2">
          {/* Timeline */}
          <Panel title={d.timeline} sub={d.timelineSub}>
            {!ready && !data?.error && <p className="text-sm text-muted">{t.common.loading}</p>}
            <ol className="relative flex flex-col gap-4 border-l-2 border-line pl-5">
              {timeline.map((r) => (
                <li key={r.id} className="relative">
                  <span aria-hidden className={`absolute -left-[27px] top-1.5 size-3 rounded-full border-2 border-surface ${r.status === "confirmed" ? "bg-ok" : "bg-stamp"}`} />
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium">{t.recordTypes[r.type]}</p>
                      <p className="text-sm text-muted">{r.provider} · {fmtDate(r.record_date)}</p>
                      {r.status !== "confirmed" && <div className="mt-1"><Badge tone="unchecked">{t.records.aiRead}</Badge></div>}
                    </div>
                    <Stamp provider={r.provider} date={r.record_date} />
                  </div>
                </li>
              ))}
            </ol>
          </Panel>

          {/* Actions */}
          <Panel title={d.actions}>
            <div className="grid gap-2">
              <ButtonLink href="/records/new">{t.home.addRecord}</ButtonLink>
              <ButtonLink href="/chat" variant="secondary">{t.home.ask}</ButtonLink>
              <ButtonLink href="/share" variant="secondary">{t.summary.share}</ButtonLink>
            </div>
          </Panel>
        </div>
      </div>

      <p className="text-sm text-muted">{d.updated}. {t.common.footer}</p>
    </div>
  );
}

function Tile({ href, label, value, sub }: { href: string; label: string; value: string; sub?: string }) {
  return (
    <Link href={href} className="rounded-2xl border border-line bg-surface p-4 hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
      <span className="block text-sm text-muted">{label}</span>
      <span className="mt-1 block text-3xl font-semibold tracking-tight text-primary">{value}</span>
      {sub && <span className="mt-1 block text-xs leading-snug text-muted">{sub}</span>}
    </Link>
  );
}

function Panel({ title, sub, action, children }: { title: string; sub?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {sub && <p className="text-sm text-muted">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function MedGroup({ label, items }: { label?: string; items: Summary["medicines"] }) {
  return (
    <div>
      {label && <h3 className="mb-1 text-sm font-medium text-muted">{label}</h3>}
      <ul className="divide-y divide-line">
        {items.map((m, i) => (
          <li key={i} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="font-medium">
                {m.generic} <span className="font-mono text-sm">{m.dose}</span>
                {m.frequency && <span className="font-mono text-sm text-muted"> · {m.frequency}</span>}
              </p>
              {m.name.trim().toLowerCase() !== m.generic.trim().toLowerCase() && <p className="text-sm text-muted">{m.name}</p>}
            </div>
            <Stamp provider={m.provider} date={m.record_date} />
          </li>
        ))}
      </ul>
    </div>
  );
}
