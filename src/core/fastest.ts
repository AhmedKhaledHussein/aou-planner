import { buildPlan, examHours, examTerm, missingPrereqs, OPENS_AT, opensNext, type Plan, type PlanInput } from "./planner";
import { isLadder } from "./english";
import { belowMinimum, hourLimits } from "./limits";
import { choices } from "./prereqs";
import { isSummer, nextTerm, termAt, type TermIndex } from "./terms";
import type { Course, Grade, PlannerState } from "./types";

/*
 * The earliest possible graduation, by exact search.
 *
 * Courses with prerequisites and credit hours have to be packed into terms with an hour
 * limit. For a growing number of terms T, starting from a lower bound, the search asks
 * "can everything be finished in T terms?". The first T that works is the answer, and
 * every smaller one has been proved impossible. Three things keep it small:
 *
 * - Only full terms are tried. Finishing more courses sooner is never worse, so a term
 *   with room for another open course can be skipped.
 * - A branch is dropped once the remaining hours, or a chain of prerequisites, no
 *   longer fit in the terms left.
 * - A set of finished courses that failed once at some term is not explored again.
 */

export interface Suggestion {
  course: Course;
  /** The last term it can wait for with graduation still on the same date. */
  latest?: TermIndex;
  /** Courses that wait for this one, directly or through others. */
  behind: number;
}

export interface Recommendation {
  term: TermIndex;
  courses: Suggestion[];
  /** With the deferred courses examined in that term. */
  hours: number;
  capacity: number;
  finish: TermIndex;
  /** The whole schedule that reaches `finish`. */
  schedule: { term: TermIndex; codes: string[] }[];
  /** Open next term too, but better left for later. */
  waiting: Course[];
  /** False when the search was cut short, so an earlier graduation might exist. */
  proven: boolean;
}

/** Sets of courses are bit masks, and JavaScript's bitwise operators stop at 32 bits. */
const MAX_COURSES = 30;
/** Search steps for the schedule, and again for how long its courses can wait. The normal study plan needs a small fraction of it. */
const BUDGET = 60_000;
const COMFORTABLE_HARD = 2;

/** Courses any one of which is enough, unless a deferred final settles it by term `from`. */
interface Either {
  mask: number;
  from: number;
}

class Search {
  private readonly pre: number[];
  private readonly next: number[];
  private readonly either: Either[][];
  /** Everything a course opens or helps to open. Two that match are interchangeable. */
  private readonly role: string[];
  /** Courses that must follow one another from this one to the end. */
  private readonly chain: number[];
  /** Hours that wait, directly or not, for this course. */
  private readonly behind: number[];
  private readonly reach: number[];
  private readonly all: number;
  private readonly sizes: number[];
  /** Whether so many courses of each size fit in the terms from `t`, whatever their order. */
  private readonly packs = new Map<string, boolean>();
  private steps = 0;

  constructor(private readonly courses: Course[], private readonly capacity: (t: number) => number, /** Terms in which a course bigger than the room left cannot be taken even alone. */ private readonly strict: (t: number) => boolean, private readonly release: number[], exams: Map<string, number>) {
    const index = new Map(courses.map((c, i) => [c.code, i]));
    this.all = 2 ** courses.length - 1;
    this.pre = courses.map((c) => c.prereqs.reduce((m, p) => (index.has(p) && !opensNext(courses[index.get(p)!]) ? m | (1 << index.get(p)!) : m), 0));
    this.next = courses.map((_, i) => this.pre.reduce((m, p, j) => (p & (1 << i) ? m | (1 << j) : m), 0));
    this.either = courses.map((c) => c.prereqs.filter((p) => choices(p).length > 1).map((p) => ({
      mask: choices(p).reduce((m, code) => (index.has(code) ? m | (1 << index.get(code)!) : m), 0),
      from: Math.min(...choices(p).map((code) => exams.get(code) ?? Infinity)),
    })));
    this.role = courses.map((_, i) => `${this.next[i]}/${this.either.flatMap((groups, j) => groups.flatMap((g, k) => (g.mask & (1 << i) ? [`${j}.${k}`] : [])))}`);
    this.sizes = [...new Set(courses.map((c) => c.hours))];
    const reach: number[] = [];
    const depth: number[] = [];
    const visit = (i: number): void => {
      if (depth[i] !== undefined) return;
      let mask = 0;
      let longest = 0;
      this.each(this.next[i], (j) => {
        visit(j);
        mask |= (1 << j) | reach[j];
        longest = Math.max(longest, depth[j]);
      });
      reach[i] = mask;
      depth[i] = longest + 1;
    };
    courses.forEach((_, i) => visit(i));
    this.chain = depth;
    this.reach = reach;
    this.behind = reach.map((m) => this.hours(m));
  }

