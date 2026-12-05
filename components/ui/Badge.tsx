import type { ReactNode } from "react";

// Status chips. Calm colours only: confirmed = teal, not yet checked = muted blue. Never red/amber.
const tones = {
  confirmed: "bg-primary-soft text-primary",
  unchecked: "bg-notice text-notice-ink",
  neutral: "bg-background text-muted ring-1 ring-line",
} as const;

export function Badge({ tone = "neutral", children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}
