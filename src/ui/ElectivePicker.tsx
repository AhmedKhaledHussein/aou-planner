"use client";

import { clsx } from "clsx";
import { useEffect, useRef, useState } from "react";
import { courseName, shortCode } from "@/core/catalog";
import { choose, electiveOf, electivesFor, isOpenSlot, outsideNeeds, slotOf, type Elective } from "@/core/electives";
import { missingPrereqs } from "@/core/planner";
import type { Course } from "@/core/types";
import { CloseIcon } from "./icons";
import { useLang } from "./prefs";

/** The courses a student can put in an elective place, or their own if it is not in the list. */
export function ElectivePicker({ courses, course, draft, ready, required, onChange }: {
  courses: Course[]; course: Course; draft: Course; onChange: (next: Course) => void;
  /** Only courses that can be taken now. */
  ready?: boolean;
  /** Always open, inside a dialog of its own, and cannot be left empty. */
  required?: boolean;
}) {
  const { lang, tr, list } = useLang();
  const slot = slotOf(course)!;
  const picked = !isOpenSlot(draft);
  const [open, setOpen] = useState(!picked || !!required);
  const [other, setOther] = useState(picked && !electiveOf(draft));
  const all = electivesFor(slot);

  const option = (e: Elective) => {
    const taken = courses.some((c) => c.code === e.code && c.code !== course.code);
    const waiting = missingPrereqs({ code: e.code, prereqs: e.prereqs ?? [] } as Course, courses);
    const outside = outsideNeeds(e, courses);
    const off = taken || outside.length > 0 || (ready && waiting.length > 0);
    const on = !other && draft.code === e.code;
    return (
      <label key={e.code} className={clsx("flex gap-3 rounded-xl border p-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand", off ? "opacity-55" : "cursor-pointer", on ? "border-brand bg-brand-soft" : "border-line hover:bg-sunken")}>
        <input type="radio" name="elective" className="mt-0.5 size-5 shrink-0 accent-brand" checked={on} disabled={off}
          onChange={() => {
            setOther(false);
            onChange(choose(draft.slot || isOpenSlot(draft) ? draft : { ...draft, slot }, e));
          }} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{lang === "ar" ? e.ar : e.name}</span>
          <span className="block text-xs text-muted"><bdi>{e.code}</bdi>{lang === "ar" && <> · <bdi>{e.name}</bdi></>}</span>
          {e.about && <span className="mt-1 block text-xs leading-relaxed text-muted">{e.about[lang]}</span>}
          {taken ? <span className="mt-1 block text-xs font-medium">{tr("موجودة في موادك", "Already in your courses")}</span>
            : outside.length > 0 ? <span className="mt-1 block text-xs font-medium text-warn-text">{tr("محتاجة", "Needs")} {list(outside.map((w) => shortCode(w, lang)))}{tr("، ومش في خطة تخصصك", ", which your major does not include")}</span>
            : !e.prereqs ? <span className="mt-1 block text-xs font-medium text-warn-text">{tr("متطلباتها مش منشورة، اسأل عنها", "Its prerequisites are not published, so ask")}</span>
            : waiting.length > 0 && <span className="mt-1 block text-xs font-medium text-warn-text">{tr("محتاجة قبلها", "Needs first")} {list(waiting.map((w) => shortCode(w, lang)))}</span>}
        </span>
      </label>
    );
  };

  const group = "mb-2 mt-4 text-xs font-semibold text-muted";
  const more = all.filter((e) => !e.listed);
  return (
    <section aria-label={tr("المادة الاختيارية", "Elective course")} className={clsx(!required && "rounded-2xl border border-brand/30 p-3.5")}>
      <div className={clsx("flex items-center justify-between gap-3", required && "sr-only")}>
        <h3 className="font-semibold">{open ? tr("اختار مادتك", "Choose your course") : tr("المادة الاختيارية", "Elective course")}</h3>
        {!open && <button type="button" className="btn btn-quiet" onClick={() => setOpen(true)}>{tr("غيّر المادة", "Change")}</button>}
      </div>
      {!open ? (
        <p className="mt-1 text-sm leading-relaxed text-muted">{electiveOf(draft)?.about?.[lang] ?? tr("إنت اللي اخترتها في المكان ده.", "You chose it for this place.")}</p>
      ) : (
        <>
          <p className="mt-1 text-xs leading-relaxed text-muted">{tr("مش كل المواد بتنزل كل ترم، فاتأكد من جدول التسجيل قبل ما تعتمد عليها.", "Not every course runs each term. Check the registration schedule before you count on one.")}</p>
          {more.length > 0 && <h4 className={group}>{tr("اختياري الكلية", "Faculty electives")}</h4>}
          <div className={clsx("grid gap-2", !more.length && "mt-3")}>{all.filter((e) => e.listed).map(option)}</div>
          {more.length > 0 && <>
            <h4 className={group}>{tr("مواد تانية في كتالوج الكلية، اسأل مرشدك لو تنفع اختياري", "Others in the faculty catalogue. Ask your advisor if they count")}</h4>
            <div className="grid gap-2">{more.map(option)}</div>
          </>}
          <div className={clsx("mt-2 rounded-xl border p-3", other ? "border-brand bg-brand-soft" : "border-line")}>
            <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
              <input type="radio" name="elective" className="size-5 shrink-0 accent-brand" checked={other}
                onChange={() => {
                  setOther(true);
                  onChange({ ...choose(draft, null), slot, code: "", name: "" });
                }} />
              {tr("مادة تانية مش في القايمة", "Another course, not listed")}
            </label>
            {other && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <input className="field" dir="auto" maxLength={60} aria-label={tr("رمز المادة", "Course code")} placeholder={tr("الرمز، زي GR131", "Code, such as GR131")} value={draft.code} onChange={(e) => onChange({ ...draft, code: e.target.value })} />
                <input className="field" dir="auto" maxLength={200} aria-label={tr("اسم المادة", "Course name")} placeholder={tr("اسم المادة", "Course name")} value={draft.name} onChange={(e) => onChange({ ...draft, name: e.target.value })} />
              </div>
            )}
          </div>
          {picked && !required && (
            <button type="button" className="btn btn-quiet mt-2 w-full" onClick={() => {
              setOther(false);
              onChange(choose({ ...draft, slot }, null));
            }}>{tr("لسه ما قررتش، شيل الاختيار", "Not decided, clear the choice")}</button>
          )}
        </>
      )}
    </section>
  );
}

