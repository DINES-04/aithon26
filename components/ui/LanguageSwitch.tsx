"use client";

import { useLang } from "./lang";
import { languages } from "@/lib/strings";
import type { Lang } from "@/lib/types";

export default function LanguageSwitch() {
  const { lang, t, setLang } = useLang();
  return (
    <div role="group" aria-label={t.lang.label} className="inline-flex rounded-full border border-line bg-surface p-0.5 text-sm">
      {(Object.keys(languages) as Lang[]).map((code) => (
        <button
          key={code}
          type="button"
          aria-pressed={lang === code}
          onClick={() => setLang(code)}
          className={`min-h-9 rounded-full px-3 font-medium transition-colors ${
            lang === code ? "bg-primary text-white" : "text-muted hover:text-ink"
          }`}
        >
          {languages[code].lang[code]}
        </button>
      ))}
    </div>
  );
}
