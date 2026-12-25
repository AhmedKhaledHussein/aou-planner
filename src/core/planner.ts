import type { Course, Mode, PlannerState } from "./types";
import { isLadder } from "./english";
import { belowMinimum, hourLimits, MODE_HOURS, officialLimit } from "./limits";
import { asksFor, choices } from "./prereqs";
import { isSummer, nextTerm, termAt, type TermIndex } from "./terms";

export interface PlannedCourse {
  course: Course;
  pinned: boolean;
  /** Prerequisites that will not be finished before this term. */
  missing: string[];
}

export interface PlannedTerm {
  term: TermIndex;
  registered: boolean;
  courses: PlannedCourse[];
  /** Deferred courses examined in this term are counted too. */
  hours: number;
  capacity: number;
}

export interface Plan {
  terms: PlannedTerm[];
  /** Courses that can never be scheduled, e.g. two that require each other. */
  unplaced: Course[];
  /** Null when nothing is left, or when some course cannot be placed. */
  finish: TermIndex | null;
  /** First term that is free to plan. */
  start: TermIndex;
}

/** How many hard courses may share a term, unless one more graduates sooner. How full a term gets is the student's own limit, which each style sets when chosen. */
const MAX_HARD: Record<Mode, number> = { fast: Infinity, balanced: 2, gpa: 1 };

const isHard = (c: Course) => c.difficulty >= 4;

/** A failed course with at least this mark still opens the courses after it. It has to be retaken all the same. */
export const OPENS_AT = 30;
export const opensNext = (c: Course) =>
  c.status === "done" || (c.grade?.letter === "F" && (c.grade.numeric ?? 0) >= OPENS_AT);

/** The term a deferred final is sat in. The course counts as passed from the term after. */
export const examTerm = (c: Course): TermIndex | null => (c.status === "deferred" ? (c.finalTerm ?? 0) : null);

/** Hours of the courses whose deferred final is in a term. They are part of that term's load, and leave less room for others. */
export const examHours = (courses: Course[], term: TermIndex) =>
  courses.reduce((sum, c) => (examTerm(c) === term ? sum + c.hours : sum), 0);

/**
 * A prerequisite counts as met when it is finished, or failed with a mark that opens the next courses, or when it is not one of the
 * student's courses at all (EL099, for a student the placement test put above it).
 */
export function missingPrereqs(course: Pick<Course, "code" | "prereqs">, courses: Course[], finished?: Set<string>): string[] {
  const known = new Map(courses.map((c) => [c.code, c]));
  return course.prereqs.filter((p) => {
    const found = choices(p).flatMap((c) => known.get(c) ?? []);
    return found.length > 0 && !found.some((c) => opensNext(c) || finished?.has(c.code));
  });
}

export function externalPrereqs(courses: Course[]): string[] {
  const known = new Set(courses.map((c) => c.code));
  return [...new Set(courses.filter((c) => c.status !== "done").flatMap((c) => c.prereqs))].map(choices).filter((p) => !p.some((c) => known.has(c))).flat();
}

/** Courses that directly need this one, or can be opened by it. */
export function unlocks(code: string, courses: Course[]): Course[] {
  return courses.filter((c) => asksFor(c.prereqs, code));
}

/** The last term before a prerequisite is met. Infinity when the plan never gets to it. */
export const metAfter = (prereq: string, courses: Course[], plan: Plan): TermIndex =>
  Math.min(...choices(prereq).map((code) => passedIn(code, courses, plan)));

function passedIn(code: string, courses: Course[], plan: Plan): TermIndex {
  const course = courses.find((c) => c.code === code);
  return (course && examTerm(course)) ?? plan.terms.find((t) => t.courses.some((c) => c.course.code === code))?.term ?? Infinity;
}

/**
 * Where one of several courses is enough, which of them to hurry: all, none, or the one at that place in the list.
 * No answer is always best.
 */
type Hurry = "all" | "none" | number;
const HURRY: Hurry[] = ["all", "none", 0, 1, 2];

