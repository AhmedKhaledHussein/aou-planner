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
        <>
          <div aria-hidden className="dock-fade pointer-events-none fixed inset-x-0 bottom-0 z-10 lg:hidden print:hidden" />
          <nav aria-label={tr("الرئيسي", "Main")} className="layer-tabs fixed inset-x-3 z-20 mx-auto grid max-w-md grid-cols-4 rounded-[22px] border border-line bg-surface p-1.5 shadow-[0_10px_30px_-8px_rgb(15_23_42/0.28)] short:rounded-2xl short:p-1 lg:hidden dark:shadow-[0_10px_30px_-8px_rgb(0_0_0/0.8)] print:hidden">
            {active >= 0 && (
              <span aria-hidden className="absolute inset-1.5 short:inset-1">
                <span className="absolute inset-y-0 start-(--at) w-1/4 rounded-2xl bg-brand-soft transition-[inset-inline-start] duration-400 ease-(--spring) short:rounded-xl" style={{ "--at": `${active * 25}%` } as CSSProperties} />
              </span>
            )}
            {LINKS.map(({ href, icon: Icon, ar, en, short = [ar, en] }) => {
              const on = path === href;
              return (
                <Link key={href} href={href} aria-current={on ? "page" : undefined} aria-label={tr(ar, en)}
                  className={clsx("relative flex min-w-0 before:absolute before:inset-x-0 before:-inset-y-1.5 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] leading-none transition-[color,scale] duration-200 active:scale-95 short:flex-row short:gap-1.5", on ? "font-semibold text-brand" : "font-medium text-muted")}>
                  <Icon className={clsx("size-6 shrink-0 short:size-5", on && "tab-hop")} aria-hidden />
                  <span className="max-w-full truncate leading-normal">{tr(...short)}</span>
                </Link>
              );
            })}
          </nav>
        </>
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
