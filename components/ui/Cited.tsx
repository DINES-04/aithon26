import type { Source } from "@/lib/types";

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });

export function fmtDate(d: string | null | undefined) {
  if (!d) return "date not recorded";
  const dt = new Date(`${d}T00:00:00+05:30`);
  return Number.isNaN(dt.getTime()) ? d : dateFmt.format(dt);
}

/**
 * One fact with its citation: label, provider + date, and tap-to-open source text.
 * Native <details>, so it works in server components with no JavaScript.
 * Pass `showLabel` / `hideLabel` to translate the toggle text (default English).
 */
export function Cited({
  source,
  label,
  sub,
  showLabel = "Show source",
  hideLabel = "Hide source",
}: {
  source: Pick<Source, "provider" | "record_date" | "source_text">;
  label: string;
  sub?: string;
  showLabel?: string;
  hideLabel?: string;
}) {
  return (
    <details className="group">
      <summary className="flex min-h-11 cursor-pointer list-none flex-col justify-center rounded-lg px-1 py-1 marker:hidden hover:bg-background">
        <span className="font-medium">{label}</span>
        {sub && <span className="text-sm text-muted">{sub}</span>}
        <span className="text-sm text-muted">
          {source.provider} · {fmtDate(source.record_date)}
        </span>
        <span className="text-sm text-primary group-open:hidden">{showLabel}</span>
        <span className="hidden text-sm text-primary group-open:inline">{hideLabel}</span>
      </summary>
      <blockquote className="mt-1 whitespace-pre-wrap rounded-lg border-l-4 border-primary/40 bg-background px-3 py-2 text-sm">
        {source.source_text}
      </blockquote>
    </details>
  );
}
