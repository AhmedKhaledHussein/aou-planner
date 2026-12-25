"use client";

import { clsx } from "clsx";
import type { CSSProperties } from "react";
import { courseName, shortCode } from "@/core/catalog";
import { hoursBy } from "@/core/grades";
import { missingPrereqs } from "@/core/planner";
import type { Course } from "@/core/types";
import { ProgressRing, TONES } from "./bits";
import { useOpenCourse } from "./CourseDialog";
import { STATUS } from "./labels";
import { CountUp } from "./motion";
import { useLang } from "./prefs";
import { CheckIcon, DoneIcon, HourglassIcon, LockIcon, NotesIcon, RetakeIcon } from "./icons";

const LOOK = {
  done: { tile: "border-ok/30 bg-ok-soft text-ok-text", mark: "bg-ok text-surface", Mark: CheckIcon },
  registered: { tile: "border-brand/35 bg-brand-soft text-brand", mark: "bg-brand text-brand-ink", Mark: NotesIcon },
  failed: { tile: "border-bad/35 bg-bad-soft text-bad", mark: "bg-bad text-surface", Mark: RetakeIcon },
  open: { tile: "border-line bg-surface text-ink", mark: "", Mark: null },
  locked: { tile: "border-dashed border-line bg-sunken/50 text-muted", mark: "bg-line text-muted", Mark: LockIcon },
};

