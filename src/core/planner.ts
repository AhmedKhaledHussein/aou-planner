import type { Course, Mode, PlannerState } from "./types";
import { belowMinimum, hourLimits, officialLimit } from "./limits";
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

interface Rules { load: number; maxHard: number; carry: number }

/**
 * How full a term gets, and how many hard courses may share it. Most courses are 4 or 8 hours, so
 * a limit between 12 and 16 would always end up as 12. What a term leaves free can be used by the
 * one after it, up to `carry` hours, which makes the limit an average: a full term, then a lighter one.
 */
const MODES: Record<Mode, Rules> = {
  fast: { load: 1, maxHard: Infinity, carry: 0 },
  balanced: { load: 7 / 9, maxHard: 2, carry: 4 },
  gpa: { load: 2 / 3, maxHard: 1, carry: 0 },
};

/** Hours of an elective, the smallest course there is. */
const SMALL = 3;

const isHard = (c: Course) => c.difficulty >= 4;

/** A failed course with at least this mark still opens the courses after it. It has to be retaken all the same. */
export const OPENS_AT = 30;
export const opensNext = (c: Course) =>
  c.status === "done" || (c.grade?.letter === "F" && (c.grade.numeric ?? 0) >= OPENS_AT);

/** The term a deferred final is sat in. The course counts as passed from the term after. */
export const examTerm = (c: Course): TermIndex | null => (c.status === "deferred" ? (c.finalTerm ?? 0) : null);

/**
 * A prerequisite counts as met when it is finished, or failed with a mark that opens the next courses, or when it is not one of the
 * student's courses at all (EL099, for a student the placement test put above it).
 */
export function missingPrereqs(course: Course, courses: Course[], finished?: Set<string>): string[] {
  const known = new Map(courses.map((c) => [c.code, c]));
  return course.prereqs.filter((p) => {
    const found = known.get(p);
    return found && !opensNext(found) && !finished?.has(p);
  });
}

export function externalPrereqs(courses: Course[]): string[] {
  const known = new Set(courses.map((c) => c.code));
  return [...new Set(courses.filter((c) => c.status !== "done").flatMap((c) => c.prereqs))].filter((p) => !known.has(p));
}

/** Courses that directly need this one. */
export function unlocks(code: string, courses: Course[]): Course[] {
  return courses.filter((c) => c.prereqs.includes(code));
}

/** The last term before a prerequisite is met. Infinity when the plan never gets to it. */
export function metAfter(code: string, courses: Course[], plan: Plan): TermIndex {
  const course = courses.find((c) => c.code === code);
  return (course && examTerm(course)) ?? plan.terms.find((t) => t.courses.some((c) => c.course.code === code))?.term ?? Infinity;
}

