import { clsx } from "clsx";
import { belowMinimum, LIMIT } from "@/core/limits";
import { outcomeOf } from "@/core/planner";
import { termLabel } from "@/core/terms";
import type { PlannerState } from "@/core/types";
import { useLang } from "./prefs";

/** The university's own limit on hours, next to where the student chooses theirs. */
export function HourLimit({ state, className }: { state: PlannerState; className?: string }) {
  const { lang, tr } = useLang();
  const { regular, summer, lowGpa, graduating } = LIMIT;
  const withSummer = state.settings.includeSummer;
  const finish = (includeSummer: boolean) => outcomeOf({ ...state, settings: { ...state.settings, includeSummer } }, state.settings.mode, new Date())?.finish;
  const [without, using] = withSummer ? [] : [finish(false), finish(true)];
  return (
    <div className={clsx("space-y-1.5 text-xs leading-relaxed text-muted", className)}>
      {belowMinimum(state.courses) && (
        <p className="font-medium text-warn-text">{tr(`معدلك أقل من 2.00، فأقصى حد ليك في الترم العادي الجاي ${lowGpa} ساعة.`, `Your GPA is below 2.00, so your next regular term is limited to ${lowGpa} hours.`)}</p>
      )}
      {without !== undefined && using !== undefined && using < without && (
        <p className="font-medium text-ok-text">{tr(`لو درست في الصيفي، مواد أو مستوى إنجليزي، تتخرّج في ${termLabel(using, lang)} بدل ${termLabel(without, lang)}.`, `With summer terms, for courses or an English level, you graduate in ${termLabel(using, lang)} instead of ${termLabel(without, lang)}.`)}</p>
      )}
      <p>
        {withSummer
          ? tr(`حد الجامعة ${regular} ساعة في الترم العادي و${summer} في الصيفي. في ترم التخرّج ممكن توصل لـ ${graduating.regular}، أو ${graduating.summer} في الصيفي، بموافقة الجامعة.`, `The university's limit is ${regular} hours in a regular term and ${summer} in summer. In your graduating term it can be ${graduating.regular}, or ${graduating.summer} in summer, with approval.`)
          : tr(`حد الجامعة ${regular} ساعة في الترم. في ترم التخرّج ممكن توصل لـ ${graduating.regular} بموافقة الجامعة.`, `The university's limit is ${regular} hours a term. In your graduating term it can be ${graduating.regular}, with approval.`)}
      </p>
    </div>
  );
}
