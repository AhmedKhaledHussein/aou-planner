import { courseName } from "@/core/catalog";
import { failsOf } from "@/core/grades";
import type { Course } from "@/core/types";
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

/** The same as a few words, where they add something to the status. */
export function FailedBefore({ course, className }: { course: Course; className?: string }) {
  const { tr, count } = useLang();
  const n = failsOf(course);
  if (!n || (n === 1 && course.status === "failed")) return null;
  const times = count(n, "time");
  return <span className={className}>{course.status === "done" ? tr(`نجحت بعد ما سقطت ${times}`, `Passed after failing ${times}`) : tr(`سقطت فيها ${times}`, `Failed ${times}`)}</span>;
}
