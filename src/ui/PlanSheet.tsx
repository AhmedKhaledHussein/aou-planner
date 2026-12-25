"use client";

import { isExempt, isExtra } from "@/core/english";
import { clsx } from "clsx";
import { courseName, shortCode } from "@/core/catalog";
import { classify, gpa, hoursBy } from "@/core/grades";
import { majorOf } from "@/core/major";
import { examTerm, type Plan, type PlannedTerm } from "@/core/planner";
import { termLabel } from "@/core/terms";
import type { Course, PlannerState } from "@/core/types";
import { DeferredNote } from "./DeferredFinals";
import { Credits } from "./Footer";
import { LogoMark } from "./Logo";
import { CLASS, MAJOR, MODE } from "./labels";
import { useLang } from "./prefs";

/** Prints the page under a name that makes a good PDF file name. */
export function printAs(name: string) {
  const title = document.title;
  document.title = name;
  window.addEventListener("afterprint", () => { document.title = title; }, { once: true });
  window.print();
}

/**
 * The plan as an A4 document, shown only on paper.
 * The page itself has no margin, which keeps the browser's own date and address off the sheet;
 * the empty table head and foot repeat on every page and stand in for it.
 */
export function PlanSheet({ state, plan, notes }: { state: PlannerState; plan: Plan; notes: string[] }) {
  const { lang, tr, count, letter } = useLang();
  const { courses, settings } = state;
  const hours = hoursBy(courses);
  const { cgpa } = gpa(courses);
  const terms = plan.terms.filter((t) => t.courses.length);
  const done = courses.filter((c) => c.status === "done");
  const percent = hours.total ? Math.round((hours.done / hours.total) * 100) : 0;
  const today = new Date().toLocaleDateString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" });

  const facts = [
    [tr("المعدل التراكمي", "Cumulative GPA"), cgpa === null ? "—" : cgpa.toFixed(2), cgpa === null ? "" : tr(...CLASS[classify(cgpa)])],
    [tr("ساعات خلصت", "Hours earned"), String(hours.done), tr(`من ${hours.total} ساعة`, `of ${hours.total}`)],
    [tr("ساعات باقية", "Hours left"), String(hours.remaining), count(terms.length, "term")],
    [tr("التخرّج المتوقع", "Expected graduation"), plan.finish === null ? "—" : termLabel(plan.finish, lang), tr(`خطة: ${MODE[settings.mode][0]}`, `Plan: ${MODE[settings.mode][1]}`)],
  ];

  return (
    <table className="sheet-print hidden w-full text-[9.5pt] leading-normal print:table">
      <thead aria-hidden><tr><td className="h-[11mm] p-0" /></tr></thead>
      <tfoot aria-hidden><tr><td className="h-[11mm] p-0" /></tr></tfoot>
      <tbody><tr><td className="px-[12mm] py-0 align-top">
        <header className="flex items-center gap-3 rounded-2xl bg-brand px-5 py-4 text-white">
          <span className="grid size-11 place-items-center rounded-xl bg-white/20"><LogoMark className="size-7" /></span>
          <div className="flex-1">
            <h1 className="text-[16pt] font-semibold leading-normal">{tr("خطتي الدراسية لحد التخرّج", "My study plan to graduation")}</h1>
            <p className="mt-0.5 text-[9pt]">{tr(`بكالوريوس ${MAJOR[majorOf(state)][0]}، الجامعة العربية المفتوحة`, `BSc ${MAJOR[majorOf(state)][1]}, Arab Open University`)}</p>
          </div>
          <p className="text-end text-[8.5pt]">{today}<br />{tr("نسخة تجريبية", "Demo version")}</p>
        </header>

        <dl className="mt-3 grid grid-cols-4 gap-2">
          {facts.map(([label, value, hint]) => (
            <div key={label} className="rounded-xl border border-line px-3 py-2">
              <dt className="text-[8pt] text-muted">{label}</dt>
              <dd className="text-[13pt] font-semibold leading-snug">{value}</dd>
              <dd className="text-[8pt] text-muted">{hint}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-3 flex items-center gap-3 text-[8.5pt] font-semibold">
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-sunken"><span className="block h-full rounded-full bg-ok" style={{ width: `${percent}%` }} /></span>
          {tr(`${percent}% خلص`, `${percent}% complete`)}
        </div>

        {notes.map((n) => <p key={n} className="mt-2 rounded-lg bg-bad-soft px-3 py-1.5 text-[8.5pt] text-bad">{n}</p>)}

        <DeferredNote courses={courses} className="mt-2 rounded-lg px-3 py-1.5 text-[8.5pt]" />

        {terms.length > 0 && <h2 className="mb-2 mt-4 text-[12pt] font-semibold">{tr("الترمات الجاية", "Terms ahead")}</h2>}
        <div className="columns-2 gap-3">
          {terms.map((t, i) => <Term key={t.term} planned={t} exams={courses.filter((c) => examTerm(c) === t.term)} number={i + 1} />)}
        </div>

        {done.length > 0 && (
          <section>
            <h2 className="mb-2 mt-3 break-after-avoid text-[12pt] font-semibold">{tr("المواد اللي خلصت", "Completed courses")}</h2>
            <ul className="columns-2 gap-3 text-[8.5pt]">
              {done.map((c) => (
                <li key={c.code} className="flex break-inside-avoid items-baseline gap-2 border-b border-line py-1">
                  <b className="w-16 shrink-0 font-semibold"><bdi>{shortCode(c.code, lang)}</bdi></b>
                  <span className="min-w-0 flex-1">{courseName(c, lang)}</span>
                  <b className="font-semibold text-ok-text">{c.grade ? letter(c.grade.letter) : isExempt(c) ? "CR" : isExtra(c) ? tr("مش محسوبة", "Not counted") : "—"}</b>
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="mt-4 break-inside-avoid space-y-0.5 border-t border-line pt-2.5 text-[8pt] text-muted">
          <p>{tr("دي خطة استرشادية من نسخة تجريبية. راجع المتطلبات والساعات مع الجامعة قبل ما تسجّل.", "This is a guide made with a demo version. Check requirements and hours with the university before you register.")}</p>
          <Credits />
        </footer>
      </td></tr></tbody>
    </table>
  );
}

function Term({ planned: t, exams, number }: { planned: PlannedTerm; exams: Course[]; number: number }) {
  const { lang, tr, count } = useLang();
  return (
    <section className="mb-3 break-inside-avoid overflow-hidden rounded-xl border border-line">
      <h3 className={clsx("flex items-center gap-2 px-3 py-1.5 text-[10pt] font-semibold", t.registered ? "bg-brand text-white" : "bg-brand-soft")}>
        <span className={clsx("grid size-5 place-items-center rounded-full text-[8pt]", t.registered ? "bg-white/25" : "bg-brand text-white")}>{number}</span>
        <span className="flex-1">{termLabel(t.term, lang)}{t.registered && <span className="ms-1.5 text-[8pt] font-normal">{tr("(مسجّل)", "(registered)")}</span>}</span>
        <span className="text-[8.5pt]">{count(t.hours, "hour")}</span>
      </h3>
      <table className="w-full text-[8.5pt]">
        <tbody>
          {[...t.courses.map((c) => c.course), ...exams].map((c) => (
            <tr key={c.code} className="border-t border-line align-baseline first:border-0">
              <td className="w-20 py-1 ps-3 font-semibold"><bdi>{shortCode(c.code, lang)}</bdi></td>
              <td className="py-1">{courseName(c, lang)}{exams.includes(c) && <span className="text-warn-text"> ({tr("فاينل مؤجّل", "deferred final")})</span>}</td>
              <td className="w-8 py-1 pe-3 text-end tabular-nums text-muted">{c.hours}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
