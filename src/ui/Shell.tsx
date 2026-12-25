"use client";

import { clsx } from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { Toaster } from "sonner";
import { askToKeep, usePlanner, useSaveFailed } from "@/core/store";
import type { PlannerState } from "@/core/types";
import { CourseDialogProvider } from "./CourseDialog";
import { Dock, type DockLink } from "./Dock";
import { DemoTag, Footer } from "./Footer";
import { Onboarding } from "./Onboarding";
import { glide } from "./motion";
import { setLang, toggleTheme, useCollapsed, useLang } from "./prefs";
import { CoursesIcon, HomeIcon, MoonIcon, PlanIcon, SettingsIcon, SunIcon } from "./icons";
import { Logo } from "./Logo";
import { Sidebar } from "./Sidebar";
import { PlanFromLink } from "./Transfer";

const State = createContext<PlannerState | null>(null);

/** The loaded planner. Only valid inside the shell, which waits for it. */
export function usePlannerState(): PlannerState {
  const s = useContext(State);
  if (!s) throw new Error("usePlannerState must be used inside <Shell>");
  return s;
}

const LINKS: DockLink[] = [
  { href: "/", icon: HomeIcon, ar: "الرئيسية", en: "Home" },
  { href: "/plan", icon: PlanIcon, ar: "خطتي", en: "My plan" },
  { href: "/courses", icon: CoursesIcon, ar: "موادي ودرجاتي", en: "Courses & grades", short: ["موادي", "Courses"] },
  { href: "/settings", icon: SettingsIcon, ar: "الإعدادات", en: "Settings" },
];

/** Facebook, Instagram and the like open links in a browser of their own, whose data the phone's real browser never sees. */
const INSIDE_APP = /FBAN|FBAV|FB_IAB|Instagram|Messenger|Snapchat|TikTok|musical_ly|BytedanceWebview|Line\/|Twitter/i;
const never = () => () => {};
const useInsideApp = () => useSyncExternalStore(never, () => INSIDE_APP.test(navigator.userAgent), () => false);

export function Shell({ children }: { children: ReactNode }) {
  const state = usePlanner();
  const saveFailed = useSaveFailed();
  const collapsed = useCollapsed();
  const path = usePathname();
  const { lang, tr } = useLang();
  const ready = !!state?.onboarded;
  const insideApp = useInsideApp();
  useEffect(() => {
    if (ready) askToKeep();
  }, [ready]);

  return (
    <>
      {ready && (
        <Sidebar state={state} links={LINKS} path={path} />
      )}

      <div className={clsx("print:p-0!", ready && (collapsed ? "lg:ps-[76px]" : "lg:ps-[17rem]"))}>
        <header className="layer-head sticky top-0 z-20 border-b border-line bg-surface/90 backdrop-blur-xl print:hidden">
          <div className="flex h-16 items-center gap-2 px-4 sm:px-6">
            <Link href="/" className={clsx("flex items-center gap-3 text-sm font-semibold", ready && "lg:hidden")}>
              <Logo />
              {tr("مخطِّط AOU", "AOU Planner")}
            </Link>
            <DemoTag className="hidden rounded-full px-3.5 py-1.5 md:flex" />
            <div role="group" aria-label={tr("اللغة", "Language")} className="ms-auto hidden rounded-full border sm:flex border-line bg-sunken/70 p-1 shadow-sm">
              {([["en", "English"], ["ar", "العربية"]] as const).map(([code, label]) => (
                <button key={code} type="button" lang={code} aria-pressed={lang === code} onClick={() => setLang(code)}
                  className={clsx("relative min-h-8 rounded-full px-3 before:absolute before:-inset-y-1.5 before:inset-x-0 text-xs font-semibold transition-colors", lang === code ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink")}>
                  {label}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setLang(lang === "ar" ? "en" : "ar")} lang={lang === "ar" ? "en" : "ar"} aria-label={lang === "ar" ? "English" : "العربية"} className="ms-auto grid size-10 place-items-center rounded-full border border-line bg-surface text-sm font-semibold shadow-sm active:scale-90 sm:hidden">
              {lang === "ar" ? "EN" : "ع"}
            </button>
            <button type="button" onClick={() => glide(toggleTheme)} aria-label={tr("بدّل بين الفاتح والغامق", "Switch between light and dark")} className="grid size-10 place-items-center rounded-full border border-line bg-surface shadow-sm transition-transform duration-300 hover:rotate-12 hover:bg-sunken active:scale-90">
              <MoonIcon className="size-4 dark:hidden" aria-hidden />
              <SunIcon className="hidden size-4 dark:block" aria-hidden />
            </button>
          </div>
        </header>

        <DemoTag className="flex justify-center px-4 py-2 md:hidden" />
        {insideApp && (
          <p className="bg-brand-soft px-4 py-3 text-center text-sm print:hidden">
            {tr("إنت فاتح الموقع من جوه تطبيق تاني، والبيانات هنا مش هتلاقيها في Safari أو Chrome. افتح اللينك في المتصفح نفسه عشان بياناتك تفضل معاك.", "You opened this inside another app. What you save here will not be in Safari or Chrome, so open the link in your browser to keep your data in one place.")}
          </p>
        )}
        {saveFailed && (
          <p role="alert" className="bg-bad-soft px-4 py-3 text-center text-sm text-bad">
            {tr("المتصفح مانع حفظ بياناتك، والتعديلات هتضيع لما تقفل الصفحة. نزّل نسخة احتياطية من الإعدادات.", "Your browser is blocking saving, so changes will be lost when you close this page. Export a backup from Settings.")}
          </p>
        )}

        {!state ? (
          <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6" aria-busy="true">
            <div className="h-9 w-64 animate-pulse rounded-xl bg-sunken" />
            <div className="mt-6 h-48 animate-pulse rounded-[18px] bg-sunken" />
          </main>
        ) : !state.onboarded ? (
          <Onboarding state={state} />
        ) : (
          <State value={state}>
            <CourseDialogProvider state={state}>
              <main className="mx-auto max-w-6xl px-4 pb-10 pt-5 sm:px-6 lg:pt-8 print:max-w-none print:p-0">{children}</main>
            </CourseDialogProvider>
          </State>
        )}
        {state && <Footer />}
        {state && <PlanFromLink state={state} />}
      </div>

      {ready && (
        <Dock links={LINKS} path={path} />
      )}
      <Toaster
        dir={lang === "ar" ? "rtl" : "ltr"}
        position="bottom-center"
        offset={{ bottom: "calc(var(--dock-top) + 12px)" }}
        mobileOffset={{ bottom: "calc(var(--dock-top) + 12px)" }}
        gap={10}
      />
    </>
  );
}