/** Longest run of courses that has to happen one after another, starting here. */
function chainLengths(courses: Course[], hurry: Hurry): Map<string, number> {
  const counts = (prereq: string, code: string) => {
    const list = choices(prereq);
    if (list.length === 1 || hurry === "all") return list.includes(code);
    return hurry !== "none" && list[hurry % list.length] === code;
  };
  const memo = new Map<string, number>();
  const visit = (code: string, path: Set<string>): number => {
    const known = memo.get(code);
    if (known !== undefined) return known;
    if (path.has(code)) return 0;
    path.add(code);
    const next = courses.some((c) => c.code === code && opensNext(c)) ? [] : courses.filter((c) => c.prereqs.some((p) => counts(p, code)));
    const length = 1 + Math.max(0, ...next.map((c) => visit(c.code, path)));
    path.delete(code);
    memo.set(code, length);
    return length;
  };
  courses.forEach((c) => visit(c.code, new Set()));
  return memo;
}

export type PlanInput = Pick<PlannerState, "courses" | "settings" | "pins"> & {
  /** Whether the GPA is under 2.00. Worked out from the grades unless given. */
  low?: boolean;
};
/** Chooses which ready courses (most urgent first) share a term, within `room` hours. */
type Picker = (ready: Course[], room: number, hardRoom: number, chain: Map<string, number>) => Course[];

/** Most urgent first, then whatever still fits. */
const byUrgency: Picker = (ready, room, hardRoom) => {
  const picked: Course[] = [];
  for (const c of ready) {
    if (c.hours > room || (isHard(c) && hardRoom <= 0)) continue;
    picked.push(c);
    room -= c.hours;
    if (isHard(c)) hardRoom--;
  }
  return picked;
};

/** The most urgent course, then the combination that wastes the fewest hours beside it. */
const byFill: Picker = (ready, room, hardRoom, chain) => {
  const first = byUrgency(ready, room, hardRoom, chain)[0];
  if (!first) return [];
  type Combo = { list: Course[]; hours: number; hard: number; urgency: number };
  let combos = new Map<string, Combo>([
    ["", { list: [first], hours: first.hours, hard: isHard(first) ? 1 : 0, urgency: 0 }],
  ]);
  for (const c of ready) {
    if (c === first) continue;
    const next = new Map(combos);
    for (const combo of combos.values()) {
      const grown = {
        list: [...combo.list, c],
        hours: combo.hours + c.hours,
        hard: combo.hard + (isHard(c) ? 1 : 0),
        urgency: combo.urgency + chain.get(c.code)! * c.hours,
      };
      if (grown.hours > room || grown.hard > hardRoom) continue;
      const key = `${grown.hours}/${grown.hard}`;
      const best = next.get(key);
      if (!best || grown.urgency > best.urgency) next.set(key, grown);
    }
    combos = next;
  }
  return [...combos.values()].reduce((a, b) =>
    b.hours > a.hours || (b.hours === a.hours && b.urgency > a.urgency) ? b : a,
  ).list;
};

const earlier = (a: Plan, b: Plan) => ((b.finish ?? Infinity) < (a.finish ?? Infinity) ? b : a);

/**
 * No way of filling terms always wins, so each is tried and the earliest graduation is kept.
 * One more hard course may share a term only when that graduates sooner: a major with many of them
 * would otherwise end in terms holding a single small course.
 */
export function buildPlan(state: PlanInput, now: Date): Plan {
  const either = state.courses.some((c) => c.status !== "done" && c.prereqs.some((p) => choices(p).length > 1));
  const best = (maxHard: number) => (either ? HURRY : HURRY.slice(0, 1))
    .flatMap((hurry) => [byUrgency, byFill].map((pick) => schedule(state, now, pick, hurry, maxHard)))
    .reduce(earlier);
  const maxHard = MAX_HARD[state.settings.mode];
  return maxHard === Infinity ? best(maxHard) : earlier(best(maxHard), best(maxHard + 1));
}

/**
 * The state after choosing another style, which brings its own hours. Courses fixed one by one stay where they are, but when
 * the whole plan is fixed (following the advice can do that) no style could change it, so it is let go.
 */