  private each(mask: number, run: (i: number) => void) {
    for (let m = mask; m; m &= m - 1) run(31 - Math.clz32(m & -m));
  }

  hours(mask: number) {
    let sum = 0;
    this.each(mask, (i) => { sum += this.courses[i].hours; });
    return sum;
  }

  private ready(i: number, done: number, t: number) {
    return (this.pre[i] & ~done) === 0 && this.either[i].every((g) => g.mask & done || t >= g.from);
  }

  /** Whether every course can be reached early enough for what must follow it, even with no hour limit. */
  private reachable(done: number, t: number, end: number) {
    for (let at = t; done !== this.all; at++) {
      let now = 0;
      let late = at >= end;
      this.each(this.all & ~done, (i) => {
        if (!this.ready(i, done, at)) return;
        now |= 1 << i;
        if (at + this.chain[i] > end) late = true;
      });
      if (late) return false;
      done |= now;
    }
    return true;
  }

  /** Courses open in term `t`, the ones holding up the most first. */
  open(done: number, t: number): number[] {
    const list: number[] = [];
    this.each(this.all & ~done, (i) => { if (this.ready(i, done, t) && this.release[i] <= t) list.push(i); });
    return list.sort((a, b) => this.chain[b] - this.chain[a] || this.behind[b] - this.behind[a] || this.courses[b].hours - this.courses[a].hours || a - b);
  }

  /**
   * Could the rest still fit in the terms from `t` up to `end`? Never says no wrongly.
   * Courses with `k` more to follow have to be over `k` terms before the end, so the check
   * is made for each such deadline, in hours and in number of places for each course size.
   */
  private possible(done: number, t: number, end: number) {
    if (!this.reachable(done, t, end)) return false;
    const left = this.all & ~done;
    for (let k = 0; k < end - t; k++) {
      let urgent = 0;
      this.each(left, (i) => { if (this.chain[i] > k) urgent |= 1 << i; });
      if (!urgent) break;
      let room = 0;
      for (let i = t; i < end - k; i++) room += this.slot(i, 1);
      if (this.hours(urgent) > room) return false;
      for (const size of this.sizes) {
        let need = 0;
        this.each(urgent, (i) => { if (this.courses[i].hours >= size) need++; });
        let places = 0;
        for (let i = t; i < end - k; i++) places += Math.floor(this.slot(i, size) / size);
        if (need > places) return false;
      }
    }
    const counts = this.sizes.map(() => 0);
    this.each(left, (i) => { counts[this.sizes.indexOf(this.courses[i].hours)]++; });
    return this.pack(counts, t, end);
  }

  private pack(counts: number[], t: number, end: number): boolean {
    if (counts.every((n) => !n)) return true;
    if (t >= end) return false;
    const key = `${counts}/${t}/${end}`;
    const known = this.packs.get(key);
    if (known !== undefined) return known;
    if (++this.steps > BUDGET) return true;
    const cap = this.capacity(t);
    const fill = (k: number, room: number, rest: number[]): boolean => {
      if (k === rest.length) return !rest.some((n, i) => n && this.sizes[i] <= room) && this.pack(rest, t + 1, end);
      for (let n = Math.min(rest[k], Math.floor(room / this.sizes[k])); n >= 0; n--) {
        if (fill(k + 1, room - n * this.sizes[k], rest.map((c, i) => (i === k ? c - n : c)))) return true;
      }
      return false;
    };
    const alone = () => !this.strict(t) && this.sizes.some((size, k) => size > cap && counts[k] > 0 && this.pack(counts.map((c, i) => (i === k ? c - 1 : c)), t + 1, end));
    const fits = fill(0, cap, counts) || alone();
    this.packs.set(key, fits);
    return fits;
  }

  /** Hours a term can hold. A course bigger than the limit may still be taken alone, outside summer and with no deferred final. */
  private slot(t: number, size: number) {
    const biggest = this.strict(t) ? 0 : Math.max(size, ...this.sizes.filter((s) => s > this.capacity(t)));
    return size === 1 ? Math.max(this.capacity(t), biggest) : Math.max(this.capacity(t), biggest >= size && size > this.capacity(t) ? size : 0);
  }

