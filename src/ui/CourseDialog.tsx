"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { courseName, shortCode } from "@/core/catalog";
import { formatGrade, parseGrade } from "@/core/grades";
import { missingPrereqs, unlocks } from "@/core/planner";
import { deleteCourse, pinCourse, planOf, saveCourse, withGrade } from "@/core/store";
import { nextTerm, termLabel } from "@/core/terms";
import type { Course, Difficulty, PlannerState, Status } from "@/core/types";
import { MarkLetter, Segmented } from "./controls";
import { DIFFICULTY, STATUS } from "./labels";
import { notify } from "./notify";
import { useLang } from "./prefs";
import { CloseIcon } from "./icons";

/** Pass a code to open that course, or null to add a new one. */
const OpenCourse = createContext<(code: string | null) => void>(() => {});
export const useOpenCourse = () => useContext(OpenCourse);

const BLANK: Course = { code: "", name: "", hours: 3, difficulty: 3, status: "todo", prereqs: [], year: 1, semester: 1 };

export function CourseDialogProvider({ state, children }: { state: PlannerState; children: ReactNode }) {
  const [open, setOpen] = useState<{ code: string | null } | null>(null);
  const show = useMemo(() => (code: string | null) => setOpen({ code }), []);
  const course = open?.code ? state.courses.find((c) => c.code === open.code) : undefined;
  return (
    <OpenCourse value={show}>
      {children}
      {open && (open.code === null || course) && (
        <CourseDialog key={open.code ?? "new"} state={state} course={course} onClose={() => setOpen(null)} />
      )}
    </OpenCourse>
  );
}

