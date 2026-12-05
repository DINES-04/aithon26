import { fmtDate } from "./Cited";

/** The provider stamp: who wrote it and when, like a clinic's rubber stamp. Used wherever a fact has a source. */
export function Stamp({ provider, date }: { provider: string; date: string | null }) {
  const short = provider.replace(/,.*$/, "").split(" ").slice(0, 2).join(" ");
  return (
    <span className="inline-block w-24 shrink-0 -rotate-[1.5deg] rounded-md border-[1.5px] border-stamp bg-notice px-1.5 py-1 text-center text-[11px] leading-tight text-stamp">
      <b className="block truncate font-semibold">{short}</b>
      <span className="font-mono">{date ? fmtDate(date).replace(/ 20\d\d$/, "") : "no date"}</span>
    </span>
  );
}