export function withMode<S extends PlanInput>(state: S, mode: Mode, now: Date): S {
  const planned = buildPlan(state, now).terms.filter((t) => !t.registered).flatMap((t) => t.courses);
  const frozen = mode !== state.settings.mode && planned.some((c) => c.pinned) && planned.every((c) => c.pinned || isLadder(c.course));
  return { ...state, settings: { ...state.settings, mode, ...MODE_HOURS[mode] }, pins: frozen ? {} : state.pins };
}

/** Every term with something in it, deferred finals included. A final can fall in a term with no courses, such as a summer the student does not study in. */
export function termsWithExams(plan: Plan, courses: Course[]): (PlannedTerm & { exams: Course[] })[] {
  const deferred = courses.filter((c) => c.status === "deferred");
  const empty = [...new Set(deferred.map((c) => examTerm(c)!))].filter((term) => !plan.terms.some((t) => t.term === term));
  return [...plan.terms, ...empty.map((term) => ({ term, registered: false, courses: [], hours: examHours(courses, term), capacity: 0 }))]
    .sort((a, b) => a.term - b.term)
    .map((t) => ({ ...t, exams: deferred.filter((c) => examTerm(c) === t.term) }));
}

export interface Outcome {
  finish: TermIndex;
  terms: number;
  /** The most hours a regular term can hold. */
  hours: number;
}

/** What choosing a style would lead to. Null when there is nothing to plan, or it cannot be planned. */
export function outcomeOf(state: PlanInput, mode: Mode, now: Date): Outcome | null {
  // The style in use keeps the hours the student may have changed.
  const chosen = mode === state.settings.mode ? state : withMode(state, mode, now);
  const plan = buildPlan(chosen, now);
  const used = plan.terms.filter((t) => t.courses.length);
  if (plan.finish === null || !used.some((t) => !t.registered)) return null;
  return { finish: plan.finish, terms: used.length, hours: chosen.settings.maxHours };
}

