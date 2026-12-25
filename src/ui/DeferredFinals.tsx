"use client";

import { clsx } from "clsx";
import { courseName, shortCode } from "@/core/catalog";
import { examHours, examTerm } from "@/core/planner";
import { setGrade } from "@/core/store";
import { termLabel } from "@/core/terms";
import type { Course } from "@/core/types";
import { TONES } from "./bits";
import { GradeInput } from "./controls";
import { useOpenCourse } from "./CourseDialog";
import { HourglassIcon } from "./icons";
import { useLang } from "./prefs";

const deferredIn = (courses: Course[]) => courses.filter((c) => c.status === "deferred");

/** Deferred finals, each waiting for its grade. */
export function DeferredFinals({ courses }: { courses: Course[] }) {
  const { lang, tr, count } = useLang();
  const open = useOpenCourse();
  const deferred = deferredIn(courses);
  if (!deferred.length) return null;
  return (
    <section aria-labelledby="deferred-finals">
      <h2 id="deferred-finals" className="mb-3 flex items-center gap-2 font-semibold"><HourglassIcon className="size-5 text-warn-text" aria-hidden />{tr("فاينلات مؤجّلة", "Deferred finals")}</h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {deferred.map((c) => (
          <li key={c.code} className="panel flex min-w-0 items-center justify-between gap-3 p-4">
            <button type="button" onClick={() => open(c.code)} className="min-w-0 flex-1 text-start">
              <b className="text-sm font-semibold">{shortCode(c.code, lang)}</b>
              <span className="mt-1 block text-sm leading-snug">{courseName(c, lang)}</span>
              <span className="block text-xs text-warn-text">{count(c.hours, "hour")} · {tr("الامتحان في", "Exam in")} {termLabel(examTerm(c)!, lang)}</span>
            </button>
            <GradeInput label={`${tr("درجة", "Grade for")} ${courseName(c, lang)}`} onCommit={(g) => g && setGrade(c.code, g)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** How much of a term's hours belongs to deferred finals, to follow the total. */
export function DeferredHours({ courses, term }: { courses: Course[]; term: number }) {
  const { tr, count } = useLang();
  const hours = examHours(courses, term);
  return hours > 0 && <span className="text-warn-text"> · {tr(`منهم ${count(hours, "hour")} لفاينل مؤجّل`, `including ${count(hours, "hour")} with a deferred final`)}</span>;
}

/** The same in one line, for the plan and its printed sheet. */
export function DeferredNote({ courses, className }: { courses: Course[]; className?: string }) {
  const { lang, tr, list } = useLang();
  const deferred = deferredIn(courses);
  if (!deferred.length) return null;
  const items = list(deferred.map((c) => tr(`${shortCode(c.code, lang)} في ${termLabel(examTerm(c)!, lang)}`, `${shortCode(c.code, lang)} in ${termLabel(examTerm(c)!, lang)}`)));
  return <p className={clsx(TONES.warn, className)}>{tr(`فاينلات مؤجّلة: ${items}.`, `Deferred finals: ${items}.`)}</p>;
}
