"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import LanguageSwitch from "./LanguageSwitch";
import { useLang } from "./lang";

// Desktop navigation (lg and up). Phones use the top tab bar in SiteHeader.
// Hidden on the doctor view (/d/...) and the mockup.
const ICONS = {
  home: "M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z",
  records: "M6 3h9l4 4v14H6z M14 3v5h5",
  visit: "M4 6h16M4 12h16M4 18h10",
  chat: "M4 5h16v11H9l-5 4z",
} as const;

export default function Sidebar() {
  const pathname = usePathname();
  const { t } = useLang();
  if (pathname.startsWith("/d/") || pathname.startsWith("/mockup")) return null;

  const items = [
    { href: "/", label: t.nav.home, icon: ICONS.home },
    { href: "/records", label: t.nav.records, icon: ICONS.records },
    { href: "/visit", label: t.nav.summary, icon: ICONS.visit },
    { href: "/chat", label: t.nav.chat, icon: ICONS.chat },
  ];

  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-line bg-surface px-4 py-6 lg:flex">
      <Link href="/" className="px-2 text-lg font-semibold text-primary">
        {t.appName}
      </Link>
      <span className="mx-2 mt-1 w-fit rounded bg-notice px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-notice-ink">
        {t.landing.synthetic}
      </span>

      <Link
        href="/visit?type=emergency"
        className="mt-6 flex min-h-12 items-center justify-center rounded-xl bg-primary px-4 font-semibold text-white hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {t.home.emergency}
      </Link>

      <nav aria-label="Main" className="mt-6 flex flex-col gap-1">
        {items.map((it) => {
          const active = it.href === "/" ? pathname === "/" : pathname === it.href || pathname.startsWith(`${it.href}/`);
          return (
            <Link
              key={it.href}
              href={it.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-primary ${
                active ? "bg-primary-soft text-primary" : "text-muted hover:bg-background hover:text-ink"
              }`}
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
                <path d={it.icon} />
              </svg>
              {it.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-3">
        <LanguageSwitch />
        <p className="text-xs leading-relaxed text-muted">{t.landing.demoNotice}</p>
      </div>
    </aside>
  );
}
