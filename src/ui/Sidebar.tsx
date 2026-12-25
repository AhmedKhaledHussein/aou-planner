"use client";

import { clsx } from "clsx";
import Link from "next/link";
import type { CSSProperties } from "react";
import { gpa, hoursBy } from "@/core/grades";
import { planOf } from "@/core/store";
import { termLabel } from "@/core/terms";
import type { PlannerState } from "@/core/types";
import { CapIcon, ChevronIcon, type Icon } from "./icons";
import { setCollapsed, useCollapsed, useLang } from "./prefs";

export function Logo() {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand text-brand-ink shadow-md shadow-brand/30">
      <CapIcon className="size-6" />
    </span>
  );
}

interface NavLink { href: string; icon: Icon; ar: string; en: string }

export function Sidebar({ state, links, path }: { state: PlannerState; links: NavLink[]; path: string }) {
  const { lang, tr, count } = useLang();
  const collapsed = useCollapsed();
  const active = links.findIndex((l) => l.href === path);
  const plan = planOf(state);
  const terms = plan.terms.filter((t) => t.courses.length).length;
  const { cgpa } = gpa(state.courses);
  const hints: Record<string, string | false> = {
    "/plan": terms > 0 && count(terms, "term"),
    "/courses": cgpa !== null && cgpa.toFixed(2),
  };

  return (
    <aside className={clsx("layer-side fixed inset-y-0 start-0 z-30 hidden flex-col border-e border-line bg-surface shadow-[0_24px_60px_-24px_rgba(15,23,42,0.28)] lg:flex print:hidden", collapsed ? "w-[76px]" : "w-[17rem]")}>
      <Link href="/" className={clsx("flex h-16 shrink-0 items-center gap-3 border-b border-line", collapsed ? "justify-center" : "px-4")}>
        <Logo />
        <span className={clsx("leading-tight", collapsed && "sr-only")}>
          <b className="block text-[15px] font-semibold">{tr("مخطِّط AOU", "AOU Planner")}</b>
          <span className="block text-xs text-muted">{tr("علوم الحاسب", "Computer Science")}</span>
        </span>
      </Link>
      <button type="button" onClick={() => setCollapsed(!collapsed)} aria-expanded={!collapsed} aria-label={collapsed ? tr("افتح القايمة", "Expand menu") : tr("اطوي القايمة", "Collapse menu")} title={collapsed ? tr("افتح القايمة", "Expand menu") : tr("اطوي القايمة", "Collapse menu")}
        className="absolute -end-3.5 top-[50px] grid size-7 place-items-center rounded-full border border-line bg-surface text-muted shadow-md transition-[scale,color,background-color] before:absolute before:-inset-2 hover:scale-110 hover:bg-brand hover:text-brand-ink">
        <ChevronIcon className={clsx("size-3.5", (lang === "ar") !== collapsed ? "-rotate-90" : "rotate-90")} />
      </button>

      <nav aria-label={tr("الرئيسي", "Main")} className="relative flex-1 space-y-1.5 px-3 pt-6">
        {active >= 0 && <span aria-hidden className="absolute inset-x-3 top-6 h-[3.25rem] rounded-2xl bg-brand shadow-lg shadow-brand/30 transition-transform duration-400 ease-(--spring)" style={{ transform: `translateY(${active * 3.625}rem)` }} />}
        {links.map(({ href, icon: Icon, ar, en }) => {
          const here = path === href;
          return (
            <Link key={href} href={href} aria-current={here ? "page" : undefined}
              className={clsx("group relative flex h-[3.25rem] items-center gap-3 rounded-2xl text-sm font-medium transition-colors duration-300", collapsed ? "justify-center" : "px-2",
                here ? "text-brand-ink" : "text-muted hover:bg-sunken/70 hover:text-ink")}>
              <span className={clsx("grid size-9 shrink-0 place-items-center rounded-xl transition-colors duration-300", here ? "bg-white/20" : "bg-sunken/80 group-hover:bg-brand-soft group-hover:text-brand")}>
                <Icon className="size-[22px] transition-transform duration-300 group-hover:scale-110" />
              </span>
              {collapsed ? (
                <span className="pointer-events-none absolute start-full z-10 ms-3 whitespace-nowrap rounded-xl bg-ink px-3 py-1.5 text-xs text-surface opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{tr(ar, en)}</span>
              ) : (
                <>
                  <span className="min-w-0 flex-1 truncate">{tr(ar, en)}</span>
                  {hints[href] && <span className={clsx("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums transition-colors duration-300", here ? "bg-white/20" : "bg-sunken text-muted")}>{hints[href]}</span>}
                </>
              )}
            </Link>
          );
        })}
      </nav>

      <Progress state={state} finish={plan.finish} collapsed={collapsed} />
    </aside>
  );
}

function Progress({ state, finish, collapsed }: { state: PlannerState; finish: number | null; collapsed: boolean }) {
  const { lang, tr } = useLang();
  const { done, total } = hoursBy(state.courses);
  const percent = total ? Math.round((done / total) * 100) : 0;
  const left = tr(`${done} من ${total} ساعة`, `${done} of ${total} hours`);

  if (collapsed) {
    return (
      <div role="img" aria-label={`${percent}%، ${left}`} title={left} className="mx-auto mb-4 grid size-12 place-items-center rounded-full [@media(max-height:460px)]:hidden"
        style={{ background: `conic-gradient(from 0deg, var(--ok) ${percent}%, var(--sunken) 0)` } as CSSProperties}>
        <span className="grid size-[38px] place-items-center rounded-full bg-surface text-[11px] font-semibold tabular-nums">{percent}%</span>
      </div>
    );
  }
  return (
    <div className="m-3 rounded-2xl bg-brand-soft/60 p-4 ring-1 ring-brand/15 ring-inset [@media(max-height:480px)]:hidden">
      <p className="flex items-baseline justify-between gap-2 text-sm font-semibold">{tr("تقدّمك", "Your progress")}<b className="text-lg font-semibold tabular-nums text-brand">{percent}%</b></p>
      <span aria-hidden className="mt-2 block h-2 overflow-hidden rounded-full bg-surface">
        <span className="block h-full rounded-full bg-ok transition-[width] duration-700 ease-(--spring)" style={{ width: `${percent}%` }} />
      </span>
      <p className="mt-2 text-xs text-muted">{left}</p>
      {finish !== null && done < total && (
        <p className="mt-3 flex items-center gap-2 border-t border-brand/15 pt-3 text-xs font-medium"><CapIcon className="size-5 shrink-0 text-brand" />{tr(`التخرّج في ${termLabel(finish, lang)}`, `Graduating ${termLabel(finish, lang)}`)}</p>
      )}
    </div>
  );
}
