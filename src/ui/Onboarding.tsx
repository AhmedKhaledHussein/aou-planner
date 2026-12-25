"use client";

import { clsx } from "clsx";
import { useState } from "react";
import { courseName, shortCode } from "@/core/catalog";
import { hoursBy } from "@/core/grades";
import { missingPrereqs } from "@/core/planner";
import { currentTerm, setGrade, setState } from "@/core/store";
import { termLabel } from "@/core/terms";
import type { Course, PlannerState, Status } from "@/core/types";
import { GradeInput } from "./controls";
import { useLang } from "./prefs";
import { RestoreButton } from "./RestoreButton";

/** Ticks courses, along with everything they require. */
function mark(courses: Course[], codes: string[], status: Status): Course[] {
  const wanted = new Set(codes);
  if (status === "done") {
    for (const code of wanted) courses.find((c) => c.code === code)?.prereqs.forEach((p) => wanted.add(p));
  }
  return courses.map((c) => {
    if (!wanted.has(c.code) || c.status === status) return c;
    const next = { ...c, status };
    delete next.grade;
    return next;
  });
}

export function Onboarding({ state }: { state: PlannerState }) {
  const { lang, tr, count } = useLang();
  const [step, setStep] = useState(0);
  const { courses } = state;
  const done = courses.filter((c) => c.status === "done");
  const years = [...new Set(courses.map((c) => c.year))].sort((a, b) => a - b);
  const setStatus = (codes: string[], status: Status) => setState((s) => ({ ...s, courses: mark(s.courses, codes, status) }));

  // Offered for this term: not finished, and nothing missing before it.
  const open = courses.filter((c) => c.status !== "done" && !missingPrereqs(c, courses).length);
  const term = termLabel(currentTerm(), lang);

  const go = (n: number) => {
    setStep(n);
    window.scrollTo(0, 0);
  };
  const next = () => {
    if (step === 0) {
      // Going back and unticking a course can leave a registered one without its prerequisites.
      const ready = new Set(open.map((c) => c.code));
      setStatus(courses.filter((c) => c.status === "registered" && !ready.has(c.code)).map((c) => c.code), "todo");
    }
    if (step === 2 || (step === 1 && !done.length)) setState((s) => ({ ...s, onboarded: true }));
    else go(step + 1);
  };

  const row = (c: Course, status: Status) => (
    <label key={c.code} className={clsx("flex min-h-12 items-center gap-3 rounded-2xl border px-3 py-2 transition-[background-color,border-color,scale] duration-200 active:scale-[0.98] has-focus-visible:outline-2 has-focus-visible:outline-brand", c.status === status ? "border-brand/40 bg-brand-soft" : "border-line bg-surface hover:bg-sunken")}>
      <input type="checkbox" className="size-5 shrink-0 accent-brand" checked={c.status === status} onChange={(e) => setStatus([c.code], e.target.checked ? status : "todo")} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{courseName(c, lang)}</span>
        <span className="block text-xs text-muted">{shortCode(c.code, lang)} · {count(c.hours, "hour")}</span>
      </span>
    </label>
  );

  const titles = [
    tr("ما المواد التي أنهيتها؟", "Which courses have you finished?"),
    tr(`ما المواد المسجَّلة عليك في ${term}؟`, `Which courses are you taking in ${term}?`),
    tr("ما درجاتك؟", "What were your grades?"),
  ];
  const hints = [
    tr("علّم ما نجحت فيه، وسنعلّم متطلباته معه. إن كنت طالبًا جديدًا فاترك القائمة فارغة.", "Tick what you passed; its prerequisites are ticked for you. If you are new, leave the list empty."),
    tr("هذه هي المواد المفتوحة لك حسب ما أنهيته. إن لم تكن مسجَّلًا الآن فتابع.", "These are the courses open to you based on what you finished. If you are not registered now, carry on."),
    tr("اكتب الدرجة من 100 أو التقدير مثل B+‎. يمكنك ترك أي خانة وإكمالها لاحقًا.", "Enter a mark out of 100 or a letter such as B+. Leave any of them blank and fill them in later."),
  ];

  return (
    <main className="mx-auto max-w-3xl px-4 pb-32 pt-8 sm:pt-14">
      <p className="text-sm text-muted">{tr(`خطوة ${step + 1} من 3`, `Step ${step + 1} of 3`)}</p>
      <div aria-hidden className="mt-2 flex gap-1.5">
        {titles.map((t, i) => <span key={t} className={clsx("h-1.5 rounded-full transition-all duration-500 ease-(--spring)", i === step ? "w-10 bg-brand" : i < step ? "w-5 bg-brand/50" : "w-5 bg-line")} />)}
      </div>
      <div key={step} className="rise mt-4">
        <h1 className="text-2xl font-bold sm:text-4xl">{titles[step]}</h1>
        <p className="mt-3 max-w-xl text-muted">{hints[step]}</p>
      </div>

      {step === 0 && (
        <div className="mt-8 space-y-8">
          {years.map((y) => {
            const list = courses.filter((c) => c.year === y);
            const all = list.every((c) => c.status === "done");
            return (
              <section key={y}>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold">{tr(`السنة ${y}`, `Year ${y}`)}</h2>
                  <button type="button" className="btn btn-quiet" onClick={() => setStatus(list.map((c) => c.code), all ? "todo" : "done")}>
                    {all ? tr("إلغاء الكل", "Untick all") : tr("تعليم الكل", "Tick all")}
                  </button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">{list.map((c) => row(c, "done"))}</div>
              </section>
            );
          })}
          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-6 text-sm text-muted">
            {tr("استخدمت المخطِّط من قبل؟", "Used the planner before?")}
            <RestoreButton />
          </div>
        </div>
      )}
      {step === 1 && <div className="mt-8 grid gap-2 sm:grid-cols-2">{open.map((c) => row(c, "registered"))}</div>}
      {step === 2 && (
        <ul className="panel mt-8 divide-y divide-line">
          {/* Failing grades stay listed here so a typo can be corrected. */}
          {courses.filter((c) => c.status === "done" || c.status === "failed").map((c) => (
            <li key={c.code} className="flex items-center justify-between gap-4 px-4 py-3">
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{courseName(c, lang)}</span>
                <span className="block text-xs text-muted">{shortCode(c.code, lang)}</span>
              </span>
              <GradeInput grade={c.grade} label={`${tr("درجة", "Grade for")} ${courseName(c, lang)}`} onCommit={(g) => setGrade(c.code, g)} />
            </li>
          ))}
        </ul>
      )}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <p className="flex-1 text-sm font-medium" aria-live="polite">
            {tr(`${hoursBy(courses).done} من ${hoursBy(courses).total} ساعة مكتملة`, `${hoursBy(courses).done} of ${hoursBy(courses).total} hours done`)}
          </p>
          {step > 0 && <button type="button" className="btn btn-quiet" onClick={() => go(step - 1)}>{tr("رجوع", "Back")}</button>}
          <button type="button" className="btn btn-main" onClick={next}>
            {step === 2 || (step === 1 && !done.length) ? tr("اعرض خطتي", "Show my plan") : tr("التالي", "Next")}
          </button>
        </div>
      </div>
    </main>
  );
}
