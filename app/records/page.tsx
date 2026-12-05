"use client";

// Records (CORE 1): every record from the database, with its status.
// "Confirmed" records feed the summary, share and chat; "Not yet checked" ones are listed but never used.
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink, Button } from "@/components/ui/Button";
import { Card, PageTitle } from "@/components/ui/Card";
import { Cited, fmtDate } from "@/components/ui/Cited";
import { useLang } from "@/components/ui/lang";
import { Stamp } from "@/components/ui/Stamp";
import { getRecords } from "@/lib/api-client";
import { CAREGIVER } from "@/lib/patient";
import type { MedicalRecord } from "@/lib/types";

type State = { status: "loading" } | { status: "error" } | { status: "ready"; records: MedicalRecord[] };

export default function RecordsPage() {
  // useSearchParams needs a Suspense boundary in this Next version.
  return (
    <Suspense fallback={null}>
      <Records />
    </Suspense>
  );
}

function Records() {
  const { t } = useLang();
  const saved = useSearchParams().get("saved") === "1";
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getRecords()
      .then((records) => !cancelled && setState({ status: "ready", records }))
      .catch((err) => {
        console.error("[records]", err);
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const records =
    state.status === "ready"
      ? [...state.records].sort((a, b) => Number(a.status === "confirmed") - Number(b.status === "confirmed"))
      : [];
  const providers = new Set(records.map((r) => r.provider)).size;

  return (
    <div className="flex flex-col gap-4">
      <PageTitle sub={state.status === "ready" ? t.records.count(records.length, providers) : undefined}>
        {t.records.title}
      </PageTitle>

      <ButtonLink href="/records/new">{t.records.add}</ButtonLink>

      {saved && (
        <p role="status" className="rounded-lg bg-primary-soft px-3 py-2 text-sm text-primary">
          {t.add.saved}
        </p>
      )}

      {state.status === "loading" && <p className="text-sm text-muted">{t.common.loading}</p>}

      {state.status === "error" && (
        <Card>
          <p className="text-sm">{t.recordsUi.loadError}</p>
          <Button variant="secondary" className="mt-3" onClick={() => { setState({ status: "loading" }); setAttempt((n) => n + 1); }}>
            {t.recordsUi.retry}
          </Button>
        </Card>
      )}

      {state.status === "ready" && records.length === 0 && <p className="text-sm text-muted">{t.recordsUi.empty}</p>}

      {records.map((r) => (
        <RecordCard key={r.id} r={r} />
      ))}
    </div>
  );
}

function RecordCard({ r }: { r: MedicalRecord }) {
  const { t } = useLang();
  const ok = r.status === "confirmed";
  const x = r.extracted;
  const facts =
    x.medicines.length + x.conditions.length + x.allergies.length + x.tests.length + x.follow_up.length;
  const src = (source_text: string) => ({ provider: r.provider, record_date: r.record_date, source_text });

  return (
    <Card>
      <div className="flex items-start gap-3">
        <Stamp provider={r.provider} date={r.record_date} />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{t.recordTypes[r.type]}</h2>
          <p className="text-sm text-muted">
            {r.provider} · {fmtDate(r.record_date)}
          </p>
        </div>
        <Badge tone={ok ? "confirmed" : "unchecked"}>{ok ? t.records.confirmed : t.records.aiRead}</Badge>
      </div>

      {r.caregiver_note && (
        <p className="mt-2 text-sm text-muted">
          {t.records.addedBy(CAREGIVER.name.split(" ")[0])}: {r.caregiver_note}
        </p>
      )}
      {!ok && <p className="mt-2 text-sm text-muted">{t.recordsUi.needsReview}</p>}

      {facts > 0 && (
        <details className="group mt-3 border-t border-line pt-2">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-medium text-primary marker:hidden">
            <span>{t.recordsUi.facts(facts)}</span>
            <span aria-hidden className="text-muted transition-transform group-open:rotate-180">⌄</span>
          </summary>
          <div className="flex flex-col gap-1">
            {x.medicines.map((m, i) => (
              <Cited key={`m${i}`} source={src(m.source_text)} label={`${m.generic ?? m.name} ${m.dose}`.trim()} sub={m.generic && m.generic.toLowerCase() !== m.name.toLowerCase() ? `${t.recordsUi.asWritten}: ${m.name}` : undefined} showLabel={t.summary.source} hideLabel={t.summary.source} />
            ))}
            {x.allergies.map((a, i) => <Cited key={`a${i}`} source={src(a.source_text)} label={a.name} showLabel={t.summary.source} hideLabel={t.summary.source} />)}
            {x.conditions.map((c, i) => <Cited key={`c${i}`} source={src(c.source_text)} label={c.name} showLabel={t.summary.source} hideLabel={t.summary.source} />)}
            {x.tests.map((k, i) => <Cited key={`t${i}`} source={src(k.source_text)} label={`${k.name}: ${k.value} ${k.unit}`.trim()} showLabel={t.summary.source} hideLabel={t.summary.source} />)}
            {x.follow_up.map((f, i) => <Cited key={`f${i}`} source={src(f.source_text)} label={f.text} showLabel={t.summary.source} hideLabel={t.summary.source} />)}
          </div>
        </details>
      )}
    </Card>
  );
}
