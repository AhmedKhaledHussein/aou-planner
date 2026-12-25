"use client";

import { clsx } from "clsx";
import { useDeferredValue, type CSSProperties } from "react";
import { courseName, shortCode } from "@/core/catalog";
import type { Recommendation, Suggestion } from "@/core/fastest";
import { adviceOf, followAdvice, planOf } from "@/core/store";
import { termLabel } from "@/core/terms";
import type { PlannerState } from "@/core/types";
import { DifficultyBadge, TONES } from "./bits";
import { useOpenCourse } from "./CourseDialog";
import { CapIcon, CheckIcon, ChevronIcon, RocketIcon } from "./icons";
import { notify } from "./notify";
import { DeferredHours } from "./DeferredFinals";
import { useLang } from "./prefs";
import { usePlannerState } from "./Shell";

/** The search can take a moment on a slow phone, so the rest of the page is shown first. */
export function NextTerm() {
  const state = useDeferredValue<PlannerState | null>(usePlannerState(), null);
  if (!state) return <div className="panel h-72 animate-pulse" aria-hidden />;
  const advice = adviceOf(state);
  return advice && <Advice state={state} advice={advice} />;
}

function Advice({ state, advice }: { state: PlannerState; advice: Recommendation }) {
  const { lang, tr, count, list } = useLang();
  const plan = planOf(state);
  const planned = plan.terms.find((t) => !t.registered && t.courses.length);
  const codes = new Set(advice.courses.map((c) => c.course.code));
  const same = planned?.term === advice.term && planned.courses.length === codes.size && planned.courses.every((c) => codes.has(c.course.code));
  const sooner = plan.finish !== null && plan.finish > advice.finish;
  const following = same && !sooner;
  const term = termLabel(advice.term, lang);
  const finish = termLabel(advice.finish, lang);
  const terms = count(advice.schedule.length, "term");
  const names = (courses: { code: string }[]) => list(courses.map((c) => shortCode(c.code, lang)));

  const apply = () => {
    const undo = followAdvice(advice);
    notify("success", tr("الترشيح بقى خطتك", "Your plan follows the advice"), { text: tr(`هتتخرّج في ${finish}.`, `You graduate in ${finish}.`), undo });
  };

  return (
    <section className="panel rise p-4 sm:p-6" aria-labelledby="next-term">
      <div className="flex items-start gap-3">
        <span className={clsx("grid size-11 shrink-0 place-items-center rounded-2xl", TONES.brand)}><RocketIcon className="size-6" aria-hidden /></span>
        <div className="min-w-0">
          <h2 id="next-term" className="text-lg font-semibold leading-snug">{tr(`أفضل مواد تسجّلها في ${term}`, `Best courses to take in ${term}`)}</h2>
          <p className="mt-0.5 text-sm text-muted">{count(advice.courses.length, "course")} · {tr(`${advice.hours} من ${advice.capacity} ساعة`, `${advice.hours} of ${advice.capacity} hours`)}<DeferredHours courses={state.courses} term={advice.term} /></p>
        </div>
      </div>

      <p className="mt-4 flex items-start gap-2.5 rounded-xl bg-ok-soft px-3.5 py-3 text-sm text-ok-text">
        <CapIcon className="mt-0.5 size-5 shrink-0" aria-hidden />
        <span>
          <b className="font-semibold">{advice.proven ? tr(`أقرب تخرّج ليك: ${finish}`, `Your earliest graduation: ${finish}`) : tr(`تخرّج متوقع: ${finish}`, `Expected graduation: ${finish}`)}</b>
          {sooner && <span className="block">{tr(`خطتك الحالية بتخلّص في ${termLabel(plan.finish!, lang)}.`, `Your current plan finishes in ${termLabel(plan.finish!, lang)}.`)}</span>}
        </span>
      </p>

      <ol className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {advice.courses.map((s, i) => <Pick key={s.course.code} pick={s} advice={advice} index={i} />)}
      </ol>

      {advice.waiting.length > 0 && (
        <p className="mt-4 text-sm text-muted">{tr(`متاحة ليك كمان، بس تستنى: ${names(advice.waiting)}.`, `Also open to you, but they can wait: ${names(advice.waiting)}.`)}</p>
      )}

      <div className="mt-4 border-t border-line pt-4">
        {following ? (
          <p className="flex items-center gap-2 text-sm font-medium text-ok-text"><CheckIcon className="size-4 shrink-0" aria-hidden />{tr("خطتك ماشية على الترشيح ده.", "Your plan already follows this.")}</p>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">
              {same || !planned
                ? tr("الترم الجاي زي خطتك، والفرق في الترمات اللي بعده.", "Next term matches your plan. The later terms differ.")
                : !sooner
                  ? tr(`خطتك الحالية بتوصل لنفس المعاد بمواد تانية: ${names(planned.courses.map((c) => c.course))}.`, `Your plan reaches the same date with other courses: ${names(planned.courses.map((c) => c.course))}.`)
                  : tr(`خطتك دلوقتي في ${termLabel(planned.term, lang)}: ${names(planned.courses.map((c) => c.course))}.`, `Your plan now has ${names(planned.courses.map((c) => c.course))} in ${termLabel(planned.term, lang)}.`)}
            </p>
            <button type="button" className="btn btn-main shrink-0" onClick={apply}>{tr("امشي على الترشيح", "Use this in my plan")}</button>
          </div>
        )}
        <details className="group mt-2">
          <summary className="flex min-h-10 w-fit cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-brand [&::-webkit-details-marker]:hidden">
            {tr("اتحسبت إزاي؟", "How is this worked out?")}
            <ChevronIcon className="size-4 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="space-y-2 pb-1 text-sm leading-relaxed text-muted">
            <p>
              {advice.proven
                ? tr(`الموقع بيدوّر في كل طرق توزيع موادك الباقية على الترمات، بالمتطلبات وحد الساعات بتاعك. أقل عدد نفع هو ${terms} من أول ${term}، وأي عدد أقل طلع مستحيل.`, `The site searches every way to spread your remaining courses over terms, within their prerequisites and your hour limit. The fewest that works is ${terms} from ${term} on, and anything less is impossible.`)
                : tr("موادك كتير على البحث الكامل، فده أحسن توزيع لقيناه، ومش مضمون إنه الأسرع.", "You have too many courses for a full search, so this is the best schedule found. A faster one may exist.")}
            </p>
            <p>{tr("بيفترض إنك هتنجح في المواد المسجّلة والفاينلات المؤجّلة، وإن كل مادة بتنزل كل ترم. اتأكد من جدول الجامعة قبل ما تسجّل.", "It assumes you pass the courses you are registered for and any deferred finals, and that every course runs every term. Check the university timetable before registering.")}</p>
          </div>
        </details>
      </div>
    </section>
  );
}

