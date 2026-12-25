"use client";

import { clsx } from "clsx";
import { useState } from "react";
import { courseName, shortCode } from "@/core/catalog";
import { isOpenSlot } from "@/core/electives";
import { isExempt, isExtra } from "@/core/english";
import { classify, gpa, hoursBy, neededFor, projectGpa, SCALE } from "@/core/grades";
import { missingPrereqs } from "@/core/planner";
import { setGrade, updateSettings } from "@/core/store";
import type { Course, Letter } from "@/core/types";
import { DifficultyBadge, StatusBadge } from "@/ui/bits";
import { GradeInput, Segmented } from "@/ui/controls";
import { FailedBefore } from "@/ui/Failures";
import { NoGrade } from "@/ui/EnglishLevel";
import { useOpenCourse } from "@/ui/CourseDialog";
import { CLASS, STATUS } from "@/ui/labels";
import { CountUp } from "@/ui/motion";
import { useLang } from "@/ui/prefs";
import { usePlannerState } from "@/ui/Shell";
import { ChevronIcon, ClockIcon, LockIcon, PlusIcon, SearchIcon } from "@/ui/icons";

type Filter = "all" | "done" | "ahead";

/** Year × 10 + term of the study plan. Preparatory English comes before it all. */
const groupOf = (c: Course) => (isExtra(c) ? 0 : c.year * 10 + c.semester);

const digits = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));

