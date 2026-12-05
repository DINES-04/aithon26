"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import LanguageSwitch from "./LanguageSwitch";
import { useLang } from "./lang";

// Caregiver header + tab bar. Hidden on the doctor view (/d/...), which is English-only and read-only.
export default function SiteHeader() {
  const pathname = usePathname();
  const { t } = useLang();
  if (pathname.startsWith("/d/") || pathname.startsWith("/mockup")) return null;

  const tabs = [
    { href: "/records", label: t.nav.records },
    { href: "/visit", label: t.nav.summary },
    { href: "/chat", label: t.nav.chat },
  ];

  return (
    <header className="border-b border-line bg-surface lg:hidden">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" className="flex min-w-0 items-center gap-2 font-semibold text-primary">
          {t.appName}
          <span className="shrink-0 rounded bg-notice px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-notice-ink">
            {t.landing.synthetic}
          </span>
        </Link>
        <LanguageSwitch />
      </div>
      {pathname !== "/" && (
        <nav className="mx-auto flex max-w-3xl gap-1 px-4" aria-label="Main">
          {tabs.map((tab) => {
            const active = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`-mb-px min-h-11 border-b-2 px-3 py-2.5 text-sm font-medium ${
                  active ? "border-primary text-primary" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