/** Whether an elective place holds a course that can be saved. */
const isNamed = (draft: Course, course: Course, courses: Course[]) =>
  !isOpenSlot(draft) && !!draft.code.trim() && !!draft.name.trim() &&
  !courses.some((c) => c.code !== course.code && c.code.toLowerCase() === draft.code.trim().toLowerCase());

/** Asks for the course before an elective place is ticked in the first setup. Closing it leaves things as they were. */
export function ElectiveDialog({ courses, course, ready, onSave, onClose }: { courses: Course[]; course: Course; ready: boolean; onSave: (chosen: Course) => void; onClose: () => void }) {
  const { lang, tr } = useLang();
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(course);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const leave = () => {
    ref.current?.setAttribute("data-closing", "");
    setTimeout(onClose, 150);
  };
  return (
    <dialog ref={ref} aria-labelledby="elective-title" onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        leave();
      }}
      onClick={(e) => e.target === ref.current && leave()}
      className="sheet m-auto max-h-[88dvh] w-[min(36rem,100vw)] overflow-hidden rounded-3xl bg-surface p-0 text-ink shadow-2xl max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none">
      <form className="flex max-h-[88dvh] flex-col" onSubmit={(e) => {
        e.preventDefault();
        if (!isNamed(draft, course, courses)) return;
        onSave({ ...draft, code: draft.code.trim(), name: draft.name.trim() });
        leave();
      }}>
        <header className="flex items-center justify-between gap-4 border-b border-line p-5 short:py-2.5">
          <h2 id="elective-title" className="text-lg font-semibold">{lang === "ar" ? `اختار مادة ${courseName(choose(course, null), "ar")}` : `Choose your ${courseName(choose(course, null), "en").toLowerCase()}`}</h2>
          <button type="button" onClick={leave} aria-label={tr("اقفل", "Close")} className="-m-2 grid size-11 shrink-0 place-items-center rounded-xl hover:bg-sunken"><CloseIcon className="size-5" /></button>
        </header>
        <div className="overflow-y-auto overscroll-contain p-4"><ElectivePicker required ready={ready} courses={courses} course={course} draft={draft} onChange={setDraft} /></div>
        <footer className="flex gap-2 border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))] short:py-2">
          <button type="submit" className="btn btn-main flex-1" disabled={!isNamed(draft, course, courses)}>{tr("اختار المادة دي", "Use this course")}</button>
          <button type="button" className="btn btn-quiet" onClick={leave}>{tr("إلغاء", "Cancel")}</button>
        </footer>
      </form>
    </dialog>
  );
}
