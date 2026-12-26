import { clsx } from "clsx";
import { courseName, shortCode } from "@/core/catalog";
import { isExtra } from "@/core/english";
import { classify, forecast, formatGrade, gpa, parseGrade } from "@/core/grades";
import { termsWithExams } from "@/core/planner";
import { planOf } from "@/core/store";
import { termLabel } from "@/core/terms";
import type { Course, Grade, Letter, PlannerState } from "@/core/types";
import { TONES } from "./bits";
import { GradeInput } from "./controls";
import { CapIcon, GpaIcon, SparkIcon } from "./icons";
import { CLASS } from "./labels";
import { CountUp } from "./motion";
import { useLang } from "./prefs";

const KEY = "aou-planner-forecast";

/** `rest` is the average hoped for in every course without a guess of its own. Null = the same as so far. */
export interface Guesses { expected: Record<string, Grade>; rest: Grade | null }
export const NO_GUESSES: Guesses = { expected: {}, rest: null };

/** The GPA only needs the letters the marks are worth. */
export const lettersOf = (expected: Guesses["expected"]): Record<string, Letter> => Object.fromEntries(Object.entries(expected).map(([code, g]) => [code, g.letter]));

/** Kept the way they were typed: "85" or "B+". */
export function savedGuesses(): Guesses {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return {
      expected: Object.fromEntries(Object.entries(saved?.expected ?? {}).flatMap(([code, text]) => {
        const grade = parseGrade(String(text));
        return grade ? [[code, grade]] : [];
      })),
      rest: parseGrade(String(saved?.rest ?? "")),
    };
  } catch {
    return NO_GUESSES;
  }
}

export function saveGuesses(guesses: Guesses) {
  try {
    const expected = Object.fromEntries(Object.entries(guesses.expected).map(([code, g]) => [code, formatGrade(g)]));
    if (guesses.rest || Object.keys(expected).length) localStorage.setItem(KEY, JSON.stringify({ expected, rest: guesses.rest && formatGrade(guesses.rest) }));
    else localStorage.removeItem(KEY);
  } catch {
    // The guesses just last until the page is left.
  }
}

/** The grade a student expects in one course, as a mark or a letter. */
export function GuessInput({ course, value, onChange, className }: { course: Course; value?: Grade; onChange: (g: Grade | undefined) => void; className?: string }) {
  const { lang, tr } = useLang();
  return <GradeInput guess grade={value} label={`${tr("الدرجة المتوقعة في", "Expected grade for")} ${courseName(course, lang)}`} onCommit={onChange} className={className} />;
}

