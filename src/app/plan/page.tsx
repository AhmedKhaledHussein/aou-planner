"use client";

import { DndContext, DragOverlay, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { clsx } from "clsx";
import { useState, type CSSProperties } from "react";
import { courseName, shortCode } from "@/core/catalog";
import { externalPrereqs, missingPrereqs, type PlannedCourse, type PlannedTerm } from "@/core/planner";
import { clearPins, currentTerm, pinCourse, planOf, updateSettings } from "@/core/store";
import { isSummer, nextTerm, termLabel } from "@/core/terms";
import type { Course, Mode } from "@/core/types";
import { Block } from "@/ui/Block";
import { Stepper } from "@/ui/controls";
import { useOpenCourse } from "@/ui/CourseDialog";
import { MODE, MODE_HINT } from "@/ui/labels";
import { courseTransition, glide } from "@/ui/motion";
import { PlanSheet, printAs } from "@/ui/PlanSheet";
import { notify } from "@/ui/notify";
import { useLang } from "@/ui/prefs";
import { usePlannerState } from "@/ui/Shell";
import { PrinterIcon, RocketIcon, ScalesIcon, TargetIcon, WarningIcon } from "@/ui/icons";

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
    missingPrereqs(course, courses).filter(
      (p) => (plan.terms.find((t) => t.courses.some((c) => c.course.code === p))?.term ?? Infinity) >= term,
    );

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
    if (blocked.length) {
      const names = list(blocked.map((b) => shortCode(b, lang)));
      notify("error", tr(`${code} تحتاج ${names} أولًا`, `${code} needs ${names} first`), { text: tr("اختر فصلًا بعد انتهاء المتطلبات.", "Choose a term after its prerequisites.") });
      return;
    }
    change(
      () => pinCourse(course.code, term),
      tr(`ثبّتنا ${code} في ${termLabel(term, lang)}`, `${code} is fixed to ${termLabel(term, lang)}`),
      tr("ورتّبنا باقي المواد حولها.", "The rest was arranged around it."),
    );
  };

  const set = (settings: Parameters<typeof updateSettings>[0]) => glide(() => updateSettings(settings));

  const starts: number[] = [];
  const now = currentTerm();
  for (let t = !settings.includeSummer && isSummer(now) ? now + 1 : now; starts.length < 5; t = nextTerm(t, settings.includeSummer)) starts.push(t);
  const registered = plan.terms.find((t) => t.registered);
  const lastTerm = plan.terms.at(-1);
  const outside = externalPrereqs(courses);
  const pinned = plan.terms.some((t) => t.courses.some((c) => c.pinned));
  const broken = plan.terms.flatMap((t) => t.courses).filter((c) => c.missing.length);

  const brokenText = (b: PlannedCourse) => {
    const code = shortCode(b.course.code, lang);
    const needs = list(b.missing.map((m) => shortCode(m, lang)));
    return tr(`${code} موضوعة قبل أن تنتهي ${needs}. انقلها إلى فصل لاحق.`, `${code} comes before ${needs} is finished. Move it to a later term.`);
  };
  const stuck = plan.unplaced.length > 0 && tr("لا يمكن ترتيب هذه المواد لأن متطلباتها تعتمد على بعضها: ", "These courses cannot be scheduled because their prerequisites depend on each other: ") + list(plan.unplaced.map((c) => shortCode(c.code, lang)));
  const notes = [...(stuck ? [stuck] : []), ...broken.map(brokenText)];

  return (
    <>
    <PlanSheet state={state} plan={plan} notes={notes} />
    <div className="print:hidden">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold ltr:tracking-tight">{tr("خطتي", "My plan")}</h1>
          <p className="mt-1 text-sm text-muted">
            {plan.finish !== null
              ? tr(`التخرّج في ${termLabel(plan.finish, lang)}، بعد ${count(plan.terms.filter((t) => t.courses.length).length, "term")}.`, `Graduating in ${termLabel(plan.finish, lang)}, after ${count(plan.terms.filter((t) => t.courses.length).length, "term")}.`)
              : plan.unplaced.length
                ? tr("بعض المواد لا يمكن ترتيبها.", "Some courses cannot be scheduled.")
                : tr("لا توجد مواد باقية.", "There are no courses left.")}
          </p>
        </div>
        <button type="button" onClick={() => printAs(tr("خطتي الدراسية - مخطِّط AOU", "My study plan - AOU Planner"))} className="btn btn-main">
          <PrinterIcon className="size-5" />{tr("طباعة أو حفظ PDF", "Print or save PDF")}
        </button>
      </div>

      <section aria-label={tr("إعدادات الخطة", "Plan settings")} className="mt-6">
        <div role="radiogroup" aria-label={tr("أسلوب الخطة", "Plan style")} className="grid gap-3 sm:grid-cols-3">
          {MODES.map(({ id, icon: Icon, color }, i) => {
            const active = settings.mode === id;
            return (
              <label key={id} style={{ "--i": i } as CSSProperties} className={clsx("lift rise group relative flex items-start gap-3 overflow-hidden rounded-[18px] border bg-surface p-4 pt-5 has-focus-visible:outline-2 has-focus-visible:outline-brand", active ? "border-brand shadow-lg ring-2 shadow-brand/10 ring-brand/20" : "border-line hover:border-brand/50")}>
                <input type="radio" name="mode" className="sr-only" checked={active} onChange={() => set({ mode: id })} />
                <span aria-hidden className={clsx("absolute inset-x-0 top-0 h-1 bg-linear-to-r", color)} />
                <span className={clsx("grid size-10 shrink-0 place-items-center rounded-xl bg-linear-to-br text-white shadow-md transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110", color)}><Icon className="size-5" aria-hidden /></span>
                <span>
                  <b className={clsx("block text-sm font-semibold", active && "text-brand")}>{tr(...MODE[id])}</b>
                  <span className="mt-0.5 block text-xs leading-relaxed text-muted">{tr(...MODE_HINT[id])}</span>
                </span>
              </label>
            );
          })}
        </div>
        <div className="panel rise mt-3 flex flex-wrap items-end p-4 gap-x-8 gap-y-5 text-sm">
          <div>
            <p className="mb-1.5 font-medium">{tr("أقصى ساعات في الفصل", "Most hours in a term")}</p>
            <Stepper label={tr("أقصى ساعات في الفصل", "Most hours in a term")} value={settings.maxHours} min={9} max={24} onChange={(maxHours) => set({ maxHours })} />
          </div>
          <label>
            <span className="mb-1.5 block font-medium">{tr("ابدأ التخطيط من", "Start planning from")}</span>
            <select className="field" value={plan.start} onChange={(e) => set({ startTerm: Number(e.target.value) })}>
              {[...new Set([plan.start, ...starts])].filter((t) => !registered || t > registered.term).sort((a, b) => a - b).map((t) => (
                <option key={t} value={t}>{termLabel(t, lang)}</option>
              ))}
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-2.5 font-medium">
            <input type="checkbox" className="size-5 accent-brand" checked={settings.includeSummer} onChange={(e) => set({ includeSummer: e.target.checked })} />
            {tr("أدرس في الصيف", "I take summer terms")}
          </label>
          {settings.includeSummer && (
            <div>
              <p className="mb-1.5 font-medium">{tr("أقصى ساعات في الصيف", "Most hours in summer")}</p>
              <Stepper label={tr("أقصى ساعات في الصيف", "Most hours in summer")} value={settings.summerMaxHours} min={3} max={18} onChange={(summerMaxHours) => set({ summerMaxHours })} />
            </div>
          )}
        </div>
      </section>

      {notes.map((n) => <Notice key={n}>{n}</Notice>)}

      <div className="mt-6 flex min-h-11 flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">{tr("اسحب أي مادة إلى فصل آخر، أو اضغط عليها لتفاصيلها. على الموبايل اضغط مطوّلًا ثم اسحب.", "Drag a course to another term, or select it for details. On a phone, hold it first, then drag.")}</p>
        {pinned && <button type="button" className="btn btn-quiet" onClick={() => change(clearPins, tr("عاد الترتيب التلقائي", "Back to the automatic plan"))}>{tr("إلغاء تثبيت المواد", "Unpin all courses")}</button>}
      </div>

      <DndContext
        sensors={sensors}
        onDragStart={(e) => setDragging(courses.find((c) => c.code === e.active.id) ?? null)}
        onDragEnd={drop}
        onDragCancel={() => setDragging(null)}
      >
        <ol className="mt-3 space-y-3">
          {plan.terms.map((t, i) => (
            <TermRow key={t.term} index={i} planned={t} blocked={!!dragging && !t.registered && blockers(dragging, t.term).length > 0} />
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
          {tr(`${list(outside)} مطلوبة لبعض موادك لكنها خارج الخطة، فافترضنا أنك اجتزتها أو أُعفيت منها باختبار تحديد المستوى. إن لم يكن كذلك فأضفها من صفحة المواد.`, `${list(outside)} is required by some of your courses but is not part of the plan. We assume you passed it or were exempted by the placement test. If not, add it on the courses page.`)}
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

function TermRow({ planned: t, blocked, index = 0 }: { planned: PlannedTerm; blocked: boolean; index?: number }) {
  const { lang, tr, count, list } = useLang();
  const { setNodeRef, isOver } = useDroppable({ id: String(t.term), disabled: t.registered });
  const over = t.hours > t.capacity;
  const hard = t.courses.filter((c) => c.course.difficulty >= 4).length;
  return (
    <li ref={setNodeRef} style={{ "--i": index + 2 } as CSSProperties} className={clsx("panel rise p-4 transition-[opacity,scale,border-color] duration-200", blocked && "opacity-40", isOver && !blocked && "scale-[1.015] border-brand!")}>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="font-semibold">
          {termLabel(t.term, lang)}
          {t.registered && <span className="ms-2 text-xs font-medium rounded-full bg-brand-soft px-2 py-0.5 text-brand">{tr("مسجَّل الآن", "Registered")}</span>}
        </h2>
        <p className={clsx("text-sm", over ? "font-semibold text-bad" : "text-muted")}>
          {tr(`${t.hours} من ${t.capacity} ساعة`, `${t.hours} of ${t.capacity} hours`)}
          {over && tr("، أكثر من الحد", ", over the limit")}
          {hard > 1 && ` · ${tr(`${count(hard, "course")} ${hard === 2 ? "صعبتان" : "صعبة"}`, `${hard} hard courses`)}`}
        </p>
      </div>
      <div className={clsx("track h-16", isOver && (blocked ? "outline-2 outline-bad" : "outline-2 outline-brand"))} style={{ "--units": Math.max(t.capacity, t.hours) } as CSSProperties}>
        {t.courses.map((c) => <DraggableBlock key={c.course.code} planned={c} fixed={t.registered} />)}
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-muted sm:hidden">{list(t.courses.map((c) => courseName(c.course, lang)))}</p>
    </li>
  );
}

function DraggableBlock({ planned, fixed }: { planned: PlannedCourse; fixed: boolean }) {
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
      style={{ viewTransitionName: courseTransition(course.code) }}
      onClick={() => open(course.code)}
      onContextMenu={(e) => e.preventDefault()}
      className={clsx("touch-manipulation select-none", !fixed && "cursor-grab", isDragging && "opacity-30")}
    />
  );
}