export default function CoursesPage() {
  const { courses, settings } = usePlannerState();
  const { lang, tr, count, list, letter } = useLang();
  const open = useOpenCourse();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [expected, setExpected] = useState<Record<string, Letter>>({});

  const grades = gpa(courses);
  const guesses = courses.filter((c) => c.status !== "done" && expected[c.code]);
  const projected = projectGpa(courses, expected);
  const target = neededFor(courses, settings.targetGpa);

  const q = digits(query.trim().toLowerCase());
  const shown = courses.filter((c) =>
    (filter === "all" || (filter === "done") === (c.status === "done")) &&
    (!q || [c.code, c.name, courseName(c, lang)].some((s) => s.toLowerCase().includes(q))),
  );
  const groups = [...new Set(shown.map(groupOf))].sort((a, b) => a - b);
  const semester = (s: number) => [tr("الترم الأول", "first term"), tr("الترم التاني", "second term"), tr("الترم الصيفي", "summer term")][s - 1];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold ltr:tracking-tight">{tr("موادي ودرجاتي", "Courses & grades")}</h1>
        <button type="button" className="btn btn-main" onClick={() => open(null)}><PlusIcon className="size-4" aria-hidden />{tr("ضيف مادة", "Add course")}</button>
      </div>
    <div className="mt-5 space-y-5">
      <div className="grid gap-3 md:grid-cols-3">
        <section className="panel rise p-4 sm:p-5" style={{ "--i": 0 } as React.CSSProperties}>
          <h2 className="text-sm font-semibold">{tr("المعدل التراكمي", "Cumulative GPA")}</h2>
          {grades.cgpa === null ? (
            <p className="mt-2 text-sm text-muted">{tr("معدلك هيظهر أول ما تكتب درجة.", "Your GPA appears after the first grade.")}</p>
          ) : (
            <>
              <p className="mt-1 flex items-baseline gap-3">
                <span className="text-4xl font-semibold tabular-nums"><CountUp value={grades.cgpa} digits={2} /></span>
                <span className="text-muted">{tr(...CLASS[classify(grades.cgpa)])}</span>
              </p>
              <p className="mt-1 text-sm text-muted">{tr(`محسوب على ${count(grades.hours, "hour")}.`, `Based on ${count(grades.hours, "hour")}.`)}</p>
            </>
          )}
          {grades.missing > 0 && <p className="mt-2 text-sm text-warn-text">{tr(`${count(grades.missing, "course")} خلصت من غير درجة، ومش محسوبة في المعدل.`, `${count(grades.missing, "course")} completed without a grade, not counted.`)}</p>}
        </section>

        <section className="panel rise p-4 sm:p-5" style={{ "--i": 1 } as React.CSSProperties}>
          <h2 className="text-sm font-semibold">{tr("المعدل اللي عايزه", "Target GPA")}</h2>
          <div className="mt-2 flex items-center gap-4">
            <input type="range" min={2} max={4} step={0.05} value={settings.targetGpa} onChange={(e) => updateSettings({ targetGpa: Number(e.target.value) })}
              aria-label={tr("المعدل اللي عايزه", "Target GPA")} className="h-11 min-w-0 flex-1 accent-brand" />
            <output className="font-semibold tabular-nums">{settings.targetGpa.toFixed(2)}</output>
          </div>
          <p className="text-sm text-muted">
            {target.kind === "needed" && tr(`محتاج متوسط ${target.average.toFixed(2)} نقطة في كل ساعة باقية، يعني حوالي ${letter(target.letter)}.`, `You need to average ${target.average.toFixed(2)} points per remaining hour, about a ${letter(target.letter)}.`)}
            {target.kind === "secured" && tr("المعدل ده مضمون لو نجحت في الباقي.", "You already have this secured if you pass the rest.")}
            {target.kind === "impossible" && tr(`صعب توصله. أعلى معدل ممكن هو ${target.best.toFixed(2)}.`, `Out of reach. The highest you can get is ${target.best.toFixed(2)}.`)}
            {target.kind === "finished" && tr("مفيش مواد باقية تغيّر المعدل.", "There are no courses left to change your GPA.")}
          </p>
        </section>

        <section aria-live="polite" className="panel rise p-4 sm:p-5" style={{ "--i": 2 } as React.CSSProperties}>
          <h2 className="text-sm font-semibold">{tr("جرّب وشوف", "What if?")}</h2>
          {guesses.length && projected !== null ? (
            <>
              <p className="mt-1 flex items-baseline gap-3">
                <span className="text-4xl font-semibold tabular-nums"><CountUp value={projected} digits={2} /></span>
                <span className="text-sm text-muted">{tr(...CLASS[classify(projected)])}</span>
              </p>
              <p className="mt-1 text-sm text-muted">{tr(`لو جبت التقديرات اللي اخترتها في ${count(guesses.length, "course")}.`, `If you get the grades you picked in ${count(guesses.length, "course")}.`)}</p>
              <button type="button" className="btn btn-quiet mt-3" onClick={() => setExpected({})}>{tr("امسح التوقعات", "Clear")}</button>
            </>
          ) : (
            <p className="mt-1 text-sm text-muted">{tr("اختار تقدير متوقع قدام أي مادة باقية وشوف معدلك هيبقى كام. مش هيتحفظ.", "Pick an expected grade beside any unfinished course to see what it does to your GPA. Nothing is saved.")}</p>
          )}
        </section>
      </div>

      <div className="min-w-0">
        <div className="panel rise flex flex-col gap-2.5 p-3 sm:flex-row sm:gap-3 sm:p-4 sm:items-center">
          <label className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute start-3 top-3.5 size-4 text-muted" aria-hidden />
            <input type="search" className="field ps-9!" placeholder={tr("دوّر بالرمز أو الاسم", "Search by code or name")} aria-label={tr("دوّر في المواد", "Search courses")} value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <Segmented<Filter> label={tr("عرض", "Show")} value={filter} onChange={setFilter}
            options={[{ value: "all", label: tr("الكل", "All") }, { value: "done", label: tr("خلصت", "Completed") }, { value: "ahead", label: tr("باقية", "Remaining") }]} />
        </div>

        {!shown.length && <p className="py-16 text-center text-muted">{q ? tr("مفيش مادة بالاسم أو الرمز ده.", "No course matches that name or code.") : tr("لسه مفيش مواد هنا.", "No courses here yet.")}</p>}

        {groups.map((g) => {
          const year = Math.floor(g / 10);
          const inGroup = (c: Course) => groupOf(c) === g;
          const average = gpa(courses.filter(inGroup)).cgpa;
          const all = courses.filter(inGroup);
          return (
            <details key={g} open className="group mt-5">
              <summary className="panel flex list-none items-center gap-3 p-3 hover:bg-sunken/50 sm:p-4 [&::-webkit-details-marker]:hidden">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-blue-500 to-indigo-500 text-white">
                  <ChevronIcon className="size-4 -rotate-90 transition-transform group-open:rotate-0 rtl:rotate-90 rtl:group-open:rotate-0" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <h2 className="font-semibold">{g ? tr(`السنة ${year}، ${semester(g % 10)}`, `Year ${year}, ${semester(g % 10)}`) : tr("مستويات الإنجليزي", "English levels")}</h2>
                  <span className="block text-xs text-muted">
                    {g ? count(hoursBy(all).total, "hour") : tr("مش محسوبة في الساعات ولا المعدل", "Not in your hours or GPA")} · <span className="text-ok-text">{tr(`${all.filter((c) => c.status === "done").length} من ${all.length} خلصت`, `${all.filter((c) => c.status === "done").length} of ${all.length} completed`)}</span>
                  </span>
                </span>
                {average !== null && <span className="text-sm text-muted">{tr("معدل", "GPA")} <b className="tabular-nums text-ink">{average.toFixed(2)}</b></span>}
              </summary>
              <ul className="mt-2 grid gap-2 sm:mt-3 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-4">
                {shown.filter(inGroup).map((c, i) => {
                  const waiting = missingPrereqs(c, courses);
                  const locked = c.status !== "done" && c.status !== "registered" && c.status !== "deferred" && waiting.length > 0;
                  const name = courseName(c, lang);
                  return (
                    <li key={c.code} style={{ "--i": i } as React.CSSProperties} className="panel lift rise relative flex items-center overflow-hidden sm:flex-col sm:items-stretch">
                      <span aria-hidden className={clsx("w-1 self-stretch bg-linear-to-r sm:h-1 sm:w-auto", c.status === "done" ? "from-emerald-500 to-emerald-400" : c.status === "registered" ? "from-blue-500 to-indigo-400" : c.status === "deferred" ? "from-amber-500 to-yellow-400" : c.status === "failed" ? "from-red-500 to-rose-400" : "from-gray-400/50 to-gray-300/50")} />
                      <button type="button" onClick={() => open(c.code)} className="min-w-0 flex-1 p-3 text-start sm:p-4 sm:pb-3">
                        <span className="flex items-center gap-2 sm:justify-between">
                          <b className="truncate text-sm font-semibold">{shortCode(c.code, lang)}</b>
                          <DifficultyBadge difficulty={c.difficulty} />
                        </span>
                        <span className="mt-0.5 block text-sm max-sm:leading-snug sm:mt-1 sm:text-muted">{name}</span>
                        {isOpenSlot(c) && <span className="mt-0.5 block text-xs font-medium text-brand">{tr("دوس واختار مادتك", "Tap to choose your course")}</span>}
                        <span className="mt-0.5 block text-xs leading-relaxed text-muted sm:hidden">
                          {count(c.hours, "hour")} · {locked
                            ? <span className="text-bad">{tr("محتاجة", "Needs")} {list(waiting.map((w) => shortCode(w, lang)))}</span>
                            : <span className={c.status === "done" ? "text-ok-text" : c.status === "failed" ? "text-bad" : c.status === "deferred" ? "text-warn-text" : "text-brand"}>{c.status === "todo" ? tr("تقدر تسجّلها", "Ready to register") : tr(...STATUS[c.status])}</span>}
                        </span>
                        <FailedBefore course={c} className="mt-0.5 block text-xs text-bad sm:mt-1.5" />
                        <span className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted max-sm:hidden">
                          <StatusBadge status={c.status} />
                          <span className="flex items-center gap-1"><ClockIcon className="size-3" aria-hidden />{count(c.hours, "hour")}</span>
                        </span>
                      </button>
                      <div className="flex items-center justify-between gap-3 border-line pe-3 sm:min-h-16 sm:border-t sm:px-4 sm:py-2.5">
                        <span className="min-w-0 text-xs text-muted max-sm:hidden">
                          {locked ? (
                            <span className="flex items-center gap-1.5 text-bad"><LockIcon className="size-3.5 shrink-0" aria-hidden />{tr("محتاجة", "Needs")} {list(waiting.map((w) => shortCode(w, lang)))}</span>
                          ) : isExtra(c) && c.status !== "todo" ? tr(...STATUS[c.status]) : c.status === "done" ? tr("الدرجة", "Grade") : c.status === "registered" || c.status === "deferred" ? tr("تقدير متوقع", "Expected grade") : <span className="text-brand">{tr("تقدر تسجّلها", "Ready to register")}</span>}
                        </span>
                        {isExtra(c) || isExempt(c) ? <NoGrade course={c} /> : c.status === "done" ? (
                          <GradeInput grade={c.grade} label={`${tr("درجة", "Grade for")} ${name}`} onCommit={(grade) => setGrade(c.code, grade)} />
                        ) : (
                          <select
                            className={clsx("field w-24! shrink-0 sm:w-28! border-dashed! ps-2.5! pe-7!", !expected[c.code] && "text-muted!")}
                            aria-label={`${tr("التقدير المتوقع في", "Expected grade for")} ${name}`}
                            value={expected[c.code] ?? ""}
                            onChange={(e) => setExpected((x) => {
                              const rest = { ...x };
                              delete rest[c.code];
                              return e.target.value ? { ...rest, [c.code]: e.target.value as Letter } : rest;
                            })}
                          >
                            <option value="">{tr("متوقع", "Expect")}</option>
                            {SCALE.map((s) => <option key={s.letter} value={s.letter}>{letter(s.letter)}</option>)}
                          </select>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </details>
          );
        })}
      </div>
    </div>
    {/* On small screens the result sits far above the course being tried, so it is repeated here. */}
    {guesses.length > 0 && projected !== null && (
      <div className="fixed inset-x-3 bottom-[calc(var(--dock-top)+8px)] z-10 mx-auto flex max-w-md items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-4 py-2 shadow-lg shadow-ink/5 md:hidden">
        <p className="text-sm">{tr("المعدل المتوقع", "Projected GPA")} <b className="ms-1 text-lg tabular-nums">{projected.toFixed(2)}</b></p>
        <button type="button" className="min-h-11 px-2 text-sm font-medium underline" onClick={() => setExpected({})}>{tr("امسح", "Clear")}</button>
      </div>
    )}
    </>
  );
}
