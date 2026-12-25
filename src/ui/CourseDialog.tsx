"use client";

import { isExempt, isExtra, isLadder } from "@/core/english";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { courseName, shortCode } from "@/core/catalog";
import { contentOf } from "@/core/content";
import { isOpenSlot, slotOf } from "@/core/electives";
import { failsOf, formatGrade, parseGrade, withFails } from "@/core/grades";
import { asksFor, choices, swap } from "@/core/prereqs";
import { metAfter, missingPrereqs, OPENS_AT, unlocks } from "@/core/planner";
import { currentTerm, deleteCourse, pinCourse, planOf, saveCourse, withGrade } from "@/core/store";
import { deferredExamTerms, nextExamTerm, nextTerm, termLabel } from "@/core/terms";
import type { Course, Difficulty, PlannerState, Status } from "@/core/types";
import { CourseAbout } from "./CourseAbout";
import { MarkLetter, Segmented } from "./controls";
import { DIFFICULTY, STATUS } from "./labels";
import { notify } from "./notify";
import { useLang } from "./prefs";
import { Failures, RetakeStatus } from "./Failures";
import { IfFailed } from "./IfFailed";
import { ElectivePicker } from "./ElectivePicker";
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
  /** Null until the student says otherwise, so it can follow the status. */
  const [fails, setFails] = useState<number | null>(null);
  const [term, setTerm] = useState(course && state.pins[course.code] !== undefined ? String(state.pins[course.code]) : "");
  const [error, setError] = useState("");
  const content = course && contentOf(course.code);
  const [tab, setTab] = useState<"about" | "mine">(content ? "about" : "mine");

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const [before] = useState(() => JSON.stringify([draft, grade, term, fails]));
  const warned = useRef(false);

  /** Every way out except Cancel stops once if there are changes to lose. */
  const close = () => {
    if (!warned.current && JSON.stringify([draft, grade, term, fails]) !== before) {
      warned.current = true;
      setTab("mine");
      setError(tr("لسه ماحفظتش التعديلات. دوس احفظ، أو إلغاء عشان تقفل من غيرها.", "Your changes are not saved. Press Save, or Cancel to close without them."));
      return false;
    }
    leave();
    return true;
  };

  // On phones the header can be pulled down to close.
  const pull = useRef<{ from: number; by: number } | null>(null);
  const release = () => {
    const sheet = ref.current;
    if (!pull.current || !sheet) return;
    const { by } = pull.current;
    pull.current = null;
    sheet.style.setProperty("--out", `${by + 80}px`);
    if (by < 90 || !close()) {
      sheet.style.removeProperty("--out");
      sheet.style.transition = "translate 0.25s var(--spring)";
      sheet.style.translate = "";
    }
  };

  /** Plays the way out before the dialog is removed. */
  const leave = () => {
    ref.current?.setAttribute("data-closing", "");
    setTimeout(onClose, 150);
  };

  const plan = planOf(state);
  const name = (code: string) => {
    const named = choices(code).map((one) => {
      const c = state.courses.find((x) => x.code === one);
      return c ? `${shortCode(one, lang)} ${courseName(c, lang)}` : one;
    });
    return named.join(tr(" أو ", " or "));
  };
  const patch = (p: Partial<Course>) => {
    setDraft((d) => {
      const next = { ...d, ...p };
      // Emptying an elective place passes no slot, so it has to go.
      if ("code" in p && "prereqs" in p && !p.slot) delete next.slot;
      return next;
    });
    warned.current = false;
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
    return Math.max(-1, ...waiting.map((p) => metAfter(p, state.courses, plan)).filter(Number.isFinite));
  }, [course, plan, state.courses]);

  // A course already registered is deferred from that term. Otherwise its final may also be the current term's.
  const from = state.settings.registeredTerm ?? currentTerm();
  const nextExam = nextExamTerm(from, currentTerm());
  const exams = [...new Set([
    nextExam,
    ...(course?.finalTerm === undefined ? [] : [course.finalTerm]),
    ...(course?.status === "registered" ? [] : [currentTerm()]),
    ...deferredExamTerms(from),
  ])].sort((a, b) => a - b);
  const exam = draft.finalTerm ?? nextExam;

  // Failing what was registered is one more failure than before.
  const retaken = draft.status === "failed" && (course?.status === "registered" || course?.status === "deferred");
  const failed = fails ?? (course ? failsOf(course) : 0) + (retaken ? 1 : 0);

  /** The failure stays as it was told, mark included, whatever became of the retake. */
  const retake = (status: Status) => {
    const typed = draft.status === "failed" ? parseGrade(grade) : null;
    setFails(Math.max(failed, 1));
    patch({ status, ...(status !== "failed" && typed?.letter === "F" && { grade: typed }) });
  };

  const save = () => {
    const code = draft.code.trim();
    if (!code) return setError(tr("اكتب رمز المادة.", "Enter a course code."));
    if (state.courses.some((c) => c.code.toLowerCase() === code.toLowerCase() && c.code !== course?.code)) {
      return setError(tr(`المادة ${code} موجودة أصلًا.`, `${code} is already in your courses.`));
    }
    if (course && isOpenSlot(draft) && draft.status !== "todo") return setError(tr("اختار المادة الاختيارية من القايمة الأول.", "Choose the elective course from the list first."));
    let next: Course = { ...draft, code, name: draft.name.trim() || code };
    const slot = course && slotOf(course);
    if (slot && code !== slot) next.slot = slot;
    if (next.status === "done" || next.status === "failed") {
      const parsed = grade.trim() ? parseGrade(grade) : undefined;
      if (parsed === null) return setError(tr("الدرجة رقم من 0 لـ 100 أو تقدير زي B+‎.", "A grade is a number from 0 to 100, or a letter such as B+."));
      if (next.status === "failed") next = withGrade(next, parsed?.letter === "F" ? parsed : { letter: "F" });
      else next = withGrade(next, parsed);
    } else if (!(next.grade?.letter === "F" && (next.status === "registered" || next.status === "withdrawn" || next.status === "deferred"))) {
      // Retaking or dropping a failed course does not erase the failure.
      next = withGrade(next, undefined);
    }
    next = withFails(next, failed);
    if (next.status === "deferred") next = { ...next, finalTerm: exam };
    else delete next.finalTerm;
    const undo = saveCourse(course?.code ?? null, next);
    if (next.status === "todo" || next.status === "failed" || next.status === "withdrawn") pinCourse(next.code, term ? Number(term) : null);
    notify("success", course ? tr("المادة اتحفظت", "Course saved") : tr("المادة اتضافت", "Course added"), { text: courseName(next, lang), undo });
    leave();
  };

  const remove = () => {
    if (!course) return;
    const undo = deleteCourse(course.code);
    notify("removed", tr(`مسحنا ${shortCode(course.code, lang)}`, `${shortCode(course.code, lang)} deleted`), { text: courseName(course, lang), undo, duration: 8000 });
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
      <label><span className={label}>{tr("الترم في الخطة الدراسية", "Term in the study plan")}</span>
        <select className="field" value={draft.semester} onChange={(e) => patch({ semester: Number(e.target.value) })}>
          <option value={1}>{tr("الأول", "First")}</option>
          <option value={2}>{tr("التاني", "Second")}</option>
          <option value={3}>{tr("الصيفي", "Summer")}</option>
        </select>
      </label>
      <fieldset className="sm:col-span-2">
        <legend className={label}>{tr("المتطلبات اللي قبلها", "Prerequisites")}</legend>
        <div className="max-h-44 overflow-y-auto overscroll-contain rounded-xl border border-line p-1">
          {state.courses.filter((c) => c.code !== course?.code).map((c) => (
            <label key={c.code} className="flex min-h-10 items-center gap-2 rounded-md px-2 text-sm hover:bg-sunken">
              <input
                type="checkbox"
                className="size-4 accent-brand"
                checked={asksFor(draft.prereqs, c.code)}
                onChange={(e) => patch({ prereqs: e.target.checked ? [...draft.prereqs, c.code] : swap(draft.prereqs, c.code, null) })}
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
        close();
      }}
      onClick={(e) => e.target === ref.current && close()}
      aria-labelledby="course-dialog-title"
      className="sheet m-auto max-h-[92dvh] short:max-h-dvh w-[min(36rem,100vw)] overflow-hidden rounded-3xl bg-surface p-0 text-ink shadow-2xl max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none"
    >
      <form
        className="flex max-h-[92dvh] flex-col short:max-h-dvh"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <header
          className="relative flex items-start justify-between gap-4 border-b border-line p-5 max-sm:touch-none short:py-2.5"
          onTouchStart={(e) => {
            // The grab handle is only there on phones.
            if (e.touches.length === 1 && innerWidth < 640) pull.current = { from: e.touches[0].clientY, by: 0 };
          }}
          onTouchMove={(e) => {
            if (!pull.current || !ref.current) return;
            pull.current.by = Math.max(0, e.touches[0].clientY - pull.current.from);
            ref.current.style.transition = "none";
            ref.current.style.translate = `0 ${pull.current.by}px`;
          }}
          onTouchEnd={release}
          onTouchCancel={release}
        >
          <span aria-hidden className="absolute inset-x-0 top-2 mx-auto h-1 w-10 rounded-full bg-line sm:hidden" />
          <div className="flex-1">
            <h2 id="course-dialog-title" className="text-lg font-semibold">
              {course ? courseName(slotOf(course) && draft.name ? draft : course, lang) : tr("ضيف مادة", "Add a course")}
            </h2>
            {course && (
              <p className="text-sm text-muted">
                {shortCode((slotOf(course) && draft.code) || course.code, lang)} · {count(course.hours, "hour")} · {tr(...DIFFICULTY[(slotOf(course) ? draft : course).difficulty])}
              </p>
            )}
          </div>
          <button type="button" onClick={close} aria-label={tr("اقفل", "Close")} className="-m-2 grid size-11 shrink-0 place-items-center rounded-xl hover:bg-sunken">
            <CloseIcon className="size-5" />
          </button>
        </header>

        {content && (
          <div className="border-b border-line px-5 py-3 short:py-1.5">
            <Segmented label={tr("عرض", "Show")} value={tab} onChange={setTab}
              options={[{ value: "about", label: tr("عن المادة", "About") }, { value: "mine", label: tr("حالتي وخطتي", "My status") }]} />
          </div>
        )}
        {content && tab === "about" && (
          <div className="overflow-y-auto overscroll-contain p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"><CourseAbout content={content} /></div>
        )}
        {tab === "mine" && <>
        <div className="space-y-5 overflow-y-auto overscroll-contain p-5">
          {!course && details}
          {course && slotOf(course) && <ElectivePicker courses={state.courses} course={course} draft={draft} onChange={patch} />}
          <div>
            <span className={label}>{tr("الحالة", "Status")}</span>
            <Segmented<Status>
              label={tr("الحالة", "Status")}
              value={draft.status}
              onChange={(status) => patch({ status })}
              options={(["todo", "registered", "done", "failed", "withdrawn", "deferred"] as Status[]).map((s) => ({ value: s, label: tr(...STATUS[s]) }))}
            />
          </div>
          {course && isExtra(course) && <p className="rounded-xl bg-sunken p-3 text-sm leading-relaxed text-muted">{tr("مستوى إنجليزي تحضيري. لازم تعدّيه عشان تفتح اللي بعده، بس مش بيدخل في معدلك ولا في ساعات التخرّج.", "A preparatory English level. You pass it to open the next one, but it counts in neither your GPA nor your degree hours.")}</p>}
          {course && isExempt(course) && draft.status === "done" && <p className="rounded-xl bg-sunken p-3 text-sm leading-relaxed text-muted">{tr("معفي منها باختبار تحديد المستوى (CR). ساعاتها محسوبة، ومش داخلة في المعدل. لو كتبت درجة، الإعفاء هيتشال.", "Exempted by the placement test (CR). Its hours count and it stays out of your GPA. Entering a grade removes the exemption.")}</p>}
          {(draft.status === "done" || draft.status === "failed") && !(course && isExtra(course)) && (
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
              {draft.status === "failed" && opens.length > 0 && (
                <span className="mt-1.5 block text-xs leading-relaxed text-muted">
                  {tr(`اكتب الدرجة كرقم: من ${OPENS_AT} تقدر تسجّل المواد اللي بعدها وتعيد دي معاها. أقل من كده لازم تنجح فيها الأول.`, `Enter the mark as a number. From ${OPENS_AT} you can take the courses after it while you retake this one. Below that you have to pass it first.`)}
                </span>
              )}
            </label>
          )}
          {draft.status !== "todo" && !(isExempt(draft) && draft.status === "done") && (
            <div>
              <Failures course={withFails(draft, failed)} onChange={(n) => {
                setFails(n);
                warned.current = false;
                setError("");
              }} />
              {(failed > 0 || draft.status === "failed") && !isExtra(draft) && (
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{draft.status === "done"
                  ? tr("مش بتأثر على معدلك. درجة النجاح بس هي اللي محسوبة.", "This does not change your GPA. Only the passing grade counts.")
                  : tr("السقوط محسوب في معدلك مرة واحدة لحد ما تنجح، وساعتها درجة النجاح بتاخد مكانه.", "The failure counts once in your GPA until you pass. The passing grade then replaces it.")}</p>
              )}
            </div>
          )}
          {(draft.status === "failed" || (failed > 0 && (draft.status === "registered" || draft.status === "deferred"))) && <RetakeStatus course={draft} onChange={retake} />}
          {draft.status === "deferred" && (
            <label className="block">
              <span className={label}>{tr("هتمتحن الفاينل في", "You will sit the final in")}</span>
              <select className="field" value={exam} onChange={(e) => patch({ finalTerm: Number(e.target.value) })}>
                {exams.map((t) => <option key={t} value={t}>{termLabel(t, lang)}</option>)}
              </select>
              {opens.length > 0 && <span className="mt-1.5 block text-xs leading-relaxed text-muted">{tr("المواد اللي بعدها بتتحط في الخطة من الترم اللي بعد الامتحان.", "The courses after it are planned from the term after the exam.")}</span>}
            </label>
          )}
          {course && ahead && isLadder(course) && <p className="rounded-xl bg-sunken p-3 text-sm leading-relaxed text-muted">{tr("مستويات الإنجليزي لحد EL111 إجبارية وبتتاخد ورا بعض، فالخطة بتحطها في أول ترم متاح.", "English levels up to EL111 are compulsory and taken term after term, so the plan puts this one in the first term open to it.")}</p>}
          {course && ahead && !isLadder(course) && (
            <label className="block">
              <span className={label}>{tr("الترم", "Term")}</span>
              <select className="field" value={term} onChange={(e) => setTerm(e.target.value)}>
                <option value="">{tr("لوحده، حسب الخطة", "Automatic, chosen by the plan")}</option>
                {terms.map((t) => (
                  <option key={t} value={t} disabled={t <= earliest}>
                    {termLabel(t, lang)}{t <= earliest ? tr(" (المتطلبات لسه ماخلصتش)", " (prerequisites not finished)") : ""}
                  </option>
                ))}
              </select>
            </label>
          )}
          {course && (
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-medium">{tr("محتاجة قبلها", "Needs first")}</dt>
                <dd className="text-muted">{draft.prereqs.length ? list(draft.prereqs.map(name)) : tr("مفيش", "Nothing")}</dd>
              </div>
              <div>
                <dt className="font-medium">{tr("تفتح بعدها", "Unlocks")}</dt>
                <dd className="text-muted">{opens.length ? list(opens.map((c) => name(c.code))) : tr("مفيش", "Nothing")}</dd>
              </div>
            </dl>
          )}
          {course && course.status !== "done" && <IfFailed state={state} course={course} />}
          {course && (
            <details className="rounded-xl border border-line">
              <summary className="min-h-11 px-3 py-2.5 text-sm font-medium">{tr("عدّل بيانات المادة", "Edit course details")}</summary>
              <div className="space-y-4 border-t border-line p-3">
                {details}
                <button type="button" onClick={remove} className="btn border border-bad text-bad hover:bg-bad-soft">
                  {tr("امسح المادة", "Delete course")}
                </button>
              </div>
            </details>
          )}
        </div>

        <footer className="border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))] short:py-2">
          {error && <p role="alert" className="mb-3 text-sm text-bad">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" className="btn btn-main flex-1">{course ? tr("احفظ", "Save") : tr("ضيف المادة", "Add course")}</button>
            <button type="button" onClick={leave} className="btn btn-quiet">{tr("إلغاء", "Cancel")}</button>
          </div>
        </footer>
        </>}
      </form>
    </dialog>
  );
}