/** Longest run of courses that has to happen one after another, starting here. */
function chainLengths(courses: Course[]): Map<string, number> {
  const memo = new Map<string, number>();
  const visit = (code: string, path: Set<string>): number => {
    const known = memo.get(code);
    if (known !== undefined) return known;
    if (path.has(code)) return 0;
    path.add(code);
    const next = courses.some((c) => c.code === code && opensNext(c)) ? [] : unlocks(code, courses);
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

/** Neither way of filling terms always wins, so both are tried and the earlier graduation is kept. */
export function buildPlan(state: PlanInput, now: Date): Plan {
  const attempt = (extra: number) =>
    earlier(schedule(state, now, byUrgency, extra), schedule(state, now, byFill, extra));
  const plan = attempt(0);
  const last = plan.terms.at(-1);
  if (plan.finish === null || !last || last.registered || last.hours > last.capacity / 3) return plan;

  // The last term is nearly empty. An hour or two more in the others may save it altogether.
  // More than that and a lighter style would no longer be lighter.
  for (let extra = 1; extra <= (state.settings.mode === "fast" ? 0 : 1); extra++) {
    const shorter = attempt(extra);
    if (shorter.finish !== null && shorter.finish < plan.finish) return shorter;
  }
  return plan;
}

/**
 * The state after choosing another style. Courses fixed one by one stay where they are, but when
 * the whole plan is fixed (following the advice can do that) no style could change it, so it is let go.
 */
export function withMode<S extends PlanInput>(state: S, mode: Mode, now: Date): S {
  const planned = buildPlan(state, now).terms.filter((t) => !t.registered).flatMap((t) => t.courses);
  const frozen = mode !== state.settings.mode && planned.length > 0 && planned.every((c) => c.pinned);
  return { ...state, settings: { ...state.settings, mode }, pins: frozen ? {} : state.pins };
}

/** Every term with something in it, deferred finals included. A final can fall in a term with no courses, such as a summer the student does not study in. */
export function termsWithExams(plan: Plan, courses: Course[]): (PlannedTerm & { exams: Course[] })[] {
  const deferred = courses.filter((c) => c.status === "deferred");
  const empty = [...new Set(deferred.map((c) => examTerm(c)!))].filter((term) => !plan.terms.some((t) => t.term === term));
  return [...plan.terms, ...empty.map((term) => ({ term, registered: false, courses: [], hours: 0, capacity: 0 }))]
    .sort((a, b) => a.term - b.term)
    .map((t) => ({ ...t, exams: deferred.filter((c) => examTerm(c) === t.term) }));
}

export interface Outcome {
  finish: TermIndex;
  terms: number;
  /** Hours of a usual term, summers aside. A median: one short last term would hide the difference in an average. */
  hours: number;
}

/** What choosing a style would lead to. Null when there is nothing to plan, or it cannot be planned. */
export function outcomeOf(state: PlanInput, mode: Mode, now: Date): Outcome | null {
  const plan = buildPlan(withMode(state, mode, now), now);
  const used = plan.terms.filter((t) => t.courses.length);
  const usual = used.filter((t) => !t.registered && !isSummer(t.term));
  if (plan.finish === null || !usual.length) return null;
  return { finish: plan.finish, terms: used.length, hours: usual.map((t) => t.hours).sort((a, b) => a - b)[usual.length >> 1] };
}

function schedule(state: PlanInput, now: Date, pick: Picker, extra: number): Plan {
  const { courses, settings, pins } = state;
  const { includeSummer } = settings;
  const low = state.low ?? belowMinimum(courses);
  const rules = MODES[settings.mode];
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
      hours: registered.reduce((s, c) => s + c.hours, 0),
      capacity: officialLimit(registeredTerm, low),
    });
    registered.forEach((c) => finished.add(c.code));
  }

  const deferred = courses.filter((c) => c.status === "deferred");
  let left = courses.filter((c) => c.status !== "done" && c.status !== "registered" && c.status !== "deferred");
  const chain = chainLengths(left);
  const pinOf = (c: Course) => {
    const pin = pins[c.code];
    return pin !== undefined && pin >= start && (includeSummer || !isSummer(pin)) ? pin : undefined;
  };

  const limitOf = hourLimits(settings, start, low);
  let carried = 0;
  // The bound only matters for pins set absurdly far away.
  for (let term = start, i = 0; left.length && i < 90; term = nextTerm(term, includeSummer), i++) {
    const capacity = limitOf(term);
    deferred.forEach((c) => examTerm(c)! < term && finished.add(c.code));
    const share = Math.round(capacity * rules.load) + extra;
    const target = Math.min(capacity, share + carried);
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
        chain.get(b.code)! - chain.get(a.code)! ||
        b.hours - a.hours ||
        a.year - b.year || a.semester - b.semester,
      );

    pick(ready, target - hours, rules.maxHard - hard, chain).forEach(add);
    // A single course can be bigger than a light term's target, or even than the cap.
    if (!picked.length && ready.length) {
      const fits = ready.find((c) => c.hours <= capacity) ?? (isSummer(term) ? undefined : ready[0]);
      if (fits) add(fits);
    }

    const pinsAhead = left.some((c) => (pinOf(c) ?? -1) > term);
    const examsAhead = deferred.some((c) => examTerm(c)! >= term);
    if (!picked.length && !ready.length && !pinsAhead && !examsAhead) break;
    if (picked.length || !isSummer(term)) terms.push({ term, registered: false, courses: picked, hours, capacity });

    if (!isSummer(term)) carried = Math.max(0, Math.min(rules.carry, carried + share - hours));
    const codes = new Set(picked.map((p) => p.course.code));
    codes.forEach((c) => finished.add(c));
    left = left.filter((c) => !codes.has(c.code));
  }

  absorbTail(terms, courses, rules);
  const ends = [...deferred.map((c) => examTerm(c)!), ...terms.filter((t) => t.courses.length).map((t) => t.term)];
  return { terms, unplaced: left, finish: left.length || !ends.length ? null : Math.max(...ends), start };
}

/**
 * Nobody wants an extra term for one elective: a nearly empty last term is spread
 * over the free hours of earlier ones when every course in it can move.
 */
function absorbTail(terms: PlannedTerm[], courses: Course[], { load: share, maxHard }: Rules) {
  const tail = terms.at(-1);
  if (!tail || tail.registered || tail.hours > tail.capacity / 3 || tail.courses.some((c) => c.pinned)) return;
  const byCode = new Map(courses.map((c) => [c.code, c]));
  const termOf = new Map(terms.flatMap((t) => t.courses.map((c) => [c.course.code, t.term] as const)));
  const extra = new Map<PlannedTerm, PlannedCourse[]>();
  // One small elective over the style's own limit is better than a term for it, but not more.
  const limit = (t: PlannedTerm) => Math.min(t.capacity, Math.round(t.capacity * share) + SMALL);
  const load = (t: PlannedTerm) => [...t.courses, ...(extra.get(t) ?? [])].map((c) => c.course);

  for (const planned of tail.courses) {
    const { course } = planned;
    const home = terms.slice(0, -1).findLast((t) => {
      const list = load(t);
      return (
        !t.registered &&
        list.reduce((s, c) => s + c.hours, 0) + course.hours <= limit(t) &&
        !(isHard(course) && list.filter(isHard).length >= maxHard) &&
        course.prereqs.every((p) => {
          const pre = byCode.get(p);
          return !pre || opensNext(pre) || (examTerm(pre) ?? termOf.get(p) ?? Infinity) < t.term;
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
