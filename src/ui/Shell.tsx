"use client";

import { clsx } from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import { Toaster } from "sonner";
import { usePlanner, useSaveFailed } from "@/core/store";
import type { PlannerState } from "@/core/types";
import { CourseDialogProvider } from "./CourseDialog";
import { DemoTag, Footer } from "./Footer";
import { Onboarding } from "./Onboarding";
import { glide } from "./motion";
import { setLang, toggleTheme, useCollapsed, useLang } from "./prefs";
import { CoursesIcon, HomeIcon, MoonIcon, PlanIcon, SettingsIcon, SunIcon, type Icon } from "./icons";
import { Logo, Sidebar } from "./Sidebar";

const State = createContext<PlannerState | null>(null);

/** The loaded planner. Only valid inside the shell, which waits for it. */
export function usePlannerState(): PlannerState {
  const s = useContext(State);
  if (!s) throw new Error("usePlannerState must be used inside <Shell>");
  return s;
}

const LINKS: { href: string; icon: Icon; ar: string; en: string; short?: [string, string] }[] = [
  { href: "/", icon: HomeIcon, ar: "الرئيسية", en: "Home" },
  { href: "/plan", icon: PlanIcon, ar: "خطتي", en: "My plan" },
  { href: "/courses", icon: CoursesIcon, ar: "موادي ودرجاتي", en: "Courses & grades", short: ["موادي", "Courses"] },
  { href: "/settings", icon: SettingsIcon, ar: "الإعدادات", en: "Settings" },
];

export function Shell({ children }: { children: ReactNode }) {
  const state = usePlanner();
  const saveFailed = useSaveFailed();
  const collapsed = useCollapsed();
  const path = usePathname();
  const { lang, tr } = useLang();
  const ready = !!state?.onboarded;
  const active = LINKS.findIndex((l) => l.href === path);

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
                  className={clsx("min-h-8 rounded-full px-3 text-xs font-semibold transition-colors", lang === code ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink")}>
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
      </div>

      {ready && (
        <nav aria-label={tr("الرئيسي", "Main")} className="layer-tabs fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden print:hidden">
          {active >= 0 && <span aria-hidden className="absolute start-(--at) top-[9px] grid w-1/4 place-items-center transition-[inset-inline-start] duration-400 ease-(--spring)" style={{ "--at": `${active * 25}%` } as CSSProperties}><span className="h-7 w-14 rounded-full bg-brand-soft" /></span>}
          {LINKS.map(({ href, icon: Icon, ar, en, short = [ar, en] }) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined} aria-label={tr(ar, en)}
              className={clsx("relative flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium", path === href ? "text-brand" : "text-muted")}>
              <span className="grid h-7 w-12 place-items-center"><Icon className="size-5" aria-hidden /></span>
              {tr(...short)}
            </Link>
          ))}
        </nav>
      )}
      <Toaster
        dir={lang === "ar" ? "rtl" : "ltr"}
        position="bottom-center"
        mobileOffset={{ bottom: 88 }}
        gap={10}
      />
    </>
  );
}