  /** Every full set of open courses for term `t` that includes the `must` ones. */
  private fullTerms(done: number, t: number, must: number, ban: number): number[] {
    const open = this.open(done, t).filter((i) => !(ban & (1 << i)));
    const cap = this.capacity(t);
    const sets: number[] = [];
    const walk = (k: number, set: number, room: number, skipped: number[]) => {
      if (++this.steps > BUDGET) return;
      if (k === open.length) {
        if (skipped.every((i) => this.courses[i].hours > room)) sets.push(set);
        return;
      }
      const i = open[k];
      const { hours } = this.courses[i];
      // Two courses of one size that hold up the same things are interchangeable.
      const twin = skipped.some((s) => this.courses[s].hours === hours && this.role[s] === this.role[i] && !(must & (1 << i)));
      if (hours <= room && !twin) walk(k + 1, set | (1 << i), room - hours, skipped);
      if (!(must & (1 << i))) walk(k + 1, set, room, [...skipped, i]);
    };
    walk(0, 0, cap, []);
    if (!this.strict(t)) {
      for (const i of open) if (this.courses[i].hours > cap && !(must & ~(1 << i))) sets.push(1 << i);
    }
    return sets.filter(Boolean).map((set) => ({ set, rank: this.rank(set) })).sort((a, b) => compare(b.rank, a.rank)).map((s) => s.set);
  }

  /** What makes one term better than another when both graduate on the same date. */
  private rank(set: number): number[] {
    let hard = 0;
    let behind = 0;
    let order = 0;
    this.each(set, (i) => {
      if (this.courses[i].difficulty >= 4) hard++;
      behind += this.behind[i];
      order += this.courses[i].year * 3 + this.courses[i].semester;
    });
    return [-Math.max(0, hard - COMFORTABLE_HARD), behind, this.hours(set), -hard, -order];
  }

  private finishBy(end: number, ban: number, banTerms: number): number[] | null {
    const failed = new Set<number>();
    const visit = (done: number, t: number): number[] | null => {
      if (done === this.all) return [];
      if (t >= end || this.steps > BUDGET) return null;
      const key = done * 128 + t;
      if (failed.has(key) || !this.possible(done, t, end)) return null;
      let must = 0;
      let late = false;
      this.each(this.all & ~done, (i) => {
        if (this.chain[i] > end - t) late = true;
        else if (this.chain[i] === end - t) must |= 1 << i;
      });
      // The next English level cannot wait.
      const level = this.open(done, t).find((i) => isLadder(this.courses[i]) && this.courses[i].hours <= this.capacity(t));
      if (level !== undefined) must |= 1 << level;
      const banned = t < banTerms ? ban : 0;
      if (!late && !(must & banned)) {
        const sets = this.fullTerms(done, t, must, banned);
        for (const set of sets) {
          const rest = visit(done | set, t + 1);
          if (rest) return [set, ...rest];
        }
        // An idle term is only ever useful when nothing open fits it, as in a short summer.
        if (!sets.length && level === undefined) {
          const rest = visit(done, t + 1);
          if (rest) return [0, ...rest];
        }
      }
      failed.add(key);
      return null;
    };
    return visit(0, 0);
  }

  /** The fewest terms needed, given a schedule already known to work in `known` terms. */
  solve(known: number): number[] | null {
    this.steps = 0;
    for (let end = Math.max(1, ...this.chain); end <= known; end++) {
      const sets = this.finishBy(end, 0, 0);
      if (sets) return sets;
      if (this.steps > BUDGET) return null;
    }
    return null;
  }

  /**
   * The last term each course can be taken in, on its own, with everything still finished
   * by `end`. Undefined where the search was cut short.
   */
  latest(list: number[], end: number): (number | undefined)[] {
    this.steps = 0;
    return list.map((i) => {
      let t = 0;
      while (t + 1 < end && this.finishBy(end, 1 << i, t + 1)) t++;
      return this.steps > BUDGET ? undefined : t;
    });
  }

  followers(i: number) {
    let n = 0;
    this.each(this.reach[i], () => n++);
    return n;
  }
}

