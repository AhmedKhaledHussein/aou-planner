import { clsx } from "clsx";
import { outcomeOf } from "@/core/planner";
import { termLabel } from "@/core/terms";
import type { Mode, PlannerState } from "@/core/types";
import { useLang } from "./prefs";

/** When a plan style graduates this student and how heavy it is, so the styles can be compared before choosing. */
export function ModeOutcome({ state, mode, className }: { state: PlannerState; mode: Mode; className?: string }) {
  const { lang, tr, count } = useLang();
  const result = outcomeOf(state, mode, new Date());
  if (!result) return null;
  return (
    <span className={clsx("mt-2 block text-xs leading-relaxed text-ink", className)}>
      <b className="block text-sm font-semibold">{tr(`لحد ${count(result.hours, "hour")} في الترم`, `Up to ${count(result.hours, "hour")} a term`)}</b>
      {tr(`التخرّج: ${termLabel(result.finish, lang)}`, `Graduation: ${termLabel(result.finish, lang)}`)} · {count(result.terms, "term")}
    </span>
  );
}
