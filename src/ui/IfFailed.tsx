"use client";

import { clsx } from "clsx";
import { useDeferredValue, useMemo } from "react";
import { shortCode } from "@/core/catalog";
import type { Setback } from "@/core/fastest";
import { OPENS_AT } from "@/core/planner";
import { failureOf } from "@/core/store";
import { termLabel } from "@/core/terms";
import type { Course, PlannerState } from "@/core/types";
import { TONES } from "./bits";
import { RetakeIcon } from "./icons";
import { useLang } from "./prefs";

export function IfFailed({ state, course }: { state: PlannerState; course: Course }) {
  // The dialog opens first, then the search runs.
  const ready = useDeferredValue(true, false);
  return ready ? <Impact state={state} course={course} /> : <div className="h-36 animate-pulse rounded-2xl bg-sunken" aria-hidden />;
}

function Impact({ state, course }: { state: PlannerState; course: Course }) {
  const { lang, tr } = useLang();
  const impact = useMemo(() => failureOf(state, course.code), [state, course.code]);
  if (!impact) return null;
  const { term, passed, near, low, proven } = impact;
  // With nothing blocked behind it, the mark makes no difference.
  const split = low.blocked.length > 0;

  return (
    <section aria-labelledby="if-failed" className="rounded-2xl border border-line p-3.5">
      <h3 id="if-failed" className="text-sm font-semibold">{tr("لو سقطت في المادة دي؟", "What if you fail this course?")}</h3>
      <div className="mt-3 divide-y divide-line">
        {split && <Outcome title={tr(`لو جبت من ${OPENS_AT} لـ 49`, `With a mark from ${OPENS_AT} to 49`)} setback={near} passed={passed} />}
        <Outcome title={split ? tr(`لو جبت أقل من ${OPENS_AT}`, `With a mark below ${OPENS_AT}`) : undefined} setback={low} passed={passed} />
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        {tr(`على أساس إنك بتمتحنها في ${termLabel(term, lang)} وتنجح في باقي موادك، وإنها بتنزل كل ترم.`, `Assumes you sit it in ${termLabel(term, lang)}, pass everything else, and that it runs every term.`)}
        {!proven && ` ${tr("الأرقام تقريبية لأن موادك كتير.", "The dates are estimates because you have many courses.")}`}
      </p>
    </section>
  );
}

function Outcome({ title, setback: { finish, delay, blocked }, passed }: { title?: string; setback: Setback; passed: number }) {
  const { lang, tr, count } = useLang();
  const from = termLabel(passed, lang);
  return (
    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <span className={clsx("grid size-10 shrink-0 place-items-center rounded-xl", TONES[delay ? "bad" : "ok"])}><RetakeIcon className="size-5" aria-hidden /></span>
      <div className="min-w-0 flex-1">
        {title && <p className="text-xs font-medium text-muted">{title}</p>}
        <p className={clsx("font-semibold leading-snug", delay ? "text-bad" : "text-ok-text")}>
          {delay ? tr(`تخرّجك هيتأخر ${count(delay, "term")}`, `Graduation slips by ${count(delay, "term")}`) : tr("تخرّجك مش هيتأخر", "Graduation is not delayed")}
        </p>
        <p className="mt-0.5 text-sm text-muted">
          {delay
            ? tr(`أقرب تخرّج هيبقى ${termLabel(finish, lang)} بدل ${from}.`, `Your earliest graduation becomes ${termLabel(finish, lang)} instead of ${from}.`)
            : tr(`لسه ينفع تتخرّج في ${from}، بس لازم ترتّب خطتك من جديد وتعيدها في وقتها.`, `You can still graduate in ${from}, but only by rearranging your plan and retaking it in time.`)}
        </p>
        <p className="mt-1.5 text-sm">
          {blocked.length
            ? tr(`${count(blocked.length, "course")} هتقف لحد ما تنجح فيها:`, `${count(blocked.length, "course")} blocked until you pass it:`)
            : title
              ? tr("تقدر تسجّل المواد اللي بعدها وتعيدها معاهم.", "You can take the courses after it while you retake it.")
              : tr("مفيش مواد هتقف وراها.", "No courses are blocked by it.")}
        </p>
        {blocked.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {blocked.map((c) => <li key={c.code} className={clsx("rounded-lg px-2 py-1 text-xs font-medium", TONES.plain)}>{shortCode(c.code, lang)}</li>)}
          </ul>
        )}
      </div>
    </div>
  );
}