function CourseDialog({ state, course, onClose }: { state: PlannerState; course?: Course; onClose: () => void }) {
  const { lang, tr, count, list } = useLang();
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Course>(course ?? BLANK);
  const [grade, setGradeText] = useState(course?.status === "registered" ? "" : formatGrade(course?.grade));
  const [term, setTerm] = useState(course && state.pins[course.code] !== undefined ? String(state.pins[course.code]) : "");
  const [error, setError] = useState("");

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  /** Plays the way out before the dialog is removed. */
  const leave = () => {
    ref.current?.setAttribute("data-closing", "");
    setTimeout(onClose, 150);
  };

  const plan = planOf(state);
  const name = (code: string) => {
    const c = state.courses.find((x) => x.code === code);
    return c ? `${shortCode(code, lang)} ${courseName(c, lang)}` : code;
  };
  const patch = (p: Partial<Course>) => {
    setDraft((d) => ({ ...d, ...p }));
    setError("");
  };

  const terms = useMemo(() => {
    const last = plan.terms.at(-1)?.term ?? plan.start;
    const out: number[] = [];
    for (let t = plan.start; out.length < 16 && t <= last + 3; t = nextTerm(t, state.settings.includeSummer)) out.push(t);
    return out;
  }, [plan, state.settings.includeSummer]);
  const earliest = useMemo(() => {
    const waiting = course ? missingPrereqs(course, state.courses) : [];
    return Math.max(-1, ...waiting.map((p) => plan.terms.find((t) => t.courses.some((c) => c.course.code === p))?.term ?? -1));
  }, [course, plan, state.courses]);

  const save = () => {
    const code = draft.code.trim();
    if (!code) return setError(tr("اكتب رمز المادة.", "Enter a course code."));
    if (state.courses.some((c) => c.code.toLowerCase() === code.toLowerCase() && c.code !== course?.code)) {
      return setError(tr(`المادة ${code} موجودة بالفعل.`, `${code} is already in your courses.`));
    }
    let next: Course = { ...draft, code, name: draft.name.trim() || code };
    if (next.status === "done" || next.status === "failed") {
      const parsed = grade.trim() ? parseGrade(grade) : undefined;
      if (parsed === null) return setError(tr("الدرجة رقم من 0 إلى 100 أو تقدير مثل B+‎.", "A grade is a number from 0 to 100, or a letter such as B+."));
      if (next.status === "failed") next = withGrade(next, parsed?.letter === "F" ? parsed : { letter: "F" });
      else next = withGrade(next, parsed);
    } else if (!(course?.grade?.letter === "F" && (next.status === "registered" || next.status === "withdrawn"))) {
      // Retaking or dropping a failed course does not erase the failure.
      next = withGrade(next, undefined);
    }
    const undo = saveCourse(course?.code ?? null, next);
    if (next.status === "todo" || next.status === "failed" || next.status === "withdrawn") pinCourse(next.code, term ? Number(term) : null);
    notify("success", course ? tr("تم حفظ المادة", "Course saved") : tr("تمت إضافة المادة", "Course added"), { text: courseName(next, lang), undo });
    leave();
  };

  const remove = () => {
    if (!course) return;
    const undo = deleteCourse(course.code);
    notify("removed", tr(`تم حذف ${shortCode(course.code, lang)}`, `${shortCode(course.code, lang)} deleted`), { text: courseName(course, lang), undo, duration: 8000 });
    onClose();
  };

  const opens = course ? unlocks(course.code, state.courses) : [];
  const ahead = draft.status === "todo" || draft.status === "failed" || draft.status === "withdrawn";
  const label = "mb-1.5 block text-sm font-medium";

  const details = (
    <div className="grid gap-4 sm:grid-cols-2">
      <label><span className={label}>{tr("رمز المادة", "Course code")}</span>
        <input className="field" dir="auto" value={draft.code} maxLength={60} onChange={(e) => patch({ code: e.target.value })} />
      </label>
      <label><span className={label}>{tr("اسم المادة", "Course name")}</span>
        <input className="field" dir="auto" value={draft.name} maxLength={200} onChange={(e) => patch({ name: e.target.value })} />
      </label>
      <label><span className={label}>{tr("الساعات المعتمدة", "Credit hours")}</span>
        <select className="field" value={draft.hours} onChange={(e) => patch({ hours: Number(e.target.value) })}>
          {[...new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, draft.hours])].map((h) => <option key={h} value={h}>{h}</option>)}
        </select>
      </label>
      <label><span className={label}>{tr("الصعوبة", "Difficulty")}</span>
        <select className="field" value={draft.difficulty} onChange={(e) => patch({ difficulty: Number(e.target.value) as Difficulty })}>
          {([1, 2, 3, 4, 5] as Difficulty[]).map((d) => <option key={d} value={d}>{tr(...DIFFICULTY[d])}</option>)}
        </select>
      </label>
      <label><span className={label}>{tr("السنة في الخطة الدراسية", "Year in the study plan")}</span>
        <select className="field" value={draft.year} onChange={(e) => patch({ year: Number(e.target.value) })}>
          {[...new Set([1, 2, 3, 4, draft.year])].map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </label>
      <label><span className={label}>{tr("الفصل في الخطة الدراسية", "Term in the study plan")}</span>
        <select className="field" value={draft.semester} onChange={(e) => patch({ semester: Number(e.target.value) })}>
          <option value={1}>{tr("الأول", "First")}</option>
          <option value={2}>{tr("الثاني", "Second")}</option>
          <option value={3}>{tr("الصيفي", "Summer")}</option>
        </select>
      </label>
      <fieldset className="sm:col-span-2">
        <legend className={label}>{tr("المتطلبات السابقة", "Prerequisites")}</legend>
        <div className="max-h-44 overflow-y-auto rounded-xl border border-line p-1">
          {state.courses.filter((c) => c.code !== course?.code).map((c) => (
            <label key={c.code} className="flex min-h-10 items-center gap-2 rounded-md px-2 text-sm hover:bg-sunken">
              <input
                type="checkbox"
                className="size-4 accent-brand"
                checked={draft.prereqs.includes(c.code)}
                onChange={(e) => patch({ prereqs: e.target.checked ? [...draft.prereqs, c.code] : draft.prereqs.filter((p) => p !== c.code) })}
              />
              {name(c.code)}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        leave();
      }}
      onClick={(e) => e.target === ref.current && leave()}
      aria-labelledby="course-dialog-title"
      className="sheet m-auto max-h-[92dvh] w-[min(36rem,100vw)] overflow-hidden rounded-3xl bg-surface p-0 text-ink shadow-2xl max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none"
    >
      <form
        className="flex max-h-[92dvh] flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <header className="flex items-start justify-between gap-4 border-b border-line p-5">
          <div className="flex-1">
            <h2 id="course-dialog-title" className="text-lg font-semibold">
              {course ? courseName(course, lang) : tr("إضافة مادة", "Add a course")}
            </h2>
            {course && (
              <p className="text-sm text-muted">
                {shortCode(course.code, lang)} · {count(course.hours, "hour")} · {tr(...DIFFICULTY[course.difficulty])}
              </p>
            )}
          </div>
          <button type="button" onClick={leave} aria-label={tr("إغلاق", "Close")} className="-m-2 grid size-11 shrink-0 place-items-center rounded-xl hover:bg-sunken">
            <CloseIcon className="size-5" />
          </button>
        </header>

        <div className="space-y-5 overflow-y-auto p-5">
          {!course && details}
          <div>
            <span className={label}>{tr("الحالة", "Status")}</span>
            <Segmented<Status>
              label={tr("الحالة", "Status")}
              value={draft.status}
              onChange={(status) => patch({ status })}
              options={(["todo", "registered", "done", "failed", "withdrawn"] as Status[]).map((s) => ({ value: s, label: tr(...STATUS[s]) }))}
            />
          </div>
          {(draft.status === "done" || draft.status === "failed") && (
            <label className="block">
              <span className={label}>{tr("الدرجة أو التقدير (اختياري)", "Mark or letter grade (optional)")}</span>
              <span className="relative block">
              <input
                className="field"
                dir="ltr"
                autoComplete="off"
                placeholder="85 / B+"
                value={grade}
                onChange={(e) => {
                  setGradeText(e.target.value);
                  setError("");
                }}
              />
              <MarkLetter text={grade} />
              </span>
            </label>
          )}
          {course && ahead && (
            <label className="block">
              <span className={label}>{tr("الفصل", "Term")}</span>
              <select className="field" value={term} onChange={(e) => setTerm(e.target.value)}>
                <option value="">{tr("تلقائي، حسب الخطة", "Automatic, chosen by the plan")}</option>
                {terms.map((t) => (
                  <option key={t} value={t} disabled={t <= earliest}>
                    {termLabel(t, lang)}{t <= earliest ? tr(" (المتطلبات لم تكتمل)", " (prerequisites not finished)") : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          {course && (
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-medium">{tr("تحتاج قبلها", "Needs first")}</dt>
                <dd className="text-muted">{course.prereqs.length ? list(course.prereqs.map(name)) : tr("لا شيء", "Nothing")}</dd>
              </div>
              <div>
                <dt className="font-medium">{tr("تفتح بعدها", "Unlocks")}</dt>
                <dd className="text-muted">{opens.length ? list(opens.map((c) => name(c.code))) : tr("لا شيء", "Nothing")}</dd>
              </div>
            </dl>
          )}
          {course && (
            <details className="rounded-xl border border-line">
              <summary className="min-h-11 px-3 py-2.5 text-sm font-medium">{tr("تعديل بيانات المادة", "Edit course details")}</summary>
              <div className="space-y-4 border-t border-line p-3">
                {details}
                <button type="button" onClick={remove} className="btn border border-bad text-bad hover:bg-bad-soft">
                  {tr("حذف المادة", "Delete course")}
                </button>
              </div>
            </details>
          )}
        </div>

        <footer className="border-t border-line p-4">
          {error && <p role="alert" className="mb-3 text-sm text-bad">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" className="btn btn-main flex-1">{course ? tr("حفظ", "Save") : tr("إضافة المادة", "Add course")}</button>
            <button type="button" onClick={leave} className="btn btn-quiet">{tr("إلغاء", "Cancel")}</button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
