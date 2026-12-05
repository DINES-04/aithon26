"use client";

// Landing: no login. One demo caregiver, one synthetic patient.
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useLang } from "@/components/ui/lang";
import { CAREGIVER, PATIENT } from "@/lib/patient";

export default function Landing() {
  const { t } = useLang();
  const l = t.landing;

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-4 pt-2">
        <p className="w-fit rounded-full bg-notice px-3 py-1 text-xs font-semibold text-notice-ink">
          {l.synthetic} · {l.demoNotice}
        </p>
        <h1 className="text-balance text-xl font-semibold leading-snug sm:text-3xl">{l.hook}</h1>
        <p className="text-pretty text-muted">{l.sub}</p>
      </section>

      <Card>
        <p className="text-xs font-medium uppercase tracking-wide text-muted">{l.patientLabel}</p>
        <div className="mt-1 flex items-baseline justify-between gap-3">
          <h2 className="text-xl font-semibold">{PATIENT.name}</h2>
          <span className="text-sm text-muted">
            {l.caregiver}: {CAREGIVER.name}
          </span>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
          <Fact label={l.age} value={String(PATIENT.age)} />
          <Fact label={l.bloodGroup} value={PATIENT.blood_group} />
          <Fact
            label={l.emergencyContact}
            value={`${PATIENT.emergency_contact.name} · ${PATIENT.emergency_contact.phone}`}
            wide
          />
        </dl>
        <ButtonLink href="/records" className="mt-5">
          {l.start}
        </ButtonLink>
      </Card>

      <section>
        <h2 className="mb-3 text-lg font-semibold">{l.howTitle}</h2>
        <ol className="grid gap-3 sm:grid-cols-2">
          {l.steps.map((s, i) => (
            <li key={s.title} className="flex gap-3 rounded-xl border border-line bg-surface p-4">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary">
                {i + 1}
              </span>
              <div>
                <h3 className="font-medium">{s.title}</h3>
                <p className="mt-1 text-sm text-muted">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function Fact({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2 sm:col-span-1" : ""}>
      <dt className="text-muted">{label}</dt>
      <dd className="mt-0.5 font-medium">{value}</dd>
    </div>
  );
}
