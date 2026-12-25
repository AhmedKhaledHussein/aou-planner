"use client";

import { clsx } from "clsx";
import { useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { courseName, MAJORS, shortCode } from "@/core/catalog";
import { checkExempt, ENGLISH, isExempt, isExtra, placeInEnglish, type EnglishLevel } from "@/core/english";
import { classify, failsOf, gpa, hoursBy, withFails } from "@/core/grades";
import { belowMinimum, LIMIT, officialLimit } from "@/core/limits";
import { changeMajor } from "@/core/major";
import { examHours, examTerm, missingPrereqs, OPENS_AT, unlocks } from "@/core/planner";
import { KEY } from "@/core/storage";
import { adviceOf, askToKeep, currentTerm, saveCourse, planOf, setMode, setState, updateSettings, withGrade } from "@/core/store";
import { deferredExamTerms, termLabel } from "@/core/terms";
import type { Course, Grade, Mode, PlannerState, Status } from "@/core/types";
import { GradeInput, Stepper } from "./controls";
import { choices } from "@/core/prereqs";
import { electivesFor, isOpenElective, isOpenSlot, slotOf } from "@/core/electives";
import { DeferredHours } from "./DeferredFinals";
import { ElectiveDialog } from "./ElectivePicker";
import { NoGrade, useLevels } from "./EnglishLevel";
import { Failures } from "./Failures";
import { HourLimit } from "./HourLimit";
import { CapIcon, CheckIcon, CoursesIcon, DevicesIcon, GpaIcon, HourglassIcon, LockIcon, RocketIcon, ScalesIcon, SparkIcon, TargetIcon, type Icon } from "./icons";
import { CLASS, MAJOR, MAJOR_HINT, MAJOR_MARK, MODE, MODE_HINT } from "./labels";
import { Logo } from "./Logo";
import { ModeOutcome } from "./ModeOutcome";
import { CountUp } from "./motion";
import { PreparingArt } from "./PreparingArt";
import { useLang } from "./prefs";
import { RestoreButton } from "./RestoreButton";
import { TransferButton } from "./Transfer";

const STEPS = ["welcome", "faculty", "english", "level", "done", "missed", "now", "taste", "preparing", "ready"] as const;
type Step = (typeof STEPS)[number];
/** The ones that ask something, and so are numbered. */
const ASKING = ["faculty", "english", "level", "done", "missed", "now", "taste"] as const satisfies Step[];

const PLACE = "aou-planner-setup";
const PREPARING_MS = 7000;
const MODES: { id: Mode; icon: Icon }[] = [{ id: "fast", icon: RocketIcon }, { id: "balanced", icon: ScalesIcon }, { id: "gpa", icon: TargetIcon }];

/** `level` is year × 10 + term of the study plan, zero until it is chosen. `filled` is the one already ticked up to. `english` says that question was answered.
 * `own` is for a student whose courses did not follow the study plan: they tick each one, and `filled` is then OWN.
 * `past` is for a student in their first term who has finished courses all the same. */
interface Place { step: Step; level: number; filled: number; english?: boolean; own?: boolean; past?: boolean }
const OWN = -1;

/** Questions that make no sense to someone who has only just joined. */
const PAST: Step[] = ["done", "missed"];
const FIRST_TERM = 11;
const YEARS = ["الأولى", "التانية", "التالتة", "الرابعة"];

function savedPlace(): Place {
  try {
    const p = JSON.parse(localStorage.getItem(PLACE) ?? "null");
    if (p && STEPS.includes(p.step)) return { step: p.step, level: Number(p.level) || 0, filled: Number(p.filled) || 0, english: p.english === true, own: typeof p.own === "boolean" ? p.own : undefined, past: p.past === true };
    // Answers without a place were left behind by a version that forgot it. They are all still there, so carry on from them.
    const known = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (known?.courses?.some((c: Course) => c.status !== "todo")) return { step: "done", level: 0, filled: 0 };
  } catch {
    // Starting over is fine.
  }
  return { step: "welcome", level: 0, filled: 0 };
}

/** The next setup, if there is one, starts from the welcome. */
export function forgetPlace() {
  try {
    localStorage.removeItem(PLACE);
  } catch {
    // Harmless if it stays.
  }
}

const at = (c: Course) => c.year * 10 + c.semester;
const setStatus = (codes: Set<string>, status: Status) => (s: PlannerState): PlannerState => ({
  ...s,
  courses: s.courses.map((c) => {
    if (!codes.has(c.code) || c.status === status) return c;
    const next = { ...c, status };
    delete next.finalTerm;
    // Retaking a failed course does not erase the failure.
    if (!(c.grade?.letter === "F" && (status === "registered" || status === "failed"))) delete next.grade;
    // Neither does passing it since. A final that was deferred is another story, told in its own step.
    return checkExempt(withFails(next, status === "deferred" ? 0 : failsOf(c)));
  }),
});

/** Ticks courses, along with everything they require. */
const finish = (codes: string[]) => (s: PlannerState) => {
  const wanted = new Set(codes);
  const needs = () => s.courses.filter((c) => wanted.has(c.code)).flatMap((c) => c.prereqs)
    .filter((p) => !choices(p).some((c) => wanted.has(c) || s.courses.some((x) => x.code === c && x.status === "done")));
  // Where any of several courses is enough, the others are looked at first: one may be needed anyway.
  for (let left = needs(); left.length; left = needs()) {
    const next = left.find((p) => choices(p).length === 1) ?? left[0];
    wanted.add(choices(next)[0]);
  }
  return setStatus(wanted, "done")(s);
};

/** Fills in the terms before the student's own. Anything they gave a grade or another status is left alone. */
const reach = (level: number) => (s: PlannerState): PlannerState => ({
  ...s,
  courses: s.courses.map((c) => (c.grade || c.fails || isExempt(c) || (c.status !== "done" && c.status !== "todo") ? c : { ...c, status: at(c) < level ? "done" : "todo" })),
});

const change = (code: string, edit: (c: Course) => Course) => setState((s) => ({ ...s, courses: s.courses.map((c) => (c.code === code ? edit(c) : c)) }));

/** A mark typed for a finished course. A failing one can be a slip, and correcting it takes that failure back. */
const mark = (grade: Grade | undefined) => (c: Course): Course => {
  const before = failsOf(c) - (c.status === "failed" ? 1 : 0);
  const next = withGrade(grade ? c : { ...c, status: "done" }, grade);
  return withFails(next, before + (next.status === "failed" ? 1 : 0));
};

/** Going back and unticking a course can leave others without what they need. */
const settle = (s: PlannerState): PlannerState => {
  const stuck = s.courses.filter((c) => (c.status === "registered" || c.status === "deferred") && missingPrereqs(c, s.courses).length);
  return stuck.length ? setStatus(new Set(stuck.map((c) => c.code)), "todo")(s) : s;
};

/** What was picked for this term belongs to an earlier answer. A course being retaken goes back to failed. */
const unregister = (s: PlannerState): PlannerState => {
  const now = s.courses.filter((c) => c.status === "registered");
  const codes = (failed: boolean) => new Set(now.filter((c) => (c.grade?.letter === "F") === failed).map((c) => c.code));
  return setStatus(codes(false), "todo")(setStatus(codes(true), "failed")(s));
};

export function Onboarding({ state }: { state: PlannerState }) {
  const { lang, tr, count, list } = useLang();
  const router = useRouter();
  const [place, setPlace] = useState(savedPlace);
  const { step, level } = place;
  const { courses, settings } = state;
  const now = currentTerm();
  const term = termLabel(now, lang);

  useEffect(() => {
    try {
      localStorage.setItem(PLACE, JSON.stringify(place));
    } catch {
      // Only coming back in the middle would notice.
    }
  }, [place]);

  // Everything was answered on an earlier visit, so there is nothing left to ask.
  const [answered] = useState(step === "preparing" || step === "ready");
  useEffect(() => {
    if (!answered) return;
    forgetPlace();
    setState((s) => ({ ...s, onboarded: true }));
  }, [answered]);
  const levels = useLevels();

  // Someone in their first term has nothing behind them, unless they say so or a grade already does.
  const isNew = (s: PlannerState) => level === FIRST_TERM && !place.past && !s.courses.some((c) => c.grade || c.status === "failed" || c.status === "deferred");
  const asking = ASKING.filter((s) => !(PAST.includes(s) && isNew(state)));

  // The placement test decides a new student's English course, so it is taken for them.
  const placed = isNew(state) && settings.english ? ENGLISH[settings.english - 1] : undefined;
  const enrol = step === "now" && courses.some((c) => c.code === placed && c.status === "todo") ? placed : undefined;
  useEffect(() => {
    if (enrol) setState(setStatus(new Set([enrol]), "registered"));
  }, [enrol]);

  /** The elective place waiting for its course, and what to do with it then. */
  const [choosing, setChoosing] = useState<{ code: string; then: (code: string) => void } | null>(null);
  const forStep: Partial<Record<Step, Status[]>> = { done: ["done"], missed: ["failed", "deferred"], now: ["registered"] };
  const unnamed = courses.filter((c) => isOpenSlot(c) && forStep[step]?.includes(c.status));

  /** Up to which term the courses are ticked for them. */
  const fill = place.own && level !== FIRST_TERM ? OWN : level;
  const go = (by: number) => {
    // Only when the answer is new, or the student's own corrections would be undone.
    if (by > 0 && step === "level" && fill !== place.filled) setState((s) => reach(fill)(unregister(s)));
    if (by > 0 && step !== "now") setState(settle);
    let to = STEPS.indexOf(step) + by;
    while (PAST.includes(STEPS[to]) && isNew(state)) to += by;
    setPlace((p) => ({ ...p, step: STEPS[to], filled: step === "level" && by > 0 ? fill : p.filled }));
    window.scrollTo(0, 0);
  };
  const enter = (path: string) => {
    askToKeep();
    forgetPlace();
    router.push(path);
    setState((s) => ({ ...s, onboarded: true }));
  };

  if (answered) return null;
  if (step === "preparing") return <Preparing state={state} onDone={() => go(1)} />;
  if (step === "ready") return <Ready state={state} enter={enter} />;
  if (step === "welcome") return <Welcome onStart={() => go(1)} />;

  const extra = courses.filter(isExtra);
  const terms = [...new Set(courses.filter((c) => !isExtra(c)).map(at))].sort((a, b) => a - b);
  const ready = (c: Pick<Course, "prereqs">) => !missingPrereqs(c as Course, courses).length;
  // An elective place with nothing to put in it yet is not open either.
  const reachable = courses.filter((c) => c.status !== "done" && ready(c) &&
    (!isOpenSlot(c) || c.status !== "todo" || electivesFor(slotOf(c)!).some((e) => e.listed && isOpenElective(e, courses))));
  const fresh = isNew(state);
  const open = reachable.filter((c) => c.status !== "deferred");
  const own = (c: Course) => !fresh || at(c) === FIRST_TERM || c.code === placed;
  /** Ticking an elective place asks for its course first. */
  const tick = (c: Course, then: (code: string) => void) => (isOpenSlot(c) ? setChoosing({ code: c.code, then }) : then(c.code));
  const electiveButton = (c: Course) => slotOf(c) && (
    <span className="basis-full pb-2.5 ps-2">
      <button type="button" onClick={() => setChoosing({ code: c.code, then: () => {} })}
        className={clsx("min-h-11 w-full rounded-xl border px-3 text-sm font-medium transition-colors", isOpenSlot(c) ? "border-warn/50 bg-warn-soft text-warn-text" : "border-line bg-surface hover:bg-sunken")}>
        {isOpenSlot(c) ? tr("اختار المادة", "Choose the course") : tr("غيّر المادة", "Change the course")}
      </button>
    </span>
  );
  const failures = (c: Course) => <Failures course={c} onChange={(n) => change(c.code, (x) => withFails(x, n))} />;
  const chosenFor = courses.find((c) => c.code === choosing?.code);
  const openGroups = [
    { title: tr("مواد الترم الأول", "First term courses"), courses: open.filter(own) },
    { title: tr("تقدر تسجّلها كمان", "Also open to you"), courses: open.filter((c) => !own(c)) },
  ].filter((g) => g.courses.length);
  const later = fresh ? courses.filter((c) => c.year === 1 && !isExtra(c) && c.status !== "done" && !ready(c)) : [];
  const registered = courses.filter((c) => c.status === "registered");
  // A final deferred to this term is part of its courses and hours.
  const sitting = courses.filter((c) => c.status === "deferred" && examTerm(c) === now);
  const taking = registered.reduce((n, c) => n + c.hours, examHours(courses, now));
  const most = officialLimit(now, belowMinimum(courses));
  const exams = [now, ...deferredExamTerms(now)];

  const page: Record<(typeof ASKING)[number], { title: string; hint: string; body: ReactNode }> = {
    faculty: {
      title: tr("إنت في كلية إيه؟", "What are you studying?"),
      hint: tr("اختار كليتك وتخصصك عشان نجيب خطة المواد بتاعتك.", "Choose your faculty and major, and we will load its study plan."),
      body: (
        <div className="space-y-6">
          <Group title={tr("الكلية", "Faculty")}>
            <Choice name="faculty" checked onPick={() => {}} icon={CoursesIcon} title={tr("كلية الدراسات الحاسوبية", "Faculty of Computer Studies")} />
          </Group>
          <Group title={tr("التخصص", "Major")}>
            <div className="grid gap-2 sm:grid-cols-2">
              {MAJORS.map((id) => (
                <Choice key={id} name="major" checked={settings.major === id} mark={MAJOR_MARK[id]} icon={CapIcon} title={tr(...MAJOR[id])} text={tr(...MAJOR_HINT[id])}
                  onPick={() => {
                    setState((s) => changeMajor(unregister(s), id));
                    // The terms before the student's own have to be ticked again in the new plan.
                    setPlace((p) => ({ ...p, filled: Math.min(p.filled, 0) }));
                  }} />
              ))}
            </div>
          </Group>
          <p className="flex items-center gap-2 text-sm text-muted"><SparkIcon className="size-4 shrink-0 text-warn" aria-hidden />{tr(`كل خطة ${count(hoursBy(courses).total, "hour")} على 4 سنين، والسنة الأولى واحدة في الكل. باقي الكليات قريب.`, `Each plan is ${count(hoursBy(courses).total, "hour")} over 4 years, and all share the first year. More faculties are coming soon.`)}</p>
        </div>
      ),
    },
    english: {
      title: tr("طلعت في أنهي مستوى إنجليزي؟", "Which English level did you get?"),
      hint: tr("ده نتيجة اختبار تحديد المستوى اللي بتعمله أول ما تسجّل في الجامعة. لو عدّيت المستويات دي خلاص، اختار اللي بدأت منه.", "This is the result of the placement test taken when you join. If you have passed some levels since, choose the one you started from."),
      body: (
        <div className="space-y-4">
          <div role="radiogroup" aria-label={tr("مستوى الإنجليزي", "English level")} className="grid gap-2 sm:grid-cols-2">
            {levels.map(({ level: value, title, text }) => (
              <Choice key={title} name="english" checked={!!place.english && settings.english === value} mark={value && value < 6 ? String(value) : undefined} icon={value ? CapIcon : HourglassIcon} title={title} text={text}
                onPick={() => {
                  setState((s) => placeInEnglish(unregister(s), value as EnglishLevel | undefined));
                  // The terms before the student's own have to be ticked again for the levels just added.
                  setPlace((p) => ({ ...p, english: true, filled: Math.min(p.filled, 0) }));
                }} />
            ))}
          </div>
          <p className="rounded-xl bg-sunken p-3.5 text-sm leading-relaxed text-muted">{tr("المستويات 1 و2 و3 (EL097 وEL098 وEL099) تحضيرية: مش بتدخل في المعدل ولا في ساعات التخرّج. من المستوى 4 بيبدأ الحساب.", "Levels 1, 2 and 3 (EL097, EL098 and EL099) are preparatory: they count in neither your GPA nor your degree hours. Counting starts at level 4.")}</p>
        </div>
      ),
    },
    level: {
      title: tr("إنت في الترم الكام فعليًا؟", "Which term are you actually in?"),
      hint: tr("اختار سنتك وترمك دلوقتي. ومش شرط تكون ماشي على ترتيب الخطة.", "Choose your year and term now. You do not have to be following the study plan."),
      body: (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((y) => (
            <div key={y} role="group" aria-label={tr(`السنة ${y}`, `Year ${y}`)} className="panel flex flex-wrap items-center gap-2 p-3 ps-4">
              <span className="min-w-20 flex-1 text-sm font-semibold">{tr(`السنة ${YEARS[y - 1]}`, `Year ${y}`)}</span>
              {[1, 2].map((s) => {
                const on = level === y * 10 + s;
                return (
                  <button key={s} type="button" aria-pressed={on} onClick={() => setPlace((p) => (p.level === y * 10 + s ? p : { ...p, level: y * 10 + s, past: false }))}
                    className={clsx("min-h-11 flex-1 rounded-xl border px-2 text-sm font-medium transition-[background-color,color,border-color,scale] active:scale-95", on ? "border-brand bg-brand text-brand-ink" : "border-line bg-surface hover:bg-sunken")}>
                    {s === 1 ? tr("الترم الأول", "Term 1") : tr("الترم التاني", "Term 2")}
                  </button>
                );
              })}
            </div>
          ))}
          {level > FIRST_TERM && (
            <Group title={tr("سجّلت موادك إزاي لحد دلوقتي؟", "How have you taken your courses so far?")}>
              <div role="radiogroup" aria-label={tr("ترتيب المواد", "Course order")} className="grid gap-2 sm:grid-cols-2">
                <Choice name="order" checked={place.own === true} onPick={() => setPlace((p) => ({ ...p, own: true }))} icon={CoursesIcon} title={tr("هحدّد موادي بنفسي", "I will pick my courses")} text={tr("خلّصت مواد من ترمات مختلفة. هتعلّم على اللي أخدته في كل ترم.", "I passed courses from different terms. You tick what you took in each one.")} />
                <Choice name="order" checked={place.own === false} onPick={() => setPlace((p) => ({ ...p, own: false }))} icon={CapIcon} title={tr("ماشي على الخطة", "I followed the plan")} text={tr("هنعلّم على كل مواد الترمات اللي قبلك، وتعدّل عليها.", "We tick every course before your term, and you correct them.")} />
              </div>
            </Group>
          )}
        </div>
      ),
    },
    done: {
      title: tr("خلصت أنهي مواد، وجبت فيها كام؟", "Which courses have you passed, and with what grade?"),
      hint: tr("علّم على اللي نجحت فيه من أي سنة وأي ترم، حتى لو سقطت فيه قبلها. واكتب الدرجة من 100 أو التقدير زي B+‎، أو سيبها فاضية وكمّلها بعدين.", "Tick what you passed, from any year and term, even if you had failed it before. Enter a mark out of 100 or a letter such as B+. You can leave a grade blank and add it later."),
      body: (
        <div className="space-y-8">
          {extra.length > 0 && (
            <section>
              <h2 className="mb-1 text-lg font-semibold">{tr("مستويات الإنجليزي", "English levels")}</h2>
              <p className="mb-3 text-sm text-muted">{tr("علّم على اللي عدّيته، ومش محتاجة درجة.", "Tick the ones you passed. They need no grade.")}</p>
              <div className="grid gap-2 md:grid-cols-2">
                {extra.map((c) => (
                  <Row key={c.code} course={c} on={c.status === "done"} onChange={(on) => setState(on ? finish([c.code]) : setStatus(new Set([c.code]), "todo"))}><NoGrade course={c} />{c.status === "done" && <div className="basis-full pb-1.5 ps-11">{failures(c)}</div>}</Row>
                ))}
              </div>
            </section>
          )}
          {terms.map((term) => {
            const list = courses.filter((c) => at(c) === term && !isExtra(c));
            const passed = list.filter((c) => c.status === "done").length;
            const all = passed === list.length;
            const [y, s] = [Math.floor(term / 10), term % 10];
            return (
              <section key={term} aria-labelledby={`term-${term}`}>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <h2 id={`term-${term}`} className="text-lg font-semibold">{tr(`السنة ${YEARS[y - 1]}، ${s === 1 ? "الترم الأول" : "الترم التاني"}`, `Year ${y}, term ${s}`)}</h2>
                    <p className="text-sm text-muted">{tr(`${passed} من ${list.length} خلصت`, `${passed} of ${list.length} passed`)}</p>
                  </div>
                  <button type="button" className="btn btn-quiet shrink-0" onClick={() => setState(all ? setStatus(new Set(list.filter((c) => !isExempt(c)).map((c) => c.code)), "todo") : finish(list.map((c) => c.code)))}>
                    {all ? tr("شيل الكل", "Untick all") : tr("علّم الكل", "Tick all")}
                  </button>
                </div>
                <div className="grid gap-2 md:grid-cols-2">
                  {list.map((c) => {
                    const failed = c.status === "failed" && !!c.grade;
                    return (
                      <Row key={slotOf(c) ?? c.code} course={c} on={c.status === "done"} bad={failed}
                        text={failed ? tr("درجة رسوب، هتلاقيها في الخطوة الجاية", "A failing grade, see the next step") : undefined}
                        onChange={(on) => (on ? tick(c, (code) => setState(finish([code]))) : setState(setStatus(new Set([c.code]), "todo")))}>
                        {isExempt(c) ? <NoGrade course={c} /> : (c.status === "done" || failed) && <GradeInput grade={c.grade} label={`${tr("درجة", "Grade for")} ${courseName(c, lang)}`} onCommit={(g) => change(c.code, mark(g))} />}
                        {c.status === "done" && !isExempt(c) && <div className="basis-full pb-1.5 ps-11">{failures(c)}</div>}
                        {c.status === "done" && electiveButton(c)}
                      </Row>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      ),
    },
    missed: {
      title: tr("فيه مواد رسبت فيها أو أجّلت الفاينل؟", "Any courses you failed, or finals you deferred?"),
      hint: tr("علّم على اللي لسه مانجحتش فيه بس، وحدّد سقطت كام مرة ومسجّلها دلوقتي ولا لأ. لو مفيش، كمّل عادي.", "Mark only what you have not passed yet, how many times you failed it, and whether you are retaking it. If there are none, carry on."),
      body: (
        <div className="grid gap-2">
          {!reachable.length && <Empty />}
          {reachable.map((c) => {
            const failed = failsOf(c) > 0;
            const deferred = c.status === "deferred";
            const pick = (status: Status) => setState((s) => ({
              ...s,
              courses: setStatus(new Set([c.code]), (failed ? status === "failed" : c.status === status) ? "todo" : status)(s).courses.map((x) =>
                x.code !== c.code ? x : x.status === "failed" ? { ...x, grade: x.grade ?? { letter: "F" } } : x.status === "deferred" ? { ...x, finalTerm: exams[0] } : x),
            }));
            const chip = (on: boolean, status: Status, text: string, look: string) => (
              <button type="button" aria-pressed={on} onClick={() => pick(status)} className={clsx("min-h-11 flex-1 rounded-xl border px-3 text-sm font-medium transition-[background-color,color,scale] active:scale-95 sm:flex-none", on ? look : "border-line bg-surface text-muted hover:bg-sunken")}>{text}</button>
            );
            // The failure stands whatever became of the retake.
            const retake = (status: Status) => change(c.code, ({ finalTerm, ...x }) => withFails({ ...x, status, ...(status === "deferred" && { finalTerm: finalTerm ?? exams[0] }) }, failsOf(x)));
            const retakes: [Status, string][] = [
              ["failed", tr("لسه ماسجّلتهاش تاني", "Not retaken yet")],
              ["registered", tr("مسجّلها الترم ده", "Retaking it this term")],
              ["deferred", tr("سجّلتها وأجّلت الفاينل", "Retook it, final deferred")],
            ];
            return (
              <div key={c.code} role="group" aria-label={courseName(c, lang)} className="rounded-2xl border border-line bg-surface p-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="min-w-44 flex-1"><Name course={c} /></span>
                  <span className="flex gap-2 max-sm:w-full">
                    {chip(failed, "failed", tr("رسبت", "Failed"), "border-bad bg-bad-soft text-bad")}
                    {!failed && chip(deferred, "deferred", tr("أجّلت الفاينل", "Final deferred"), "border-warn bg-warn-soft text-warn-text")}
                  </span>
                </div>
                {failed && !isExtra(c) && (
                  <div className="mt-3 flex items-center justify-between gap-4 border-t border-line pt-3">
                    <p className="text-xs leading-relaxed text-muted">{unlocks(c.code, courses).length
                      ? tr(`جبت كام من 100؟ من ${OPENS_AT} لـ 49 تقدر تسجّل المواد اللي بعدها وإنت بتعيدها.`, `What was your mark? From ${OPENS_AT} to 49 you can take the courses after it while you retake it.`)
                      : tr("جبت كام من 100؟ (اختياري)", "What was your mark? (optional)")}</p>
                    <GradeInput grade={c.grade?.numeric === undefined ? undefined : c.grade} label={`${tr("درجة", "Grade for")} ${courseName(c, lang)}`} onCommit={(g) => change(c.code, (x) => (g && g.letter !== "F" ? withGrade(x, g) : withFails({ ...x, grade: g ?? { letter: "F" } }, failsOf(x))))} />
                  </div>
                )}
                {(failed || deferred) && <div className="mt-3 border-t border-line pt-2">{failures(c)}</div>}
                {failed && (
                  <fieldset className="mt-2 border-t border-line pt-3">
                    <legend className="float-start mb-2 w-full text-sm font-medium">{tr("وضعها إيه دلوقتي؟", "Where does it stand now?")}</legend>
                    <div className="clear-both grid gap-2 sm:grid-cols-3">
                      {retakes.map(([status, text]) => (
                        <label key={status} className={clsx("flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand", c.status === status ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface hover:bg-sunken")}>
                          <input type="radio" name={`retake-${c.code}`} className="size-4 shrink-0 accent-brand" checked={c.status === status} onChange={() => retake(status)} />
                          {text}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
                {deferred && (
                  <label className="mt-3 flex items-center justify-between gap-4 border-t border-line pt-3 text-xs text-muted">
                    {tr("هتمتحنه في", "You will sit it in")}
                    <select className="field w-auto!" value={c.finalTerm ?? exams[0]} onChange={(e) => setState((s) => ({ ...s, courses: s.courses.map((x) => (x.code === c.code ? { ...x, finalTerm: Number(e.target.value) } : x)) }))}>
                      {exams.map((t) => <option key={t} value={t}>{termLabel(t, lang)}</option>)}
                    </select>
                  </label>
                )}
                {(failed || deferred) && slotOf(c) && <div className="mt-3 flex">{electiveButton(c)}</div>}
              </div>
            );
          })}
        </div>
      ),
    },
    now: {
      title: fresh ? tr("هتسجّل إيه في أول ترم؟", "What are you taking in your first term?") : tr("مسجّل أنهي مواد دلوقتي؟", "Which courses are you taking now?"),
      hint: fresh ? placed ? tr("مستواك في الإنجليزي متحدد لوحده. علّم على باقي المواد اللي هتسجّلها معاه.", "Your English level is already chosen. Tick the other courses you are taking with it.") : tr("دي المواد اللي تقدر تسجّلها وإنت لسه بادئ. علّم على اللي هتسجّله.", "These are open to you as a new student. Tick the ones you are taking.") : tr(`دي المواد المفتوحة ليك في ${term}. لو مش مسجّل حاجة، كمّل عادي.`, `These are open to you in ${term}. If you are not registered, carry on.`),
      body: (
        <>
          <p aria-live="polite" className={clsx("mb-3 text-sm font-medium", taking ? "text-brand" : "text-muted")}>
            {taking ? <>{count(registered.length + sitting.length, "course")} · {count(taking, "hour")}<DeferredHours courses={courses} term={now} /></> : tr("لسه ماخترتش حاجة", "Nothing chosen yet")}
          </p>
          {taking > most && (
            <p role="alert" className="mb-3 rounded-xl bg-warn-soft px-3.5 py-3 text-sm text-warn-text">
              {tr(`ده أكتر من حد الجامعة، ${count(most, "hour")}. الزيادة مسموحة في ترم التخرّج بس، وبموافقة.`, `This is over the university's limit of ${count(most, "hour")}. More is only allowed in your graduating term, with approval.`)}
            </p>
          )}
          {sitting.length > 0 && (
            <section className="mb-6">
              <h2 className="mb-2.5 text-lg font-semibold">{tr("مؤجّلة وهتدخلها الترم ده", "Deferred, with the final this term")}</h2>
              <div className="grid gap-2 md:grid-cols-2">
                {sitting.map((c) => <Row key={c.code} course={c} on locked text={tr("محسوبة من ساعات الترم", "Counted in this term's hours")} onChange={() => {}} />)}
              </div>
            </section>
          )}
          {!open.length && <Empty />}
          <div className="space-y-6">
            {openGroups.map((g) => (
              <section key={g.title}>
                {fresh && <h2 className="mb-2.5 text-lg font-semibold">{g.title}</h2>}
                <div className="grid gap-2 md:grid-cols-2">
                  {g.courses.map((c) => (
                    <Row key={slotOf(c) ?? c.code} course={c} on={c.status === "registered"} locked={c.code === placed} text={c.code === placed ? tr("مستواك في الإنجليزي، إجباري", "Your English level, required") : c.grade?.letter === "F" ? tr("بتعيدها", "Retake") : undefined}
                      onChange={(on) => (on ? tick(c, (code) => setState(setStatus(new Set([code]), "registered"))) : setState(setStatus(new Set([c.code]), c.grade?.letter === "F" ? "failed" : "todo")))}>
                      {c.status === "registered" && electiveButton(c)}
                    </Row>
                  ))}
                </div>
              </section>
            ))}
          </div>
          {later.length > 0 && (
            <div className="mt-6 rounded-xl bg-sunken p-3.5 text-sm text-muted">
              <p className="font-medium text-ink">{tr("باقي مواد السنة الأولى بتفتح بعدين", "The rest of year 1 opens later")}</p>
              <ul className="mt-1.5 space-y-1">
                {later.map((c) => <li key={c.code}>{courseName(c, lang)} (<bdi>{c.code}</bdi>){tr("، بعد", ", after")} {list(missingPrereqs(c, courses))}</li>)}
              </ul>
            </div>
          )}
          {fresh && (
            <button type="button" className="mt-4 min-h-11 text-sm font-medium text-brand underline" onClick={() => {
              setPlace((p) => ({ ...p, past: true, step: "done" }));
              window.scrollTo(0, 0);
            }}>{tr("خلصت مواد قبل كده؟ ضيفها", "Already finished some courses? Add them")}</button>
          )}
        </>
      ),
    },
    taste: {
      title: tr("تحب خطتك تبقى إزاي؟", "How would you like your plan?"),
      hint: tr("آخر حاجة. وكل ده تقدر تغيّره بعدين في أي وقت.", "Last one. You can change all of this at any time."),
      body: (
        <div className="space-y-4">
          <div role="radiogroup" aria-label={tr("نوع الخطة", "Plan style")} className="grid gap-2 md:grid-cols-3">
            {MODES.map(({ id, icon }) => <Choice key={id} name="mode" checked={settings.mode === id} onPick={() => setMode(id)} icon={icon} title={tr(...MODE[id])} text={tr(...MODE_HINT[id])}><ModeOutcome state={state} mode={id} /></Choice>)}
          </div>
          <div className="panel divide-y divide-line px-4">
            <div className="flex min-h-16 items-center justify-between gap-4 py-2.5">
              <span className="text-sm font-medium">{tr("أقصى ساعات في الترم", "Most hours in a term")}</span>
              <Stepper label={tr("أقصى ساعات في الترم", "Most hours in a term")} value={settings.maxHours} min={9} max={LIMIT.regular} onChange={(maxHours) => updateSettings({ maxHours })} />
            </div>
            <label className="flex min-h-16 items-center justify-between gap-4 py-2.5 text-sm font-medium">
              {tr("بدرس في الترم الصيفي", "I take summer terms")}
              <input type="checkbox" className="size-6 accent-brand" checked={settings.includeSummer} onChange={(e) => updateSettings({ includeSummer: e.target.checked })} />
            </label>
            {settings.includeSummer && (
              <div className="flex min-h-16 items-center justify-between gap-4 py-2.5">
                <span className="text-sm font-medium">{tr("أقصى ساعات في الترم الصيفي", "Most hours in summer")}</span>
                <Stepper label={tr("أقصى ساعات في الترم الصيفي", "Most hours in summer")} value={settings.summerMaxHours} min={4} max={LIMIT.summer} onChange={(summerMaxHours) => updateSettings({ summerMaxHours })} />
              </div>
            )}
            <HourLimit state={state} className="py-3" />
            <label className="flex min-h-16 items-center gap-4 py-2.5 text-sm font-medium">
              <span className="shrink-0">{tr("المعدل اللي عايزه", "Target GPA")}</span>
              <input type="range" min={2} max={4} step={0.05} value={settings.targetGpa} onChange={(e) => updateSettings({ targetGpa: Number(e.target.value) })} className="h-11 min-w-0 flex-1 accent-brand" />
              <output className="font-semibold tabular-nums">{settings.targetGpa.toFixed(2)}</output>
            </label>
          </div>
        </div>
      ),
    },
  };

  const { title, hint, body } = page[step];
  const number = asking.indexOf(step);
  const hours = hoursBy(courses);
  return (
    <main className="mx-auto max-w-3xl px-4 pb-32 pt-6 sm:pt-12">
      <p className="text-sm text-muted">{tr(`خطوة ${number + 1} من ${asking.length}`, `Step ${number + 1} of ${asking.length}`)}</p>
      <div aria-hidden className="mt-2 flex gap-1.5">
        {asking.map((s, i) => <span key={s} className={clsx("h-1.5 rounded-full transition-all duration-500 ease-(--spring)", i === number ? "w-10 bg-brand" : i < number ? "w-5 bg-brand/50" : "w-5 bg-line")} />)}
      </div>
      <div key={step} className="rise mt-4">
        <h1 className="text-2xl font-bold sm:text-4xl">{title}</h1>
        <p className="mt-3 max-w-xl text-muted">{hint}</p>
        <div className="mt-7">{body}</div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <p className="flex-1 text-sm font-medium" aria-live="polite">
            {unnamed.length > 0 ? <span className="text-warn-text">{tr("حدّد مادتك الاختيارية الأول", "Choose your elective first")}</span> : number >= 3 && !fresh && tr(`${hours.done} من ${hours.total} ساعة خلصت`, `${hours.done} of ${hours.total} hours done`)}
          </p>
          <button type="button" className="btn btn-quiet" onClick={() => go(-1)}>{tr("رجوع", "Back")}</button>
          <button type="button" className="btn btn-main" disabled={unnamed.length > 0 || (step === "faculty" && !settings.major) || (step === "level" && (!level || (level !== FIRST_TERM && place.own === undefined))) || (step === "english" && !place.english)} onClick={() => go(1)}>
            {step === "taste" ? tr("جهّز خطتي", "Prepare my plan") : tr("اللي بعده", "Next")}
          </button>
        </div>
      </div>
      {choosing && chosenFor && (
        <ElectiveDialog courses={courses} course={chosenFor} ready={step !== "done"} onClose={() => setChoosing(null)}
          onSave={(chosen) => {
            saveCourse(chosenFor.code, chosen);
            choosing.then(chosen.code);
          }} />
      )}
    </main>
  );
}

function Welcome({ onStart }: { onStart: () => void }) {
  const { tr } = useLang();
  const points: [Icon, string, string][] = [
    [GpaIcon, tr("معدلك وخطتك في مكان واحد", "Your GPA and plan in one place"), tr("نرتّبلك المواد على الترمات ونقولك هتتخرّج إمتى.", "We arrange your courses into terms and tell you when you will graduate.")],
    [LockIcon, tr("من غير حساب ولا تسجيل دخول", "No account, no sign-in"), tr("بياناتك بتتحفظ على جهازك إنت بس، وكل واحد على جهازه ليه بياناته.", "Your data is saved only on your own device. Everyone has their own.")],
    [DevicesIcon, tr("تفتح على موبايلك واللاب", "On your phone and your laptop"), tr("من الإعدادات هتلاقي لينك وكود بيفتحوا نفس خطتك على جهاز تاني.", "Settings has a link and a code that open the same plan on another device.")],
  ];
  return (
    <main className="mx-auto max-w-xl px-4 pb-10 pt-8 text-center sm:pt-16">
      <div className="pop mx-auto w-fit scale-[1.7] py-3"><Logo /></div>
      <h1 className="rise mt-6 text-3xl font-bold sm:text-4xl" style={{ "--i": 2 } as CSSProperties}>{tr("أهلًا بيك في مخطِّط AOU", "Welcome to AOU Planner")}</h1>
      <p className="rise mt-3 text-muted" style={{ "--i": 4 } as CSSProperties}>{tr("كام سؤال سريع عن دراستك، وهنجهّزلك خطتك لحد التخرّج.", "A few quick questions about your studies, and we will prepare your plan to graduation.")}</p>
      <ul className="mt-7 grid gap-2.5 text-start">
        {points.map(([Glyph, title, text], i) => (
          <li key={title} className="panel rise flex items-start gap-3.5 p-4" style={{ "--i": 6 + i * 3 } as CSSProperties}>
            <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand"><Glyph className="size-6" /></span>
            <span><b className="block font-semibold">{title}</b><span className="mt-0.5 block text-sm leading-relaxed text-muted">{text}</span></span>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-main rise mt-6 min-h-13 w-full text-base" style={{ "--i": 16 } as CSSProperties} onClick={onStart}>{tr("يلا نبدأ", "Let's start")}</button>
      <details className="mt-4 rounded-2xl border border-line bg-surface text-start text-sm">
        <summary className="min-h-12 px-4 py-3 font-medium">{tr("عندي خطة على جهاز تاني", "I have a plan on another device")}</summary>
        <div className="space-y-3 border-t border-line p-4 leading-relaxed text-muted">
          <p>{tr("على الجهاز التاني افتح الإعدادات ودوس «افتح على جهاز تاني»، وبعدها امسح الكود بكاميرا الجهاز ده أو افتح اللينك عليه.", "On the other device open Settings and press “Open on another device”. Then scan the code with this device's camera, or open the link here.")}</p>
          <p>{tr("أو لو معاك ملف نسخة احتياطية:", "Or, if you have a backup file:")}</p>
          <RestoreButton />
        </div>
      </details>
    </main>
  );
}

/** Works the plan out while it says so. The time is fixed, so nobody misses what is being done for them. */
function Preparing({ state, onDone }: { state: PlannerState; onDone: () => void }) {
  const { tr } = useLang();
  const [percent, setPercent] = useState(0);
  const jobs = [
    tr("بنحسب معدلك", "Working out your GPA"),
    tr("بنراجع متطلبات المواد", "Checking prerequisites"),
    tr("بنرتّب المواد على الترمات", "Arranging courses into terms"),
    tr("بندوّر على أقرب معاد للتخرّج", "Finding your graduation date"),
    tr("بنجهّزلك خطتك", "Getting your plan ready"),
  ];
  const scene = Math.min(Math.floor((percent / 100) * jobs.length), jobs.length - 1);

  useEffect(() => {
    const began = performance.now();
    const timer = setInterval(() => {
      const passed = performance.now() - began;
      // Full a moment before the end, so 100% is seen.
      setPercent(Math.min(100, Math.floor((passed / (PREPARING_MS - 600)) * 100)));
      if (passed < PREPARING_MS) return;
      clearInterval(timer);
      onDone();
    }, 50);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one run from start to end
  }, []);

  useEffect(() => {
    if (scene === 1) planOf(state);
    if (scene === 2) adviceOf(state);
  }, [scene, state]);

  return (
    <main className="mx-auto grid min-h-[80dvh] max-w-sm content-center px-6 py-8 text-center">
      <PreparingArt scene={scene} />
      <h1 className="mt-8 text-2xl font-bold">{tr("بنجهّزلك خطتك", "Preparing your plan")}</h1>
      <p key={scene} aria-live="polite" className="rise mt-1.5 text-muted">{percent < 100 ? jobs[scene] : tr("كله تمام", "All set")}</p>
      <div role="progressbar" aria-label={tr("تجهيز الخطة", "Preparing your plan")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="mt-8 h-2 overflow-hidden rounded-full bg-sunken">
        <span className="block h-full rounded-full bg-brand transition-[width] duration-100 ease-linear" style={{ width: `${percent}%` }} />
      </div>
      <b dir="ltr" className="mt-3 text-lg font-semibold tabular-nums text-brand">{percent}%</b>
    </main>
  );
}

function Ready({ state, enter }: { state: PlannerState; enter: (path: string) => void }) {
  const { lang, tr, count } = useLang();
  const plan = planOf(state);
  const { cgpa, missing } = gpa(state.courses);
  const hours = hoursBy(state.courses);
  const facts: [string, ReactNode, string | undefined][] = [
    [tr("معدلك", "Your GPA"), cgpa === null ? "—" : <CountUp value={cgpa} digits={2} />, cgpa === null ? tr("هيظهر أول ما تكتب درجة", "Shows after your first grade") : tr(...CLASS[classify(cgpa)])],
    [tr("التخرّج المتوقع", "Estimated graduation"), plan.finish === null ? "—" : termLabel(plan.finish, lang), plan.finish === null ? undefined : count(plan.terms.filter((t) => t.courses.length).length, "term")],
    [tr("خلصت", "Completed"), tr(`${hours.done} من ${hours.total}`, `${hours.done} of ${hours.total}`), tr("ساعة معتمدة", "credit hours")],
  ];
  return (
    <main className="mx-auto max-w-xl px-4 pb-10 pt-10 text-center sm:pt-16">
      <span className="pop mx-auto grid size-20 place-items-center rounded-full bg-ok text-surface shadow-xl shadow-ok/30"><CheckIcon className="size-10" /></span>
      <h1 className="rise mt-5 text-3xl font-bold" style={{ "--i": 3 } as CSSProperties}>{tr("انتهينا، خطتك جاهزة", "All done. Your plan is ready")}</h1>
      <dl className="mt-7 grid gap-2.5 sm:grid-cols-3">
        {facts.map(([name, value, hint], i) => (
          <div key={name} className="panel rise flex items-center justify-between gap-3 p-4 text-start sm:block sm:text-center" style={{ "--i": 6 + i * 3 } as CSSProperties}>
            <dt className="text-sm text-muted">{name}</dt>
            <dd className="max-sm:text-end sm:mt-1"><b className="block text-lg font-semibold leading-snug">{value}</b>{hint && <span className="text-xs text-muted">{hint}</span>}</dd>
          </div>
        ))}
      </dl>
      {missing > 0 && <p className="mt-3 text-sm text-warn-text">{tr(`${count(missing, "course")} من غير درجة، ومش محسوبة في المعدل. تقدر تكمّلها من صفحة موادي.`, `${count(missing, "course")} without a grade, not counted in your GPA. You can add them on the Courses page.`)}</p>}
      <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
        <button type="button" className="btn btn-main min-h-13 text-base" onClick={() => enter("/plan")}>{tr("افتح خطتي", "Open my plan")}</button>
        <button type="button" className="btn btn-quiet min-h-13 text-base" onClick={() => enter("/")}>{tr("افتح الموقع", "Open the site")}</button>
      </div>
      <section className="mt-6 flex flex-col items-center gap-3 rounded-[18px] bg-sunken p-4 sm:flex-row sm:text-start">
        <p className="flex-1 text-sm leading-relaxed"><b className="font-semibold">{tr("عندك موبايل ولاب؟", "Have a phone and a laptop?")}</b> {tr("افتح نفس الخطة على جهازك التاني. وهتلاقي الزرار ده دايمًا في الإعدادات.", "Open the same plan on your other device. This button is always in Settings.")}</p>
        <TransferButton state={state} className="btn btn-quiet shrink-0" />
      </section>
    </main>
  );
}

/* ---------- Pieces ---------- */

function Empty() {
  const { tr } = useLang();
  return <p className="rounded-2xl bg-sunken p-5 text-center text-sm text-muted">{tr("مفيش مواد هنا، كمّل للخطوة الجاية.", "Nothing here. Carry on to the next step.")}</p>;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <section role="radiogroup" aria-label={title}><h2 className="mb-2 text-sm font-semibold">{title}</h2>{children}</section>;
}

function Choice({ name, checked, onPick, icon: Glyph, mark, title, text, children }: { name: string; checked: boolean; onPick: () => void; icon: Icon; /** Shown in place of the icon. */ mark?: string; title: string; text?: string; children?: ReactNode }) {
  return (
    <label className={clsx("relative flex items-start gap-3 rounded-2xl border p-4 transition-[background-color,border-color,scale] duration-200 active:scale-[0.98] has-focus-visible:outline-2 has-focus-visible:outline-brand", checked ? "border-brand bg-brand-soft" : "border-line bg-surface hover:bg-sunken")}>
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={onPick} />
      <span className={clsx("grid size-10 shrink-0 place-items-center rounded-xl", checked ? "bg-brand text-brand-ink" : "bg-sunken text-muted")}>{mark ? <b className={clsx("font-bold tabular-nums", mark.length > 1 ? "text-sm" : "text-lg")}>{mark}</b> : <Glyph className="size-5" />}</span>
      <span className="min-w-0 flex-1 self-center"><b className="block text-sm font-semibold">{title}</b>{text && <span className="mt-0.5 block text-xs leading-relaxed text-muted">{text}</span>}{children}</span>
      {checked && <CheckIcon className="size-4 shrink-0 self-center text-brand" />}
    </label>
  );
}

function Name({ course, text }: { course: Course; text?: string }) {
  const { lang, count } = useLang();
  return (
    <>
      <span className="block text-sm font-semibold">{courseName(course, lang)}</span>
      <span className="block text-xs text-muted">{shortCode(course.code, lang)} · {text ?? count(course.hours, "hour")}</span>
    </>
  );
}

function Row({ course, on, bad, locked, text, onChange, children }: { course: Course; on: boolean; bad?: boolean; /** Decided for the student. */ locked?: boolean; text?: string; onChange: (on: boolean) => void; children?: ReactNode }) {
  return (
    <div className={clsx("flex flex-wrap items-center gap-x-2 rounded-2xl border pe-2 transition-[background-color,border-color] duration-200 has-focus-visible:outline-2 has-focus-visible:outline-brand", bad ? "border-bad/40 bg-bad-soft" : on ? "border-brand/40 bg-brand-soft" : "border-line bg-surface hover:bg-sunken")}>
      <label className="flex min-h-15 min-w-0 flex-1 items-center gap-3 py-2 ps-3">
        <input type="checkbox" className="size-5 shrink-0 accent-brand" checked={on} disabled={locked} onChange={(e) => onChange(e.target.checked)} />
        <span className="min-w-0 flex-1"><Name course={course} text={text} /></span>
      </label>
      {locked && <LockIcon className="size-4 shrink-0 text-brand" aria-hidden />}
      {children}
    </div>
  );
}
