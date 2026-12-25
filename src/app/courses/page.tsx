"use client";

import { clsx } from "clsx";
import { useState } from "react";
import { courseName, shortCode } from "@/core/catalog";
import { classify, gpa, neededFor, projectGpa, SCALE } from "@/core/grades";
import { missingPrereqs } from "@/core/planner";
import { setGrade, updateSettings } from "@/core/store";
import type { Course, Letter } from "@/core/types";
import { DifficultyBadge, StatusBadge } from "@/ui/bits";
import { GradeInput, Segmented } from "@/ui/controls";
import { useOpenCourse } from "@/ui/CourseDialog";
import { CLASS } from "@/ui/labels";
import { CountUp } from "@/ui/motion";
import { useLang } from "@/ui/prefs";
import { usePlannerState } from "@/ui/Shell";
import { ChevronIcon, ClockIcon, LockIcon, PlusIcon, SearchIcon } from "@/ui/icons";

type Filter = "all" | "done" | "ahead";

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
  const groups = [...new Set(shown.map((c) => c.year * 10 + c.semester))].sort((a, b) => a - b);
  const semester = (s: number) => [tr("الفصل الأول", "first term"), tr("الفصل الثاني", "second term"), tr("الفصل الصيفي", "summer term")][s - 1];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold ltr:tracking-tight">{tr("موادي ودرجاتي", "Courses & grades")}</h1>
        <button type="button" className="btn btn-main" onClick={() => open(null)}><PlusIcon className="size-4" aria-hidden />{tr("إضافة مادة", "Add course")}</button>
      </div>
    <div className="mt-5 space-y-5">
      <div className="grid gap-3 md:grid-cols-3">
        <section className="panel rise p-5" style={{ "--i": 0 } as React.CSSProperties}>
          <h2 className="text-sm font-semibold">{tr("المعدل التراكمي", "Cumulative GPA")}</h2>
          {grades.cgpa === null ? (
            <p className="mt-2 text-sm text-muted">{tr("يظهر المعدل بعد إدخال أول درجة.", "Your GPA appears after the first grade.")}</p>
          ) : (
            <>
              <p className="mt-1 flex items-baseline gap-3">
                <span className="text-4xl font-semibold tabular-nums"><CountUp value={grades.cgpa} digits={2} /></span>
                <span className="text-muted">{tr(...CLASS[classify(grades.cgpa)])}</span>
              </p>
              <p className="mt-1 text-sm text-muted">{tr(`محسوب على ${count(grades.hours, "hour")}.`, `Based on ${count(grades.hours, "hour")}.`)}</p>
            </>
          )}
          {grades.missing > 0 && <p className="mt-2 text-sm text-warn-text">{tr(`${count(grades.missing, "course")} مكتملة بلا درجة، ولا تدخل في المعدل.`, `${count(grades.missing, "course")} completed without a grade, not counted.`)}</p>}
        </section>

        <section className="panel rise p-5" style={{ "--i": 1 } as React.CSSProperties}>
          <h2 className="text-sm font-semibold">{tr("المعدل المستهدف", "Target GPA")}</h2>
          <div className="mt-2 flex items-center gap-4">
            <input type="range" min={2} max={4} step={0.05} value={settings.targetGpa} onChange={(e) => updateSettings({ targetGpa: Number(e.target.value) })}
              aria-label={tr("المعدل المستهدف", "Target GPA")} className="h-11 min-w-0 flex-1 accent-brand" />
            <output className="font-semibold tabular-nums">{settings.targetGpa.toFixed(2)}</output>
          </div>
          <p className="text-sm text-muted">
            {target.kind === "needed" && tr(`تحتاج متوسط ${target.average.toFixed(2)} نقطة في كل ساعة باقية، أي تقدير ${letter(target.letter)} تقريبًا.`, `You need to average ${target.average.toFixed(2)} points per remaining hour, about a ${letter(target.letter)}.`)}
            {target.kind === "secured" && tr("هذا المعدل مضمون بمجرد نجاحك في الباقي.", "You already have this secured if you pass the rest.")}
            {target.kind === "impossible" && tr(`لا يمكن الوصول إليه. أعلى معدل ممكن هو ${target.best.toFixed(2)}.`, `Out of reach. The highest you can get is ${target.best.toFixed(2)}.`)}
            {target.kind === "finished" && tr("لا توجد مواد باقية لتغيير المعدل.", "There are no courses left to change your GPA.")}
          </p>
        </section>

        <section aria-live="polite" className="panel rise p-5" style={{ "--i": 2 } as React.CSSProperties}>
          <h2 className="text-sm font-semibold">{tr("ماذا لو؟", "What if?")}</h2>
          {guesses.length && projected !== null ? (
            <>
              <p className="mt-1 flex items-baseline gap-3">
                <span className="text-4xl font-semibold tabular-nums"><CountUp value={projected} digits={2} /></span>
                <span className="text-sm text-muted">{tr(...CLASS[classify(projected)])}</span>
              </p>
              <p className="mt-1 text-sm text-muted">{tr(`لو حصلت على التقديرات المتوقعة في ${count(guesses.length, "course")}.`, `If you get the grades you picked in ${count(guesses.length, "course")}.`)}</p>
              <button type="button" className="btn btn-quiet mt-3" onClick={() => setExpected({})}>{tr("مسح التوقعات", "Clear")}</button>
            </>
          ) : (
            <p className="mt-1 text-sm text-muted">{tr("اختر تقديرًا متوقعًا أمام أي مادة باقية لترى أثره على معدلك. لا يُحفظ.", "Pick an expected grade beside any unfinished course to see what it does to your GPA. Nothing is saved.")}</p>
          )}
        </section>
      </div>

      <div className="min-w-0">
        <div className="panel rise flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <label className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute start-3 top-3.5 size-4 text-muted" aria-hidden />
            <input type="search" className="field ps-9!" placeholder={tr("ابحث بالرمز أو الاسم", "Search by code or name")} aria-label={tr("بحث في المواد", "Search courses")} value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <Segmented<Filter> label={tr("عرض", "Show")} value={filter} onChange={setFilter}
            options={[{ value: "all", label: tr("الكل", "All") }, { value: "done", label: tr("مكتملة", "Completed") }, { value: "ahead", label: tr("باقية", "Remaining") }]} />
        </div>

        {!shown.length && <p className="py-16 text-center text-muted">{q ? tr("لا توجد مادة بهذا الاسم أو الرمز.", "No course matches that name or code.") : tr("لا توجد مواد هنا بعد.", "No courses here yet.")}</p>}

        {groups.map((g) => {
          const year = Math.floor(g / 10);
          const inGroup = (c: Course) => c.year * 10 + c.semester === g;
          const average = gpa(courses.filter(inGroup)).cgpa;
          const all = courses.filter(inGroup);
          return (
            <details key={g} open className="group mt-5">
              <summary className="panel flex list-none items-center gap-3 p-4 hover:bg-sunken/50 [&::-webkit-details-marker]:hidden">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-blue-500 to-indigo-500 text-white">
                  <ChevronIcon className="size-4 -rotate-90 transition-transform group-open:rotate-0 rtl:rotate-90 rtl:group-open:rotate-0" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <h2 className="font-semibold">{tr(`السنة ${year}، ${semester(g % 10)}`, `Year ${year}, ${semester(g % 10)}`)}</h2>
                  <span className="block text-xs text-muted">
                    {count(all.reduce((n, c) => n + c.hours, 0), "hour")} · <span className="text-ok-text">{tr(`${all.filter((c) => c.status === "done").length} من ${all.length} مكتملة`, `${all.filter((c) => c.status === "done").length} of ${all.length} completed`)}</span>
                  </span>
                </span>
                {average !== null && <span className="text-sm text-muted">{tr("معدل", "GPA")} <b className="tabular-nums text-ink">{average.toFixed(2)}</b></span>}
              </summary>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {shown.filter(inGroup).map((c, i) => {
                  const waiting = missingPrereqs(c, courses);
                  const locked = c.status !== "done" && c.status !== "registered" && waiting.length > 0;
                  const name = courseName(c, lang);
                  return (
                    <li key={c.code} style={{ "--i": i } as React.CSSProperties} className="panel lift rise relative flex flex-col overflow-hidden">
                      <span aria-hidden className={clsx("h-1 bg-linear-to-r", c.status === "done" ? "from-emerald-500 to-emerald-400" : c.status === "registered" ? "from-blue-500 to-indigo-400" : c.status === "failed" ? "from-red-500 to-rose-400" : "from-gray-400/50 to-gray-300/50")} />
                      <button type="button" onClick={() => open(c.code)} className="flex-1 p-4 pb-3 text-start">
                        <span className="flex items-center justify-between gap-2">
                          <b className="truncate text-sm font-semibold">{shortCode(c.code, lang)}</b>
                          <DifficultyBadge difficulty={c.difficulty} />
                        </span>
                        <span className="mt-1 block text-sm text-muted">{name}</span>
                        <span className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
                          <StatusBadge status={c.status} />
                          <span className="flex items-center gap-1"><ClockIcon className="size-3" aria-hidden />{count(c.hours, "hour")}</span>
                        </span>
                      </button>
                      <div className="flex min-h-16 items-center justify-between gap-3 border-t border-line px-4 py-2.5">
                        <span className="min-w-0 text-xs text-muted">
                          {locked ? (
                            <span className="flex items-center gap-1.5 text-bad"><LockIcon className="size-3.5 shrink-0" aria-hidden />{tr("تحتاج", "Needs")} {list(waiting.map((w) => shortCode(w, lang)))}</span>
                          ) : c.status === "done" ? tr("الدرجة", "Grade") : c.status === "registered" ? tr("تقدير متوقع", "Expected grade") : <span className="text-brand">{tr("متاحة للتسجيل", "Ready to register")}</span>}
                        </span>
                        {c.status === "done" ? (
                          <GradeInput grade={c.grade} label={`${tr("درجة", "Grade for")} ${name}`} onCommit={(grade) => setGrade(c.code, grade)} />
                        ) : (
                          <select
                            className={clsx("field w-28! shrink-0 border-dashed! px-2!", !expected[c.code] && "text-muted!")}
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
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 flex items-center justify-between gap-4 border-t border-line bg-sunken px-4 py-2 md:hidden">
        <p className="text-sm">{tr("المعدل المتوقع", "Projected GPA")} <b className="ms-1 text-lg tabular-nums">{projected.toFixed(2)}</b></p>
        <button type="button" className="min-h-11 px-2 text-sm font-medium underline" onClick={() => setExpected({})}>{tr("مسح", "Clear")}</button>
      </div>
    )}
    </>
  );
}
