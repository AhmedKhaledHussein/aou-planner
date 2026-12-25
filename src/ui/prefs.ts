"use client";

import { useSyncExternalStore } from "react";
import { LANG, THEME } from "./boot";

export type Lang = "ar" | "en";
export type Theme = "system" | "light" | "dark";

const SIDEBAR = "aou-sidebar-collapsed";
const listeners = new Set<() => void>();

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const getLang = (): Lang => (read(LANG) === "en" ? "en" : "ar");
const getTheme = (): Theme => {
  const t = read(THEME);
  return t === "light" || t === "dark" ? t : "system";
};

function apply() {
  const root = document.documentElement;
  const lang = getLang();
  const theme = getTheme();
  root.lang = lang;
  root.dir = lang === "ar" ? "rtl" : "ltr";
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  root.classList.toggle("dark", dark);
  // Read by glisse, which would otherwise follow the device.
  root.dataset.theme = dark ? "dark" : "light";
}

function onChange() {
  apply();
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  const media = matchMedia("(prefers-color-scheme: dark)");
  if (!listeners.size) media.addEventListener("change", onChange);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) media.removeEventListener("change", onChange);
  };
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Nothing to do: the choice just will not outlive this visit.
  }
  onChange();
}

/** Flips whatever is on screen now, including when it came from the device. */
export const toggleTheme = () => setTheme(document.documentElement.classList.contains("dark") ? "light" : "dark");
export const setCollapsed = (c: boolean) => write(SIDEBAR, String(c));
export const useCollapsed = () => useSyncExternalStore(subscribe, () => read(SIDEBAR) === "true", () => false);
export const setLang = (l: Lang) => write(LANG, l);
export const setTheme = (t: Theme) => write(THEME, t);
export const useTheme = () => useSyncExternalStore<Theme>(subscribe, getTheme, () => "system");

const RLM = "\u200F";
const LRM = "\u200E";

const FORMS = {
  hour: { ar: ["ساعة واحدة", "ساعتين", "ساعات", "ساعة"], en: ["hour", "hours"] },
  term: { ar: ["ترم واحد", "ترمين", "ترمات", "ترم"], en: ["term", "terms"] },
  course: { ar: ["مادة واحدة", "مادتين", "مواد", "مادة"], en: ["course", "courses"] },
  time: { ar: ["مرة", "مرتين", "مرات", "مرة"], en: ["time", "times"] },
};

export function useLang() {
  const lang = useSyncExternalStore<Lang>(subscribe, getLang, () => "ar");
  return {
    lang,
    tr: (ar: string, en: string) => (lang === "ar" ? ar : en),
    /** "3 ساعات", "ساعتين", "11 ساعة" — Arabic has more than one plural. */
    count: (n: number, noun: keyof typeof FORMS) => {
      if (lang === "en") return `${n} ${FORMS[noun].en[n === 1 ? 0 : 1]}`;
      const [one, two, few, many] = FORMS[noun].ar;
      if (n === 1) return one;
      if (n === 2) return two;
      // The mark keeps the number with its Arabic noun after a Latin course code.
      return `${RLM}${n} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`;
    },
    list: (items: string[]) => items.join(lang === "ar" ? `،${RLM} ` : ", "),
    /** Stops "B+" turning into "+B" inside Arabic text. */
    letter: (l: string) => l + LRM,
  };
}