function schedule(state: PlanInput, now: Date, pick: Picker, hurry: Hurry, maxHard: number): Plan {
  const { courses, settings, pins } = state;
  const { includeSummer } = settings;
  const low = state.low ?? belowMinimum(courses);
  const current = termAt(now);

  const finished = new Set(courses.filter((c) => c.status === "done").map((c) => c.code));
  const registered = courses.filter((c) => c.status === "registered");
  const terms: PlannedTerm[] = [];

  const registeredTerm = settings.registeredTerm ?? current;
  let start = nextTerm(registered.length ? Math.max(registeredTerm, current) : current, includeSummer);
  const wanted = settings.startTerm;
  if (
    wanted !== undefined &&
    wanted >= current &&
    (!registered.length || wanted > registeredTerm) &&
    (includeSummer || !isSummer(wanted))
  ) {
    start = wanted;
  }

  if (registered.length) {
    terms.push({
      term: registeredTerm,
      registered: true,
      courses: registered.map((course) => ({
        course, pinned: false, missing: missingPrereqs(course, courses, finished),
      })),
      hours: registered.reduce((s, c) => s + c.hours, examHours(courses, registeredTerm)),
      capacity: officialLimit(registeredTerm, low),
    });
    registered.forEach((c) => finished.add(c.code));
  }

  const deferred = courses.filter((c) => c.status === "deferred");
  let left = courses.filter((c) => c.status !== "done" && c.status !== "registered" && c.status !== "deferred");
  const chain = chainLengths(left, hurry);
  const pinOf = (c: Course) => {
    const pin = isLadder(c) ? undefined : pins[c.code];
    return pin !== undefined && pin >= start && (includeSummer || !isSummer(pin)) ? pin : undefined;
  };

  const limitOf = hourLimits(settings, start, low);
  // The bound only matters for pins set absurdly far away.
  for (let term = start, i = 0; left.length && i < 90; term = nextTerm(term, includeSummer), i++) {
    const held = examHours(courses, term);
    const capacity = Math.max(0, limitOf(term) - held);
    deferred.forEach((c) => examTerm(c)! < term && finished.add(c.code));
    const picked: PlannedCourse[] = left
      .filter((c) => pinOf(c) === term)
      .map((course) => ({ course, pinned: true, missing: missingPrereqs(course, courses, finished) }));
    let hours = picked.reduce((s, p) => s + p.course.hours, 0);
    let hard = picked.filter((p) => isHard(p.course)).length;
    const add = (course: Course) => {
      picked.push({ course, pinned: false, missing: [] });
      hours += course.hours;
      if (isHard(course)) hard++;
    };

    const ready = left
      .filter((c) => pinOf(c) === undefined && missingPrereqs(c, courses, finished).length === 0)
      .sort((a, b) =>
        Number(isLadder(b)) - Number(isLadder(a)) ||
        chain.get(b.code)! - chain.get(a.code)! ||
        b.hours - a.hours ||
        a.year - b.year || a.semester - b.semester,
      );

    pick(ready, capacity - hours, maxHard - hard, chain).forEach(add);
    // Courses fixed to this term may have left no room for the next English level, but it cannot wait.
    const level = ready.find((c) => isLadder(c) && c.hours <= capacity);
    if (level && !picked.some((p) => p.course === level)) add(level);
    // A single course can be bigger than the limit, but not on top of a deferred one.
    if (!picked.length && ready.length) {
      const fits = ready.find((c) => c.hours <= capacity) ?? (isSummer(term) || held ? undefined : ready[0]);
      if (fits) add(fits);
    }

    const pinsAhead = left.some((c) => (pinOf(c) ?? -1) > term);
    const examsAhead = deferred.some((c) => examTerm(c)! >= term);
    if (!picked.length && !ready.length && !pinsAhead && !examsAhead) break;
    if (picked.length || !isSummer(term)) terms.push({ term, registered: false, courses: picked, hours: hours + held, capacity: limitOf(term) });

    const codes = new Set(picked.map((p) => p.course.code));
    codes.forEach((c) => finished.add(c));
    left = left.filter((c) => !codes.has(c.code));
  }

  absorbTail(terms, courses, maxHard);
  const ends = [...deferred.map((c) => examTerm(c)!), ...terms.filter((t) => t.courses.length).map((t) => t.term)];
  return { terms, unplaced: left, finish: left.length || !ends.length ? null : Math.max(...ends), start };
}

/**
 * Nobody wants an extra term for one elective: a nearly empty last term is spread
 * over the free hours of earlier ones when every course in it can move.
 */
function absorbTail(terms: PlannedTerm[], courses: Course[], maxHard: number) {
  const tail = terms.at(-1);
  if (!tail || tail.registered || tail.hours > tail.capacity / 3 || tail.courses.some((c) => c.pinned)) return;
  const byCode = new Map(courses.map((c) => [c.code, c]));
  const termOf = new Map(terms.flatMap((t) => t.courses.map((c) => [c.course.code, t.term] as const)));
  const extra = new Map<PlannedTerm, PlannedCourse[]>();
  const load = (t: PlannedTerm) => [...t.courses, ...(extra.get(t) ?? [])].map((c) => c.course);

  for (const planned of tail.courses) {
    const { course } = planned;
    const home = terms.slice(0, -1).findLast((t) => {
      const list = load(t);
      return (
        !t.registered &&
        (extra.get(t) ?? []).reduce((s, c) => s + c.course.hours, t.hours) + course.hours <= t.capacity &&
        !(isHard(course) && list.filter(isHard).length >= maxHard) &&
        course.prereqs.every((p) => {
          const known = choices(p).flatMap((code) => byCode.get(code) ?? []);
          return !known.length || known.some((pre) => opensNext(pre) || (examTerm(pre) ?? termOf.get(pre.code) ?? Infinity) < t.term);
        })
      );
    });
    if (!home) return;
    extra.set(home, [...(extra.get(home) ?? []), planned]);
  }
  for (const [term, added] of extra) {
    term.courses.push(...added);
    term.hours += added.reduce((s, c) => s + c.course.hours, 0);
  }
  terms.pop();
}
