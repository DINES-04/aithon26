"use client";

// Home (change log C14): one big Emergency button, then the other everyday actions.
import Link from "next/link";
import { useLang } from "@/components/ui/lang";
import { Card } from "@/components/ui/Card";
import { CAREGIVER, PATIENT } from "@/lib/patient";

export default function Home() {
  const { t } = useLang();
  const h = t.home;
  const l = t.landing;

  return (
    <div className="flex flex-col gap-5">
      <section>
        <p className="text-sm text-muted">
          {l.caregiver}: {CAREGIVER.name}
        </p>
        <h1 className="mt-0.5 text-2xl font-semibold sm:text-3xl">
          {PATIENT.name}, {PATIENT.age}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {l.bloodGroup} {PATIENT.blood_group} · {l.emergencyContact}: {PATIENT.emergency_contact.phone}
        </p>
      </section>

      <Link
        href="/visit?type=emergency"
        className="block rounded-2xl bg-primary p-5 text-white shadow-sm transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span className="block text-2xl font-semibold">{h.emergency}</span>
        <span className="mt-1 block text-sm leading-relaxed text-white/90">{h.emergencySub}</span>
      </Link>

      <div className="grid gap-3">
        <Tile href="/visit" title={h.prepare} sub={h.prepareSub} />
        <Tile href="/records/new" title={h.addRecord} />
        <Tile href="/chat" title={h.ask} />
      </div>

      <Card>
        <p className="text-pretty text-sm text-muted">{l.hook}</p>
      </Card>

      <p className="w-fit rounded-full bg-notice px-3 py-1 text-xs font-semibold text-notice-ink">
        {l.synthetic} · {l.demoNotice}
      </p>
    </div>
  );
}

function Tile({ href, title, sub }: { href: string; title: string; sub?: string }) {
  return (
    <Link
      href={href}
      className="block min-h-16 rounded-xl border border-line bg-surface p-4 hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="block font-medium">{title}</span>
      {sub && <span className="mt-0.5 block text-sm text-muted">{sub}</span>}
    </Link>
  );
}