/** Every course of the degree, by year. On wide screens a tile is as wide as its credit hours. */
export function DegreeCard({ courses }: { courses: Course[] }) {
  const { tr, count } = useLang();
  const hours = hoursBy(courses);
  const years = [...new Set(courses.map((c) => c.year))].sort((a, b) => a - b);
  const widest = Math.max(1, ...years.map((y) => hoursBy(courses.filter((c) => c.year === y)).total));
  const share = (n: number) => (hours.total ? Math.round((n / hours.total) * 100) : 0);
  const totals = [
    { tone: "ok", n: hours.done, label: tr("ساعة مكتملة", "hours earned"), icon: DoneIcon, bar: "bg-ok" },
    { tone: "brand", n: hours.registered, label: tr("ساعة مسجَّلة", "hours in progress"), icon: NotesIcon, bar: "bg-brand" },
    { tone: "warn", n: hours.remaining - hours.registered, label: tr("ساعة لم تبدأ", "hours not started"), icon: HourglassIcon, bar: "bg-warn" },
  ] as const;

  return (
    <section className="panel rise p-4 sm:p-5" style={{ "--i": 4 } as CSSProperties}>
      <h2 className="font-semibold">{tr("التقدّم في الدرجة العلمية", "Degree progress")}</h2>

      <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row sm:gap-7">
        <ProgressRing percent={share(hours.done)} ahead={share(hours.done + hours.registered)} label={tr(`${hours.done} من ${hours.total} ساعة`, `${hours.done} of ${hours.total} h`)} />
        <div className="grid w-full flex-1 grid-cols-3 gap-2 sm:gap-3">
          {totals.map(({ tone, n, label, icon: Icon, bar }) => (
            <div key={tone} className={clsx("flex flex-col gap-2 rounded-2xl p-3 sm:p-4", TONES[tone])}>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface/70"><Icon className="size-[22px]" aria-hidden /></span>
                <div>
                  <b className="block text-xl font-semibold leading-tight tabular-nums"><CountUp value={n} /></b>
                  <span className="block text-xs">{label}</span>
                </div>
              </div>
              <span aria-hidden className="mt-auto h-1.5 overflow-hidden rounded-full bg-surface/70">
                <span className={clsx("block h-full rounded-full transition-[width] duration-700 ease-(--spring)", bar)} style={{ width: `${share(n)}%` }} />
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 space-y-2.5">
        {years.map((y) => {
          const own = courses.filter((c) => c.year === y).sort((a, b) => a.semester - b.semester);
          const h = hoursBy(own);
          const full = h.done === h.total;
          return (
            <section key={y} className="rounded-2xl bg-sunken/45 p-2.5 sm:flex sm:items-center sm:gap-3">
              <div className="mb-2 flex items-center gap-3 px-1 sm:mb-0 sm:w-20 sm:shrink-0 sm:flex-col sm:items-stretch sm:gap-1.5">
                <h3 className="flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold">
                  {tr(`السنة ${y}`, `Year ${y}`)}
                  {full && <DoneIcon className="size-4 text-ok" aria-hidden />}
                </h3>
                <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-line sm:flex-none">
                  <span className="block h-full rounded-full bg-ok transition-[width] duration-700 ease-(--spring)" style={{ width: `${(h.done / h.total) * 100}%` }} />
                </span>
                <span className="whitespace-nowrap text-xs text-muted">{tr(`${h.done} من ${h.total}`, `${h.done} of ${h.total}`)}</span>
              </div>
              <div className="grid min-w-0 flex-1 grid-cols-4 gap-1.5 sm:grid-cols-[repeat(var(--units),minmax(0,1fr))] sm:gap-x-0" style={{ "--units": widest } as CSSProperties}>
                {own.map((c, i) => <Tile key={c.code} course={c} waiting={missingPrereqs(c, courses)} index={y * 3 + i} />)}
              </div>
            </section>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted">
        {tr("اضغط على أي مادة لتفاصيلها. المواد التي عليها قفل تنتظر متطلباتها.", "Select a course for details. Locked courses are waiting for their prerequisites.")}
        <span className="max-sm:hidden"> {tr(`عرض المربع على قدر ساعات المادة، وفي الخطة ${count(courses.length, "course")}.`, `A tile is as wide as its credit hours; the plan has ${count(courses.length, "course")}.`)}</span>
      </p>
    </section>
  );
}

function Tile({ course, waiting, index }: { course: Course; waiting: string[]; index: number }) {
  const { lang, tr, count, list } = useLang();
  const open = useOpenCourse();
  const { status } = course;
  const look = LOOK[status === "todo" || status === "withdrawn" ? (waiting.length ? "locked" : "open") : status];
  const name = courseName(course, lang);
  const code = shortCode(course.code, lang);
  const needs = look === LOOK.locked ? tr(`تحتاج ${list(waiting.map((w) => shortCode(w, lang)))}`, `needs ${list(waiting.map((w) => shortCode(w, lang)))}`) : "";
  return (
    <button
      type="button"
      onClick={() => open(course.code)}
      title={[name, count(course.hours, "hour"), tr(...STATUS[status]), needs].filter(Boolean).join(" · ")}
      aria-label={[code, name, count(course.hours, "hour"), tr(...STATUS[status]), needs].filter(Boolean).join("، ")}
      className={clsx("pop group @container relative h-[3.75rem] min-w-0 rounded-2xl border text-center transition-[translate,box-shadow] duration-200 hover:z-10 hover:-translate-y-1 hover:shadow-lg sm:mx-[3px] sm:[grid-column:span_var(--hours)]", look.tile)}
      style={{ "--i": index, "--hours": course.hours } as CSSProperties}
    >
      <span className="flex h-full flex-col justify-center px-1 @min-[7rem]:px-3 @min-[7rem]:text-start">
        <span className="text-[11px] font-semibold leading-tight max-sm:text-xs @min-[7rem]:text-sm"><bdi>{code}</bdi></span>
        <span className="hidden text-[11px] leading-snug opacity-85 @min-[7rem]:line-clamp-2">{name}</span>
      </span>
      {look.Mark && (
        <span className={clsx("absolute -top-1.5 end-1 grid size-5 place-items-center rounded-full ring-2 ring-surface", look.mark)}>
          <look.Mark className="size-3" aria-hidden />
        </span>
      )}
    </button>
  );
}