function Pick({ pick: { course, latest, behind }, advice, index }: { pick: Suggestion; advice: Recommendation; index: number }) {
  const { lang, tr, count } = useLang();
  const open = useOpenCourse();
  const urgent = latest === advice.term;
  const wait = latest === undefined ? null
    : urgent ? tr("لو اتأجلت، تخرّجك هيتأخر", "Putting it off delays graduation")
      : latest === advice.finish ? tr("ينفع تتأجل لآخر ترم", "Can wait until your last term")
        : tr(`آخرها ${termLabel(latest, lang)} من غير تأخير`, `Can wait until ${termLabel(latest, lang)}`);
  return (
    <li className="rise min-w-0" style={{ "--i": index + 2 } as CSSProperties}>
      <button type="button" onClick={() => open(course.code)} className={clsx("flex h-full w-full items-start gap-3 rounded-2xl border p-3 text-start transition-colors hover:border-brand/50", urgent ? "border-brand/40 bg-brand-soft/50" : "border-line")}>
        <span className={clsx("grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold", urgent ? "bg-brand text-brand-ink" : TONES.plain)}>{index + 1}</span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <b className="text-sm font-semibold">{shortCode(course.code, lang)}</b>
            <DifficultyBadge difficulty={course.difficulty} />
            <span className="ms-auto text-xs text-muted">{count(course.hours, "hour")}</span>
          </span>
          <span className="mt-1 block text-sm leading-snug">{courseName(course, lang)}</span>
          <span className="mt-1.5 block text-xs leading-relaxed text-muted">
            {behind > 0 && <span className="block">{tr(`${count(behind, "course")} مستنياها`, `${count(behind, "course")} waiting for it`)}</span>}
            {wait && <span className={clsx("block", urgent && "font-medium text-brand")}>{wait}</span>}
          </span>
        </span>
      </button>
    </li>
  );
}
