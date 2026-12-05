"use client";

// Share with a doctor (CORE 3) with a consent step first (change log C1/C2).
// Step 1: consent screen. Step 2: only after "Share" -> POST /api/share -> QR + link (expires in 24h).
// The doctor gets a self-contained English snapshot; original photos are never shared.
import QRCode from "qrcode";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card, PageTitle } from "@/components/ui/Card";
import { useLang } from "@/components/ui/lang";
import type { ShareResponse, VisitType } from "@/lib/types";

const VISIT_TYPES: VisitType[] = ["new_specialist", "emergency", "follow_up"];

const expiryFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata",
});

export default function SharePage() {
  // useSearchParams needs a Suspense boundary in this Next version.
  return (
    <Suspense fallback={null}>
      <Share />
    </Suspense>
  );
}

type State =
  | { step: "consent" }
  | { step: "creating" }
  | { step: "done"; share: ShareResponse; qr: string }
  | { step: "error" };

function Share() {
  const { t } = useLang();
  const router = useRouter();
  const raw = useSearchParams().get("type");
  const visit: VisitType = VISIT_TYPES.includes(raw as VisitType) ? (raw as VisitType) : "new_specialist";
  const [state, setState] = useState<State>({ step: "consent" });
  const [copied, setCopied] = useState(false);

  async function share() {
    setState({ step: "creating" });
    try {
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visit_type: visit }),
      });
      const data = await res.json();
      if (!res.ok || "error" in data) throw new Error(data.error ?? "failed");
      const s = data as ShareResponse;
      const qr = await QRCode.toDataURL(s.url, { width: 260, margin: 1, errorCorrectionLevel: "M" });
      setState({ step: "done", share: s, qr });
    } catch {
      setState({ step: "error" });
    }
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the link is shown on screen to copy by hand */
    }
  }

  if (state.step === "consent" || state.step === "creating" || state.step === "error") {
    return (
      <div>
        <PageTitle>{t.share.consentTitle}</PageTitle>
        <Card>
          <p className="text-base leading-relaxed">{t.share.consentBody.replace("{visit}", t.visitTypes[visit])}</p>
        </Card>
        {state.step === "error" && <p className="mt-4 rounded-xl bg-notice p-4 text-sm text-notice-ink">{t.share.error}</p>}
        <div className="mt-6 flex flex-col gap-3">
          <Button onClick={share} disabled={state.step === "creating"} className="w-full">
            {state.step === "creating" ? t.share.creating : t.share.consentShare}
          </Button>
          <Button variant="secondary" onClick={() => router.push(`/visit?type=${visit}`)} className="w-full">
            {t.share.consentCancel}
          </Button>
        </div>
      </div>
    );
  }

  const { share: s, qr } = state;
  const path = new URL(s.url).pathname;
  return (
    <div>
      <PageTitle sub={`${t.visitTypes[visit]} · ${t.share.expires} (${expiryFmt.format(new Date(s.expires_at))} IST)`}>
        {t.share.title}
      </PageTitle>
      <Card className="flex flex-col items-center text-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- QR is a generated data URL */}
        <img src={qr} alt={t.share.scan} width={260} height={260} className="rounded-lg" />
        <p className="mt-3 text-sm text-muted">{t.share.scan}</p>
        <p className="mt-1 break-all font-mono text-sm">{s.url}</p>
      </Card>
      <div className="mt-6 flex flex-col gap-3">
        <Button onClick={() => copy(s.url)} className="w-full">
          {copied ? t.share.copied : t.share.copy}
        </Button>
        <ButtonLink href={path} variant="secondary" className="w-full">
          {t.share.openAsDoctor}
        </ButtonLink>
        <ButtonLink href={`/visit?type=${visit}`} variant="quiet" className="w-full">
          {t.common.back}
        </ButtonLink>
      </div>
    </div>
  );
}
