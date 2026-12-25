"use client";

import { clsx } from "clsx";
import { useState } from "react";
import { shortCode } from "@/core/catalog";
import { choose, electiveOf, electivesFor, isOpenSlot, slotOf, type Elective } from "@/core/electives";
import { missingPrereqs } from "@/core/planner";
import { saveCourse } from "@/core/store";
import type { Course } from "@/core/types";
import { CheckIcon } from "./icons";
import { useLang } from "./prefs";

/** The courses a student can put in an elective place, or their own if it is not in the list. */
export function ElectivePicker({ courses, course, draft, onChange }: { courses: Course[]; course: Course; draft: Course; onChange: (next: Course) => void }) {
  const { lang, tr, list } = useLang();
  const slot = slotOf(course)!;
  const picked = !isOpenSlot(draft);
  const [open, setOpen] = useState(!picked);
  const [other, setOther] = useState(picked && !electiveOf(draft));
  const all = electivesFor(slot);

  const option = (e: Elective) => {
    const taken = courses.some((c) => c.code === e.code && c.code !== course.code);
    const waiting = missingPrereqs({ code: e.code, prereqs: e.prereqs ?? [] } as Course, courses);
    const on = !other && draft.code === e.code;
    return (
      <label key={e.code} className={clsx("flex gap-3 rounded-xl border p-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand", taken ? "opacity-55" : "cursor-pointer", on ? "border-brand bg-brand-soft" : "border-line hover:bg-sunken")}>
        <input type="radio" name="elective" className="mt-0.5 size-5 shrink-0 accent-brand" checked={on} disabled={taken}
          onChange={() => {
            setOther(false);
            onChange(choose(draft.slot || isOpenSlot(draft) ? draft : { ...draft, slot }, e));
          }} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{lang === "ar" ? e.ar : e.name}</span>
          <span className="block text-xs text-muted"><bdi>{e.code}</bdi>{lang === "ar" && <> · <bdi>{e.name}</bdi></>}</span>
          {e.about && <span className="mt-1 block text-xs leading-relaxed text-muted">{e.about[lang]}</span>}
          {taken ? <span className="mt-1 block text-xs font-medium">{tr("موجودة في موادك", "Already in your courses")}</span>
            : !e.prereqs ? <span className="mt-1 block text-xs font-medium text-warn-text">{tr("متطلباتها مش منشورة، اسأل عنها", "Its prerequisites are not published, so ask")}</span>
            : waiting.length > 0 && <span className="mt-1 block text-xs font-medium text-warn-text">{tr("محتاجة قبلها", "Needs first")} {list(waiting.map((w) => shortCode(w, lang)))}</span>}
        </span>
      </label>
    );
  };

  const group = "mb-2 mt-4 text-xs font-semibold text-muted";
  const more = all.filter((e) => !e.listed);
  return (
    <section aria-label={tr("المادة الاختيارية", "Elective course")} className="rounded-2xl border border-brand/30 p-3.5">
      <div className="flex items-center justify-between gap-3">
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
          {picked && (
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

/** The same choice in one line, for the first setup. `ready` leaves out courses whose prerequisites are not finished. */
export function ElectiveSelect({ courses, course, ready, onPick }: { courses: Course[]; course: Course; ready?: boolean; onPick?: (code: string) => void }) {
  const { lang, tr } = useLang();
  const slot = slotOf(course);
  if (!slot) return null;
  const own = !isOpenSlot(course) && !electiveOf(course);
  return (
    <label className="flex basis-full items-center gap-2 pb-2 ps-2 text-xs text-muted">
      {!isOpenSlot(course) && <CheckIcon className="size-4 shrink-0 text-ok" aria-hidden />}
      <select className="field min-w-0 flex-1 text-sm!" aria-label={tr("اختار المادة", "Choose the course")} value={isOpenSlot(course) ? "" : course.code}
        onChange={(e) => {
          const next = choose(course, electivesFor(slot).find((x) => x.code === e.target.value) ?? null);
          saveCourse(course.code, next);
          onPick?.(next.code);
        }}>
        <option value="">{tr("أنهي مادة؟ (ممكن بعدين)", "Which course? (can wait)")}</option>
        {own && <option value={course.code}>{course.name}</option>}
        {electivesFor(slot).map((x) => (
          <option key={x.code} value={x.code} disabled={courses.some((c) => c !== course && c.code === x.code) || (ready && missingPrereqs({ code: x.code, prereqs: x.prereqs ?? [] } as Course, courses).length > 0)}>
            {x.code} · {lang === "ar" ? x.ar : x.name}
          </option>
        ))}
      </select>
    </label>
  );
}