function compare(a: number[], b: number[]) {
  const i = a.findIndex((n, k) => n !== b[k]);
  return i < 0 ? 0 : a[i] - b[i];
}

/**
 * What to register for next to graduate as early as possible, within the student's own hour
 * limits and assuming the courses registered now are passed. Null when nothing is left, or
 * when some course can never be taken. `waits` also works out how long each course can wait.
 */
export function recommend(state: Omit<PlanInput, "pins">, now: Date, waits = true): Recommendation | null {
  const { settings } = state;
  // A quick plan gives the first term, and a finish the search has to match or beat.
  const quick = buildPlan({ ...state, pins: {}, settings: { ...settings, mode: "fast" } }, now);
  if (quick.finish === null || quick.unplaced.length) return null;
  const exams = new Map(state.courses.flatMap((c) => (c.status === "deferred" ? [[c.code, examTerm(c)!] as const] : [])));
  const left = state.courses.filter((c) => c.status !== "done" && c.status !== "registered" && !exams.has(c.code));
  if (!left.length) return null;

  const terms: TermIndex[] = [quick.start];
  while (terms.length < 60) terms.push(nextTerm(terms.at(-1)!, settings.includeSummer));
  const limitOf = hourLimits(settings, quick.start, state.low ?? belowMinimum(state.courses));
  const held = (term: TermIndex) => examHours(state.courses, term);
  const capacity = (t: number) => Math.max(0, limitOf(terms[t]) - held(terms[t]));
  const known = terms.indexOf(quick.terms.findLast((t) => !t.registered && t.courses.length)!.term) + 1;
  /** First term after the deferred finals a course depends on. */
  const release = left.map((c) => {
    const exam = Math.max(-1, ...c.prereqs.map((p) => exams.get(p) ?? -1));
    return terms.findIndex((t) => t > exam);
  });
  if (release.includes(-1)) return null;

  /** First term in which a deferred final counts. */
  const sat = new Map([...exams].map(([code, exam]) => [code, terms.findIndex((t) => t > exam)]));
  const passed = new Set(state.courses.filter((c) => c.status === "done" || c.status === "registered" || (exams.get(c.code) ?? Infinity) < quick.start).map((c) => c.code));
  // A choice of courses that a passed one already settles is no longer a question.
  const settled = left.map((c) => ({ ...c, prereqs: c.prereqs.filter((p) => choices(p).length === 1 || missingPrereqs({ ...c, prereqs: [p] }, state.courses, passed).length) }));
  const open = left.filter((c) => !missingPrereqs(c, state.courses, passed).length);
  const result = (schedule: Recommendation["schedule"], courses: Suggestion[], proven: boolean): Recommendation => {
    const { term, codes } = schedule[0];
    return {
      term, courses, proven, schedule,
      hours: courses.reduce((s, c) => s + c.course.hours, held(term)),
      capacity: limitOf(term),
      finish: Math.max(schedule.at(-1)!.term, ...exams.values()),
      waiting: open.filter((c) => !codes.includes(c.code)),
    };
  };

  const search = left.length <= MAX_COURSES ? new Search(settled, capacity, (t) => isSummer(terms[t]) || held(terms[t]) > 0, release, sat) : null;
  const best = search?.solve(known);
  if (!search || !best) {
    const schedule = quick.terms.filter((t) => !t.registered && t.courses.length).map((t) => ({ term: t.term, codes: t.courses.map((c) => c.course.code) }));
    return result(schedule, quick.terms.find((t) => t.term === schedule[0].term)!.courses.map(({ course }) => ({ course, behind: 0 })), false);
  }

  const schedule = best
    .map((set, t) => ({ term: terms[t], codes: left.filter((_, i) => set & (1 << i)).map((c) => c.code) }))
    .filter((t) => t.codes.length);
  const first = best.findIndex(Boolean);
  const chosen = search.open(0, first).filter((i) => best[first] & (1 << i));
  // Asking again with a course held back shows how long it can really wait.
  const latest = waits ? search.latest(chosen, best.length) : [];
  const suggestions = chosen
    .map((i, k) => ({ course: left[i], latest: latest[k] === undefined ? undefined : terms[latest[k]], behind: search.followers(i) }))
    .sort((a, b) => (a.latest ?? Infinity) - (b.latest ?? Infinity) || b.behind - a.behind);
  return result(schedule, suggestions, true);
}

