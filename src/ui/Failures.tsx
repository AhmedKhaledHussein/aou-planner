import { clsx } from "clsx";
import { courseName } from "@/core/catalog";
import { failsOf } from "@/core/grades";
import type { Course, Status } from "@/core/types";
import { Stepper } from "./controls";
import { useLang } from "./prefs";

export const MAX_FAILS = 9;

/** How many times a course was failed, whether or not it has been passed since. A question until there is something to count. */
export function Failures({ course, onChange }: { course: Course; onChange: (n: number) => void }) {
  const { lang, tr } = useLang();
  const n = failsOf(course);
  if (!n) {
    return (
      <button type="button" onClick={() => onChange(1)} aria-label={`${tr("سقطت قبل كده في", "I failed this before:")} ${courseName(course, lang)}`}
        className="min-h-11 text-sm font-medium text-muted underline underline-offset-4 hover:text-ink">
        {tr("سقطت فيها قبل كده؟", "Failed it before?")}
      </button>
    );
  }
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm font-medium text-bad">{course.status === "done" ? tr("سقطت كام مرة قبل ما تنجح؟", "Times failed before passing") : tr("سقطت فيها كام مرة؟", "Times failed so far")}</span>
      <Stepper label={`${tr("عدد مرات السقوط في", "Times failed:")} ${courseName(course, lang)}`} value={n} min={course.status === "failed" ? 1 : 0} max={MAX_FAILS} onChange={onChange} />
    </div>
  );
}

/** What became of a failed course since: nothing yet, a retake this term, or a retake whose final was deferred. */
export function RetakeStatus({ course, onChange }: { course: Course; onChange: (status: Status) => void }) {
  const { tr } = useLang();
  const options: [Status, string][] = [
    ["failed", tr("لسه ماسجّلتهاش تاني", "Not retaken yet")],
    ["registered", tr("مسجّلها الترم ده", "Retaking it this term")],
    ["deferred", tr("سجّلتها وأجّلت الفاينل", "Retook it, final deferred")],
  ];
  return (
    <fieldset>
      <legend className="float-start mb-2 w-full text-sm font-medium">{tr("وضعها إيه دلوقتي؟", "Where does it stand now?")}</legend>
      <div className="clear-both grid gap-2 sm:grid-cols-3">
        {options.map(([status, text]) => (
          <label key={status} className={clsx("flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand", course.status === status ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface hover:bg-sunken")}>
            <input type="radio" name={`retake-${course.code}`} className="size-4 shrink-0 accent-brand" checked={course.status === status} onChange={() => onChange(status)} />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** The number of failures in a few words, where they add something to the status. */
export function FailedBefore({ course, className }: { course: Course; className?: string }) {
  const { tr, count } = useLang();
  const n = failsOf(course);
  if (!n || (n === 1 && course.status === "failed")) return null;
  const times = count(n, "time");
  return <span className={className}>{course.status === "done" ? tr(`نجحت بعد ما سقطت ${times}`, `Passed after failing ${times}`) : tr(`سقطت فيها ${times}`, `Failed ${times}`)}</span>;
}
