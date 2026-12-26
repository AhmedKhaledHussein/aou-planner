"use client";

import { clsx } from "clsx";
import Link from "next/link";
import { courseName, shortCode } from "@/core/catalog";
import { classify, gpa, hoursBy, neededFor } from "@/core/grades";
import { isExtra } from "@/core/english";
import { unlocks } from "@/core/planner";
import { currentTerm, deferFinal, planOf, register, setGrade } from "@/core/store";
import { nextExamTerm, termLabel } from "@/core/terms";
import { DegreeCard } from "@/ui/DegreeCard";
import { DeferredFinals, DeferredHours } from "@/ui/DeferredFinals";
import { NextTerm } from "@/ui/NextTerm";
import { DifficultyBadge, StatCard } from "@/ui/bits";
import { CountUp } from "@/ui/motion";
import { notify } from "@/ui/notify";
import { GradeInput } from "@/ui/controls";
import { useOpenCourse } from "@/ui/CourseDialog";
import { CLASS } from "@/ui/labels";
import { useLang } from "@/ui/prefs";
import { usePlannerState } from "@/ui/Shell";
import { CalendarIcon, CapIcon, ClockIcon, CoursesIcon, DoneIcon, GpaIcon, SparkIcon } from "@/ui/icons";

export default function Home() {
  const state = usePlannerState();
  const { lang, tr, count, list, letter } = useLang();
  const open = useOpenCourse();
  const { courses, settings } = state;
  const plan = planOf(state);
  const hours = hoursBy(courses);
  const grades = gpa(courses);
  const target = neededFor(courses, settings.targetGpa);

  const now = plan.terms.find((t) => t.registered);
  const next = plan.terms.find((t) => !t.registered && t.courses.length);
  const over = now && now.term < currentTerm();
  // A deferred final can end the road in a term with no courses of its own.
  const ahead = [...new Set([...plan.terms.filter((t) => t.courses.length).map((t) => t.term), ...(plan.finish === null ? [] : [plan.finish])])];
  const termsLeft = ahead.length;

  const registerNext = () => {
    if (!next) return;
    const undo = register(next.courses.map((c) => c.course.code), next.term);
    notify("success", tr(`سجّلنا مواد ${termLabel(next.term, lang)}`, `Registered for ${termLabel(next.term, lang)}`), {
      text: list(next.courses.map((c) => shortCode(c.course.code, lang))),
      undo,
    });
  };

  const defer = (code: string) => {
    const exam = nextExamTerm(settings.registeredTerm ?? currentTerm(), currentTerm());
    const undo = deferFinal(code);
    notify("success", tr(`أجّلنا فاينل ${shortCode(code, lang)}`, `${shortCode(code, lang)} final deferred`), { text: tr(`هتمتحنه في ${termLabel(exam, lang)}.`, `You sit it in ${termLabel(exam, lang)}.`), undo });
  };

  const headline = !hours.remaining
    ? tr("خلصت كل موادك. ألف مبروك التخرّج!", "You finished every course. Congratulations!")
    : over
      ? tr(`${termLabel(now.term, lang)} خلص. اكتب درجاتك`, `${termLabel(now.term, lang)} is over. Enter your grades`)
      : now && now.term > currentTerm()
        ? tr(`سجّلت مواد ${termLabel(now.term, lang)}`, `You are registered for ${termLabel(now.term, lang)}`)
        : now
          ? tr(`إنت دلوقتي في ${termLabel(now.term, lang)}`, `You are in ${termLabel(now.term, lang)}`)
          : next
            ? tr(`سجّل ${count(next.courses.length, "course")} في ${termLabel(next.term, lang)}`, `Register for ${count(next.courses.length, "course")} in ${termLabel(next.term, lang)}`)
            : plan.finish !== null
              ? tr("فاضل لك فاينل مؤجّل بس", "Only a deferred final is left")
            : tr("خطتك محتاجة مراجعة", "Your plan needs a look");
  // The advice covers next term, unless the plan is broken and there is none to give.
  const shown = now ?? (plan.finish === null ? next : undefined);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold ltr:tracking-tight">{tr("دراستك في نظرة", "Academic overview")}</h1>
        <p className="mt-1 text-sm text-muted">{tr(`خلصت ${hours.done} من ${hours.total} ساعة معتمدة`, `${hours.done} of ${hours.total} credit hours completed`)}</p>
      </div>

      <section className="rise relative isolate overflow-hidden rounded-3xl border border-brand/20 bg-linear-to-br from-brand/12 via-surface to-ok/12 p-5 shadow-(--shadow-panel) sm:p-6">
        <span aria-hidden className="drift absolute -start-16 -top-24 -z-10 size-64 rounded-full bg-brand/15 blur-3xl" />
        <span aria-hidden className="drift absolute -bottom-28 end-10 -z-10 size-56 rounded-full bg-ok/15 blur-3xl [animation-direction:alternate-reverse]" />
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-brand"><SparkIcon className="twinkle size-5" aria-hidden />{tr("خطوتك الجاية", "Next best move")}</p>
            <h2 className="mt-2 text-xl font-semibold sm:text-2xl">{headline}</h2>
            {!!hours.remaining && (
              <p className="mt-1 text-sm text-muted">
                {plan.finish !== null
                  ? tr(`على الخطة دي هتتخرّج في ${termLabel(plan.finish, lang)}، بعد ${count(termsLeft, "term")}.`, `On this plan you graduate in ${termLabel(plan.finish, lang)}, after ${count(termsLeft, "term")}.`)
                  : tr("فيه مواد ماقدرناش نرتّبها. افتح الخطة وشوف السبب.", "Some courses cannot be scheduled. Open the plan to see why.")}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {!now && next && <button type="button" className="btn btn-main" onClick={registerNext}>{tr("سجّلت مواد خطتي", "I registered for my plan")}</button>}
            <Link href="/plan" className="btn btn-quiet">{tr("افتح خطتي", "Open my plan")}</Link>
          </div>
        </div>
        {ahead.length > 0 && plan.finish !== null && (
          <Road terms={ahead} finish={plan.finish} />
        )}
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard title={tr("المعدل التراكمي", "Current CGPA")} icon={GpaIcon} tone="brand"
          value={grades.cgpa === null ? "—" : <CountUp value={grades.cgpa} digits={2} />}
          hint={grades.cgpa === null ? tr("لسه مفيش درجات", "No grades yet") : tr(...CLASS[classify(grades.cgpa)])} />
        <StatCard title={tr("التخرّج المتوقع", "Estimated graduation")} icon={CalendarIcon} index={1} tone="brand" value={plan.finish === null ? "—" : <span className="block text-base leading-snug sm:text-lg">{termLabel(plan.finish, lang)}</span>} hint={plan.finish === null ? undefined : count(termsLeft, "term")} />
        <StatCard title={tr("ساعات خلصت", "Completed hours")} className="max-sm:hidden" icon={DoneIcon} index={2} tone="ok" value={<CountUp value={hours.done} />} hint={count(courses.filter((c) => c.status === "done" && !isExtra(c)).length, "course")} />
        <StatCard title={tr("ساعات باقية", "Remaining hours")} className="max-sm:hidden" icon={ClockIcon} index={3} tone="warn" value={<CountUp value={hours.remaining} />} hint={count(courses.filter((c) => c.status !== "done").length, "course")} />
      </div>

      {plan.finish !== null && <NextTerm />}

      <DegreeCard courses={courses} />

      {shown && (
        <section>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="flex items-center gap-2 font-semibold"><CoursesIcon className="size-5 text-brand" aria-hidden />{now ? tr(`مواد ${termLabel(shown.term, lang)}`, `${termLabel(shown.term, lang)} courses`) : tr(`المقترح في ${termLabel(shown.term, lang)}`, `Recommended for ${termLabel(shown.term, lang)}`)}</h2>
            <span className="text-sm text-muted">{count(shown.courses.length, "course")} · {count(shown.hours, "hour")}<DeferredHours courses={courses} term={shown.term} /></span>
          </div>
          {now && <p className="mb-3 text-sm text-muted">{tr("لما النتيجة تظهر اكتب الدرجة هنا، والخطة والمعدل هيتحدّثوا لوحدهم. ولو أجّلت فاينل، هننقله للترم اللي بعده.", "When results are out, enter each grade here and the plan and GPA update. A deferred final moves to the next term.")} <Link href="/courses#forecast" className="font-medium text-brand underline underline-offset-4">{tr("توقّع معدلك بعد الترم ده", "Forecast your GPA after this term")}</Link></p>}
          <ul className="grid gap-3 sm:grid-cols-2">
            {shown.courses.map(({ course: c }, i) => {
              const opens = unlocks(c.code, courses).filter((u) => u.status !== "done");
              return (
                <li key={c.code} style={{ "--i": i + 5 } as React.CSSProperties} className="panel lift rise flex min-w-0 items-center justify-between gap-3 p-4">
                  <button type="button" onClick={() => open(c.code)} className="min-w-0 flex-1 text-start">
                    <span className="flex items-center gap-2"><b className="truncate text-sm font-semibold">{shortCode(c.code, lang)}</b><DifficultyBadge difficulty={c.difficulty} /></span>
                    <span className="mt-1 block text-sm leading-snug">{courseName(c, lang)}</span>
                    <span className="block text-xs text-muted">{count(c.hours, "hour")}{opens.length > 0 && ` · ${tr("تفتح", "unlocks")} ${list(opens.map((u) => shortCode(u.code, lang)))}`}</span>
                  </button>
                  {now && (
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <GradeInput label={`${tr("درجة", "Grade for")} ${courseName(c, lang)}`} onCommit={(g) => setGrade(c.code, g)} />
                      {now.term <= currentTerm() && <button type="button" onClick={() => defer(c.code)} aria-label={tr(`أجّلت فاينل ${courseName(c, lang)}`, `I deferred the ${courseName(c, lang)} final`)} className="min-h-9 px-1 text-xs font-medium text-warn-text underline underline-offset-4">{tr("أجّلت الفاينل", "Final deferred")}</button>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <DeferredFinals courses={courses} />

      {(grades.missing > 0 || (grades.cgpa !== null && target.kind === "needed")) && (
        <section className="panel flex flex-wrap items-center justify-between gap-4 p-5">
          <p className="text-sm text-muted">
            {grades.missing > 0
              ? tr(`${count(grades.missing, "course")} خلصت من غير درجة، فمش محسوبة في معدلك.`, `${count(grades.missing, "course")} completed without a grade, so not in your GPA.`)
              : target.kind === "needed" && tr(`عشان تتخرّج بمعدل ${settings.targetGpa.toFixed(2)} محتاج متوسط ${target.average.toFixed(2)} (${letter(target.letter)}) في المواد الباقية.`, `To graduate with ${settings.targetGpa.toFixed(2)} you need to average ${target.average.toFixed(2)} (${letter(target.letter)}) from here.`)}
          </p>
          <Link href="/courses" className="btn btn-quiet">{grades.missing ? tr("كمّل الدرجات", "Add grades") : tr("الدرجات والتوقعات", "Grades and projections")}</Link>
        </section>
      )}
    </div>
  );
}

/** A long plan has more terms than fit side by side, so the ones in the middle become a single "+N". */
const FITS = { phone: 6, wide: 8 };

function Road({ terms, finish }: { terms: number[]; finish: number }) {
  const { lang, tr, count } = useLang();
  const last = terms.length - 1;
  const skips = (room: number) => (terms.length > room ? terms.length - room + 1 : 0);
  const phone = skips(FITS.phone);
  const wide = skips(FITS.wide);
  const stop = "rise relative min-w-0 flex-1 flex-col items-center gap-1.5 text-center";
  const line = <span aria-hidden className="absolute end-1/2 top-[13px] h-0.5 w-full bg-brand/25" />;
  const gap = (n: number, look: string) => n > 0 && (
    <li key={look} className={clsx(stop, look)} style={{ "--i": 8 } as React.CSSProperties}>
      {line}
      <span className="relative grid h-7 min-w-7 place-items-center rounded-full border-2 border-dashed border-brand/30 bg-surface px-1 text-xs font-semibold text-muted">
        <bdi aria-hidden>+{n}</bdi>
        <span className="sr-only">{tr(`وكمان ${count(n, "term")}`, `and ${count(n, "term")} more`)}</span>
      </span>
    </li>
  );
  return (
    <ol aria-label={tr("الطريق للتخرّج", "The road to graduation")} className="mt-6 flex">
      {terms.flatMap((t, i) => {
        const inPhoneGap = phone > 0 && i < last && i >= FITS.phone - 2;
        const inWideGap = wide > 0 && i < last && i >= FITS.wide - 2;
        return [
          i === last && gap(phone, "flex sm:hidden"),
          i === last && gap(wide, "hidden sm:flex"),
          !(inPhoneGap && inWideGap) && (
            <li key={t} className={clsx(stop, inPhoneGap ? "hidden sm:flex" : "flex")} style={{ "--i": Math.min(i, 9) + 3 } as React.CSSProperties}>
              {i > 0 && line}
              <span className={clsx("relative grid size-7 place-items-center rounded-full border-2 text-xs font-semibold", t === finish ? "border-ok bg-ok-soft text-ok-text" : i === 0 ? "border-brand bg-brand text-brand-ink ring-4 ring-brand/15" : "border-brand/30 bg-surface text-brand")}>
                {t === finish ? <CapIcon className="size-4" aria-hidden /> : i + 1}
              </span>
              <span className={clsx("text-[11px] leading-tight text-muted", i > 0 && i < last && "max-sm:sr-only")}>{termLabel(t, lang)}</span>
            </li>
          ),
        ];
      })}
    </ol>
  );
}
