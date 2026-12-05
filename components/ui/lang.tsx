"use client";

// Language state for caregiver screens. Stored in localStorage; no provider needed.
// Usage in any client component:  const { t, lang, setLang } = useLang();
import { useSyncExternalStore } from "react";
import { DEFAULT_LANG, languages, type Strings } from "@/lib/strings";
import type { Lang } from "@/lib/types";

const KEY = "lang";
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

function getSnapshot(): Lang {
  const v = localStorage.getItem(KEY);
  return v === "en" || v === "ta" ? v : DEFAULT_LANG;
}

export function setLang(lang: Lang) {
  localStorage.setItem(KEY, lang);
  listeners.forEach((l) => l());
}

export function useLang(): { lang: Lang; t: Strings; setLang: (l: Lang) => void } {
  // Server and first client render use the default, then it switches: no hydration mismatch.
  const lang = useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_LANG);
  return { lang, t: languages[lang], setLang };
}