/**
 * The smallest change to the student's plan that follows the advice: fix next term's courses,
 * switch to the fast style only if that is needed, and fix every term only as a last resort.
 */
export function follow(state: PlannerState, advice: Recommendation, now: Date): PlannerState {
  const pinned = (terms: Recommendation["schedule"]) =>
    Object.fromEntries(terms.flatMap(({ term, codes }) => codes.map((code) => [code, term])));
  const next = pinned(advice.schedule.slice(0, 1));
  const fast = { ...state.settings, mode: "fast" as const };
  const options: PlannerState[] = [
    { ...state, pins: next },
    { ...state, pins: next, settings: fast },
  ];
  const good = options.find((s) => {
    const plan = buildPlan(s, now);
    const first = plan.terms.find((t) => !t.registered && t.courses.length);
    return plan.finish !== null && plan.finish <= advice.finish && first?.courses.length === advice.courses.length;
  });
  return good ?? { ...state, pins: pinned(advice.schedule), settings: fast };
}

/** What one failing mark leads to. */
export interface Setback {
  /** Earliest graduation, and how many terms later than after passing. */
  finish: TermIndex;
  delay: number;
  /** Courses that cannot be taken until it is passed, the ones right after it first. */
  blocked: Course[];
}

export interface FailureImpact {
  /** The term the course is failed in. */
  term: TermIndex;
  /** Earliest graduation after passing it that term. */
  passed: TermIndex;
  /** Failed with a mark that still opens the next courses, or with less than that. */
  near: Setback;
  low: Setback;
  proven: boolean;
}

/**
 * What failing a course would cost. The plan is followed up to the term the course is in and
 * everything else is passed. The earliest graduation from there is then worked out with the
 * course passed, and with it still to retake.
 */
export function ifFailed(state: PlannerState, plan: Plan, code: string, now: Date): FailureImpact | null {
  const target = state.courses.find((c) => c.code === code);
  const term = target && (examTerm(target) ?? plan.terms.find((t) => t.courses.some((c) => c.course.code === code))?.term);
  if (term === undefined) return null;
  const { includeSummer, startTerm = 0 } = state.settings;
  const taken = new Set(plan.terms.filter((t) => t.term <= term).flatMap((t) => t.courses.map((c) => c.course.code)));
  const settings = {
    ...state.settings,
    registeredTerm: undefined,
    startTerm: Math.max(nextTerm(Math.max(term, termAt(now)), includeSummer), startTerm),
  };
  // The courses passed on the way have no grade yet, so a GPA worked out with only the failure would mean nothing.
  const standing = belowMinimum(state.courses);
  const after = (grade?: Grade) => {
    const courses = state.courses.map((c): Course =>
      c.code === code ? { ...c, status: grade ? "failed" : "done", grade }
        : taken.has(c.code) ? { ...c, status: "done" } : c);
    if (courses.some((c) => c.status !== "done" && c.status !== "deferred")) return recommend({ courses, settings, low: standing }, now, false);
    return { finish: Math.max(term, ...courses.map((c) => examTerm(c) ?? 0)), proven: true };
  };
  const pass = after();
  const near = after({ letter: "F", numeric: OPENS_AT });
  const low = after({ letter: "F" });
  if (!pass || !near || !low) return null;

  const blocked: Course[] = [];
  const seen = new Set([code]);
  const shut = new Set([code]);
  const known = new Set(state.courses.map((c) => c.code));
  /** Nothing else can stand in for the courses that are held up. */
  const stuck = (c: Course) => c.prereqs.some((p) => {
    const options = choices(p).filter((o) => known.has(o));
    return options.length > 0 && options.every((o) => shut.has(o));
  });
  for (let more = true; more; ) {
    const next = state.courses.filter((c) => !seen.has(c.code) && c.status !== "done" && !taken.has(c.code) && stuck(c));
    next.forEach((c) => { seen.add(c.code); if (!opensNext(c)) shut.add(c.code); });
    blocked.push(...next);
    more = next.length > 0;
  }
  const setback = (finish: TermIndex, blocked: Course[]): Setback => {
    let delay = 0;
    for (let t = pass.finish; t < finish; t = nextTerm(t, includeSummer)) delay++;
    return { finish: Math.max(pass.finish, finish), delay, blocked };
  };
  return { term, passed: pass.finish, near: setback(near.finish, []), low: setback(low.finish, blocked), proven: pass.proven && near.proven && low.proven };
}