/** What the GPA would be after the term under way, and at graduation. */
export function Forecast({ state, guesses, onGuess, onRest, onClear }: {
  state: PlannerState; guesses: Guesses; onGuess: (code: string, g: Grade | undefined) => void; onRest: (g: Grade | null) => void; onClear: () => void;
}) {
  const { lang, tr, count } = useLang();
  const { courses } = state;
  if (!courses.some((c) => c.status !== "done" && !isExtra(c))) return null;

  const plan = planOf(state);
  const terms = termsWithExams(plan, courses);
  const term = terms.find((t) => t.registered) ?? terms[0];
  const now = term ? [...term.courses.map((c) => c.course), ...term.exams].filter((c) => !isExtra(c)) : [];
  const current = gpa(courses).cgpa;
  const result = forecast(courses, now.map((c) => c.code), lettersOf(guesses.expected), guesses.rest?.letter ?? null);
  const open = now.filter((c) => !guesses.expected[c.code]).length;
  const change = result.after !== null && current !== null ? Math.round((result.after - current) * 100) / 100 : null;

  return (
    <section id="forecast" aria-labelledby="forecast-title" className="panel rise scroll-mt-24 p-4 sm:p-6">
      <div className="flex items-start gap-3">
        <span className={clsx("grid size-11 shrink-0 place-items-center rounded-2xl", TONES.brand)}><SparkIcon className="size-6" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h2 id="forecast-title" className="text-lg font-semibold leading-snug">{tr("توقّع معدلك", "GPA forecast")}</h2>
          <p className="mt-0.5 text-sm text-muted">{tr("توقّع بس، مش بيغيّر درجاتك الحقيقية.", "Only a forecast. Your real grades do not change.")}</p>
        </div>
        {(guesses.rest || Object.keys(guesses.expected).length > 0) && <button type="button" className="min-h-11 shrink-0 px-1 text-sm font-medium text-muted underline underline-offset-4" onClick={onClear}>{tr("امسح", "Clear")}</button>}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col rounded-2xl border border-line p-4">
          <h3 className="flex items-center gap-2 font-semibold"><GpaIcon className="size-5 shrink-0 text-brand" aria-hidden />{term ? tr(`بعد ${termLabel(term.term, lang)}`, `After ${termLabel(term.term, lang)}`) : tr("بعد الترم الجاي", "After the next term")}</h3>
          <p className="mt-1 text-sm text-muted">
            {!now.length ? tr("مفيش مواد بتدخل في المعدل في الترم ده.", "No course in this term counts in your GPA.")
              : term?.registered ? tr("اكتب الدرجة اللي متوقعها من 100 في كل مادة، أو التقدير زي B+‎.", "Enter the mark out of 100 you expect in each course, or a letter such as B+.")
                : tr("مش مسجّل مواد دلوقتي، فدي مواد الترم الجاي في خطتك.", "You are not registered now, so these are the next courses in your plan.")}
          </p>
          <ul className="mt-3 divide-y divide-line">
            {now.map((c) => (
              <li key={c.code} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <span className="block text-sm font-medium leading-snug">{courseName(c, lang)}</span>
                  <span className="block text-xs text-muted"><bdi>{shortCode(c.code, lang)}</bdi> · {count(c.hours, "hour")}{c.status === "deferred" && <span className="text-warn-text"> · {tr("فاينل مؤجّل", "final deferred")}</span>}</span>
                </span>
                <GuessInput course={c} value={guesses.expected[c.code]} onChange={(g) => onGuess(c.code, g)} className="w-28 max-[22rem]:w-22" />
              </li>
            ))}
          </ul>
          <Result value={result.after} empty={tr("اكتب درجة مادة واحدة على الأقل.", "Enter a grade for at least one course.")}>
            {change !== null && <p><b className={clsx("font-semibold", change > 0 ? "text-ok-text" : change < 0 ? "text-bad" : "text-ink")}>{change === 0 ? tr("زي معدلك دلوقتي", "Same as now") : change > 0 ? tr(`أعلى من دلوقتي بـ ${change.toFixed(2)}`, `Up ${change.toFixed(2)} from now`) : tr(`أقل من دلوقتي بـ ${(-change).toFixed(2)}`, `Down ${(-change).toFixed(2)} from now`)}</b></p>}
            {result.term !== null && <p>{tr("معدل الترم لوحده", "This term alone")}: <b className="font-semibold tabular-nums text-ink">{result.term.toFixed(2)}</b></p>}
            {open > 0 && <p className="text-warn-text">{tr(`لسه ${count(open, "course")} من غير توقّع.`, `${count(open, "course")} still without a guess.`)}</p>}
          </Result>
        </div>

        <div className="flex min-w-0 flex-col rounded-2xl border border-line p-4">
          <h3 className="flex items-center gap-2 font-semibold"><CapIcon className="size-5 shrink-0 text-brand" aria-hidden />{tr("معدل التخرّج", "At graduation")}</h3>
          <p className="mt-1 text-sm text-muted">{plan.finish === null ? tr("لما تخلص كل موادك.", "Once every course is finished.") : tr(`لما تخلص كل موادك في ${termLabel(plan.finish, lang)}.`, `Once every course is finished, in ${termLabel(plan.finish, lang)}.`)}</p>
          <div className="mt-3">
            <span className="mb-1.5 block text-sm font-medium">{tr("متوقع تجيب كام في باقي المواد؟", "What do you expect in the rest?")}</span>
            <GradeInput guess passing grade={guesses.rest ?? undefined} label={tr("الدرجة المتوقعة في باقي المواد", "Expected grade in the rest")} placeholder={tr("نفس مستواي لحد دلوقتي", "The same as so far")} onCommit={(g) => onRest(g ?? null)} className="w-full" />
            <span className="mt-1.5 block text-xs leading-relaxed text-muted">{tr("درجة من 100 أو تقدير. سيبها فاضية لو هتكمّل بنفس مستواك. وأي مادة كتبت لها توقّع بتتحسب بتوقّعها.", "A mark out of 100 or a letter. Leave it blank to go on as you have so far. A course with its own guess is counted with that guess.")}</span>
          </div>
          <Result value={result.final} empty={tr("اكتب متوسط لباقي المواد عشان نحسبه.", "Enter an average for the rest to work it out.")}>
            {result.best !== null && <p>{tr("أعلى معدل تقدر توصله", "The highest you can reach")}: <b className="font-semibold tabular-nums text-ink">{result.best.toFixed(2)}</b></p>}
          </Result>
        </div>
      </div>
    </section>
  );
}

function Result({ value, empty, children }: { value: number | null; empty: string; children: React.ReactNode }) {
  const { tr } = useLang();
  return (
    <div aria-live="polite" className="mt-auto pt-3">
      <div className="rounded-xl bg-sunken p-3.5">
        {value === null ? <p className="text-sm text-muted">{empty}</p> : (
          <>
            <p className="flex flex-wrap items-baseline gap-x-3">
              <span className="text-4xl font-semibold tabular-nums"><CountUp value={value} digits={2} /></span>
              <span className="text-sm text-muted">{tr(...CLASS[classify(value)])}</span>
            </p>
            <div className="mt-1.5 space-y-0.5 text-sm text-muted">{children}</div>
          </>
        )}
      </div>
    </div>
  );
}
