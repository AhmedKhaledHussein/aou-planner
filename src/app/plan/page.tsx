"use client";

import { DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { clsx } from "clsx";
import { useState, type CSSProperties } from "react";
import { EXTRA, courseName, shortCode } from "@/core/catalog";
import { LIMIT } from "@/core/limits";
import { isLadder } from "@/core/english";
import { externalPrereqs, metAfter, missingPrereqs, termsWithExams, type PlannedCourse, type PlannedTerm } from "@/core/planner";
import { clearPins, currentTerm, pinCourse, planOf, setMode, updateSettings } from "@/core/store";
import { isSummer, nextTerm, termLabel } from "@/core/terms";
import type { Course, Mode } from "@/core/types";
import { Block } from "@/ui/Block";
import { DeferredHours } from "@/ui/DeferredFinals";
import { Stepper } from "@/ui/controls";
import { useOpenCourse } from "@/ui/CourseDialog";
import { MODE, MODE_HINT } from "@/ui/labels";
import { HourLimit } from "@/ui/HourLimit";
import { ModeOutcome } from "@/ui/ModeOutcome";
import { courseTransition, glide } from "@/ui/motion";
import { PlanSheet, printAs } from "@/ui/PlanSheet";
import { notify } from "@/ui/notify";
import { useLang } from "@/ui/prefs";
import { usePlannerState } from "@/ui/Shell";
import { HourglassIcon, PrinterIcon, RocketIcon, ScalesIcon, TargetIcon, WarningIcon } from "@/ui/icons";

const MODES: { id: Mode; icon: typeof RocketIcon; color: string }[] = [
  { id: "fast", icon: RocketIcon, color: "from-orange-500 to-red-500" },
  { id: "balanced", icon: ScalesIcon, color: "from-blue-500 to-indigo-500" },
  { id: "gpa", icon: TargetIcon, color: "from-emerald-500 to-teal-500" },
];

export default function PlanPage() {
  const state = usePlannerState();
  const { lang, tr, count, list } = useLang();
  const { courses, settings } = state;
  const plan = planOf(state);
  const [dragging, setDragging] = useState<Course | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A short hold, so swiping over a course still scrolls the page.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  );

  /** Prerequisites of `course` that the plan does not finish before `term`. */
  const blockers = (course: Course, term: number) =>
    missingPrereqs(course, courses).filter((p) => metAfter(p, courses, plan) >= term);

  const change = (action: () => () => void, title: string, text?: string) => {
    let undo = () => {};
    glide(() => {
      undo = action();
      notify("info", title, { text, undo: () => glide(undo) });
    });
  };

  const drop = (e: DragEndEvent) => {
    const course = dragging;
    setDragging(null);
    if (!course || !e.over) return;
    const term = Number(e.over.id);
    if (plan.terms.find((t) => t.term === term)?.courses.some((c) => c.course.code === course.code)) return;
    const blocked = blockers(course, term);
    const code = shortCode(course.code, lang);
    if (isLadder(course)) {
      notify("error", tr(`${code} مكانها ثابت`, `${code} cannot be moved`), { text: tr("مستويات الإنجليزي لحد EL111 لازم تتاخد ورا بعض من غير ما تفوّت ترم.", "English levels up to EL111 are taken term after term, with none skipped.") });
      return;
    }
    if (blocked.length) {
      const names = list(blocked.map((b) => shortCode(b, lang)));
      notify("error", tr(`${code} محتاجة ${names} الأول`, `${code} needs ${names} first`), { text: tr("اختار ترم بعد ما المتطلبات تخلص.", "Choose a term after its prerequisites.") });
      return;
    }
    change(
      () => pinCourse(course.code, term),
      tr(`ثبّتنا ${code} في ${termLabel(term, lang)}`, `${code} is fixed to ${termLabel(term, lang)}`),
      tr("ورتّبنا باقي المواد حواليها.", "The rest was arranged around it."),
    );
  };

  const set = (settings: Parameters<typeof updateSettings>[0]) => glide(() => updateSettings(settings));

  const starts: number[] = [];
  const now = currentTerm();
  for (let t = !settings.includeSummer && isSummer(now) ? now + 1 : now; starts.length < 5; t = nextTerm(t, settings.includeSummer)) starts.push(t);
  const registered = plan.terms.find((t) => t.registered);
  const lastTerm = plan.terms.at(-1);
  // A known placement answers for the preparatory levels that are not in the plan.
  const outside = externalPrereqs(courses).filter((c) => !settings.english || !EXTRA.some((e) => e.code === c));
  const pinned = plan.terms.some((t) => t.courses.some((c) => c.pinned));
  const broken = plan.terms.flatMap((t) => t.courses).filter((c) => c.missing.length);

  const brokenText = (b: PlannedCourse) => {
    const code = shortCode(b.course.code, lang);
    const needs = list(b.missing.map((m) => shortCode(m, lang)));
    return tr(`${code} محطوطة قبل ما ${needs} تخلص. انقلها لترم بعد كده.`, `${code} comes before ${needs} is finished. Move it to a later term.`);
  };
  const stuck = plan.unplaced.length > 0 && tr("ماقدرناش نرتّب المواد دي لأن متطلباتها معتمدة على بعض: ", "These courses cannot be scheduled because their prerequisites depend on each other: ") + list(plan.unplaced.map((c) => shortCode(c.code, lang)));
  const notes = [...(stuck ? [stuck] : []), ...broken.map(brokenText)];

  return (
    <>
    <PlanSheet state={state} plan={plan} notes={notes} />
    <div className="print:hidden">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold ltr:tracking-tight">{tr("خطتي", "My plan")}</h1>
          <p className="mt-1 text-sm text-muted">
            {plan.finish !== null
              ? tr(`هتتخرّج في ${termLabel(plan.finish, lang)}، بعد ${count(plan.terms.filter((t) => t.courses.length).length, "term")}.`, `Graduating in ${termLabel(plan.finish, lang)}, after ${count(plan.terms.filter((t) => t.courses.length).length, "term")}.`)
              : plan.unplaced.length
                ? tr("فيه مواد ماقدرناش نرتّبها.", "Some courses cannot be scheduled.")
                : tr("مفيش مواد باقية.", "There are no courses left.")}
          </p>
        </div>
        <button type="button" onClick={() => printAs(tr("خطتي الدراسية - مخطِّط AOU", "My study plan - AOU Planner"))} aria-label={tr("اطبع أو احفظ PDF", "Print or save PDF")} className="btn btn-main shrink-0">
          <PrinterIcon className="size-5" /><span className="sm:hidden">PDF</span><span className="max-sm:hidden">{tr("اطبع أو احفظ PDF", "Print or save PDF")}</span>
        </button>
      </div>

      <section aria-label={tr("إعدادات الخطة", "Plan settings")} className="mt-6">
        <div role="radiogroup" aria-label={tr("أسلوب الخطة", "Plan style")} className="grid grid-cols-3 gap-2 sm:gap-3">
          {MODES.map(({ id, icon: Icon, color }, i) => {
            const active = settings.mode === id;
            return (
              <label key={id} style={{ "--i": i } as CSSProperties} className={clsx("lift rise group relative flex items-start gap-3 overflow-hidden rounded-[18px] border bg-surface p-4 pt-5 max-sm:flex-col max-sm:items-center max-sm:gap-2 max-sm:px-1.5 max-sm:pb-3 max-sm:text-center has-focus-visible:outline-2 has-focus-visible:outline-brand", active ? "border-brand shadow-lg ring-2 shadow-brand/10 ring-brand/20" : "border-line hover:border-brand/50")}>
                <input type="radio" name="mode" className="sr-only" checked={active} onChange={() => glide(() => setMode(id))} />
                <span aria-hidden className={clsx("absolute inset-x-0 top-0 h-1 bg-linear-to-r", color)} />
                <span className={clsx("grid size-10 shrink-0 place-items-center rounded-xl bg-linear-to-br text-white shadow-md transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110", color)}><Icon className="size-5" aria-hidden /></span>
                <span>
                  <b className={clsx("block text-sm font-semibold", active && "text-brand")}>{tr(...MODE[id])}</b>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted max-sm:sr-only">{tr(...MODE_HINT[id])}</span>
                  <ModeOutcome state={state} mode={id} className="max-sm:sr-only" />
                </span>
              </label>
            );
          })}
        </div>
        <div aria-hidden className="mt-2.5 px-1 text-xs text-muted sm:hidden">{tr(...MODE_HINT[settings.mode])}<ModeOutcome state={state} mode={settings.mode} /></div>
        <div className="panel rise mt-3 flex flex-col gap-3 p-4 text-sm sm:flex-row sm:flex-wrap sm:items-end sm:gap-x-8 sm:gap-y-5">
          <div className="max-sm:flex max-sm:items-center max-sm:justify-between">
            <p className="font-medium sm:mb-1.5">{tr("أقصى ساعات في الترم", "Most hours in a term")}</p>
            <Stepper label={tr("أقصى ساعات في الترم", "Most hours in a term")} value={settings.maxHours} min={9} max={LIMIT.regular} onChange={(maxHours) => set({ maxHours })} />
          </div>
          <label className="max-sm:flex max-sm:items-center max-sm:justify-between">
            <span className="block font-medium sm:mb-1.5">{tr("ابدأ الخطة من", "Start planning from")}</span>
            <select className="field max-sm:w-auto!" value={plan.start} onChange={(e) => set({ startTerm: Number(e.target.value) })}>
              {[...new Set([plan.start, ...starts])].filter((t) => !registered || t > registered.term).sort((a, b) => a - b).map((t) => (
                <option key={t} value={t}>{termLabel(t, lang)}</option>
              ))}
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-2.5 font-medium max-sm:flex-row-reverse max-sm:justify-between">
            <input type="checkbox" className="size-5 accent-brand" checked={settings.includeSummer} onChange={(e) => set({ includeSummer: e.target.checked })} />
            {tr("بدرس في الترم الصيفي", "I take summer terms")}
          </label>
          {settings.includeSummer && (
            <div className="max-sm:flex max-sm:items-center max-sm:justify-between">
              <p className="font-medium sm:mb-1.5">{tr("أقصى ساعات في الترم الصيفي", "Most hours in summer")}</p>
              <Stepper label={tr("أقصى ساعات في الترم الصيفي", "Most hours in summer")} value={settings.summerMaxHours} min={4} max={LIMIT.summer} onChange={(summerMaxHours) => set({ summerMaxHours })} />
            </div>
          )}
          <HourLimit state={state} className="w-full" />
        </div>
      </section>

      {notes.map((n) => <Notice key={n}>{n}</Notice>)}

      <div className="mt-6 flex min-h-11 flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          <span className="sm:hidden">{tr("دوس على المادة تشوف تفاصيلها، أو دوس مطوّل واسحبها لترم تاني.", "Tap a course for details, or hold it and drag it to another term.")}</span>
          <span className="max-sm:hidden">{tr("اسحب أي مادة لترم تاني، أو دوس عليها تشوف تفاصيلها.", "Drag a course to another term, or select it for details.")}</span>
        </p>
        {pinned && <button type="button" className="btn btn-quiet" onClick={() => change(clearPins, tr("رجعنا للترتيب التلقائي", "Back to the automatic plan"))}>{tr("فك تثبيت المواد", "Unpin all courses")}</button>}
      </div>

      <DndContext
        sensors={sensors}
        onDragStart={(e) => setDragging(courses.find((c) => c.code === e.active.id) ?? null)}
        onDragEnd={drop}
        onDragCancel={() => setDragging(null)}
      >
        <ol className="mt-3 space-y-3">
          {termsWithExams(plan, courses).map((t, i) => (
            <TermRow key={t.term} index={i} planned={t} exams={t.exams} blocked={!!dragging && !t.registered && blockers(dragging, t.term).length > 0} />
          ))}
          {lastTerm && !lastTerm.registered && dragging && (
            <TermRow planned={{ term: nextTerm(lastTerm.term, settings.includeSummer), registered: false, courses: [], hours: 0, capacity: settings.maxHours }} blocked={false} />
          )}
        </ol>
        <DragOverlay dropAnimation={null}>
          {dragging && (
            <div className="flex h-16 w-40 flex-col justify-center rotate-2 rounded-xl bg-brand px-3 text-brand-ink shadow-2xl shadow-brand/40">
              <b className="text-sm">{shortCode(dragging.code, lang)}</b>
              <span className="truncate text-xs">{courseName(dragging, lang)}</span>
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {outside.length > 0 && (
        <p className="mt-8 text-sm text-muted">
          {tr(`${list(outside)} مطلوبة لبعض موادك بس مش في الخطة، فاعتبرنا إنك عدّيتها أو اتعفيت منها بامتحان تحديد المستوى. لو لأ، حدّد مستواك من الإعدادات.`, `${list(outside)} is required by some of your courses but is not part of the plan. We assume you passed it or were exempted by the placement test. If not, set your English level in Settings.`)}
        </p>
      )}
    </div>
    </>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="mt-4 flex items-start gap-3 rounded-2xl bg-bad-soft px-4 py-3 text-sm text-bad">
      <WarningIcon className="mt-0.5 size-4 shrink-0" aria-hidden /><span>{children}</span>
    </p>
  );
}

function TermRow({ planned: t, exams = [], blocked, index = 0 }: { planned: PlannedTerm; exams?: Course[]; blocked: boolean; index?: number }) {
  const { lang, tr, count } = useLang();
  // Such a term is only here for an exam. Courses cannot be put in it.
  const examOnly = t.capacity === 0;
  const open = useOpenCourse();
  const { setNodeRef, isOver } = useDroppable({ id: String(t.term), disabled: t.registered || examOnly });
  const over = t.hours > t.capacity;
  const hard = t.courses.filter((c) => c.course.difficulty >= 4).length;
  return (
    <li ref={setNodeRef} style={{ "--i": index + 2 } as CSSProperties} className={clsx("panel rise p-4 transition-[opacity,scale,border-color] duration-200", blocked && "opacity-40", isOver && !blocked && "scale-[1.015] border-brand!")}>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="font-semibold">
          {termLabel(t.term, lang)}
          {t.registered && <span className="ms-2 text-xs font-medium rounded-full bg-brand-soft px-2 py-0.5 text-brand">{tr("مسجّل دلوقتي", "Registered")}</span>}
        </h2>
        {!examOnly && <p className={clsx("text-sm", over ? "font-semibold text-bad" : "text-muted")}>
          {tr(`${t.hours} من ${t.capacity} ساعة`, `${t.hours} of ${t.capacity} hours`)}
          <DeferredHours courses={exams} term={t.term} />
          {over && tr("، أكتر من الحد", ", over the limit")}
          {hard > 1 && ` · ${tr(`${count(hard, "course")} ${hard === 2 ? "صعبين" : "صعبة"}`, `${hard} hard courses`)}`}
        </p>}
      </div>
      {!examOnly && <><span aria-hidden className="mb-3 block h-1.5 overflow-hidden rounded-full bg-sunken sm:hidden">
        <span className={clsx("block h-full rounded-full", over ? "bg-bad" : "bg-brand/70")} style={{ width: `${Math.min(100, (t.hours / t.capacity) * 100)}%` }} />
      </span>
      <div className={clsx("track h-16 max-sm:flex max-sm:h-auto max-sm:min-h-12 max-sm:flex-col max-sm:gap-1.5 max-sm:bg-transparent! max-sm:bg-none!", isOver && (blocked ? "outline-2 outline-bad" : "outline-2 outline-brand"))} style={{ "--units": Math.max(t.capacity, t.hours) } as CSSProperties}>
        {t.courses.map((c) => <DraggableBlock key={c.course.code} planned={c} fixed={t.registered} held={isLadder(c.course)} />)}
        {exams.map((c) => <Block key={c.code} course={c} aria-label={`${tr("فاينل مؤجّل", "Deferred final")}: ${shortCode(c.code, lang)}، ${courseName(c, lang)}، ${count(c.hours, "hour")}`} onClick={() => open(c.code)} />)}
      </div></>}
      {examOnly && exams.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {exams.map((c) => (
            <li key={c.code} className="min-w-0 max-sm:w-full">
              <button type="button" onClick={() => open(c.code)} className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-warn/40 bg-warn-soft px-3 py-1.5 text-start text-sm text-warn-text">
                <HourglassIcon className="size-4 shrink-0" aria-hidden />
                <span className="min-w-0"><b className="font-semibold">{tr("فاينل مؤجّل", "Deferred final")}: <bdi>{shortCode(c.code, lang)}</bdi></b><span className="block text-xs">{courseName(c, lang)} · {count(c.hours, "hour")}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function DraggableBlock({ planned, fixed, held }: { planned: PlannedCourse; fixed: boolean; /** Can be picked up, to be told why it stays. */ held: boolean }) {
  const { course, pinned, missing } = planned;
  const open = useOpenCourse();
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: course.code, disabled: fixed });
  return (
    <Block
      ref={setNodeRef}
      {...listeners}
      course={course}
      pinned={pinned}
      problem={missing.length > 0}
      grip={!fixed && !held}
      style={{ viewTransitionName: courseTransition(course.code) }}
      onClick={() => open(course.code)}
      onContextMenu={(e) => e.preventDefault()}
      className={clsx("touch-manipulation select-none", !fixed && "cursor-grab", isDragging && "opacity-30")}
    />
  );
}
