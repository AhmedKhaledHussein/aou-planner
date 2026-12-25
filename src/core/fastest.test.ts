import { describe, expect, it } from "vitest";
import { freshCourses } from "./catalog";
import { follow, ifFailed, recommend } from "./fastest";
import { buildPlan } from "./planner";
import { anyOf, choices } from "./prereqs";
import { DEFAULT_SETTINGS } from "./storage";
import { isSummer, nextTerm } from "./terms";
import type { Course, Difficulty, Mode, Settings } from "./types";

const NOW = new Date(2026, 11, 25);

function random(seed: number) {
  let s = seed;
  return (n: number) => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return Math.floor((s / 2147483648) * n);
  };
}

/** The same prerequisites, but one from each group of them is enough. */
const loosen = (prereqs: string[], rnd: (n: number) => number) =>
  prereqs.length < 2 ? prereqs : rnd(2) ? [anyOf(...prereqs)] : [anyOf(prereqs[0], prereqs[1]), ...prereqs.slice(2)];

/** Tries every set of courses in every term, with none of the search's shortcuts. */
function bruteForce(courses: Course[], capacity: number, banned?: string, banTerms = 1, release: Record<string, number> = {}, /** Hours a deferred final takes from each term. */ held: number[] = []): number {
  const all = 2 ** courses.length - 1;
  const at = (code: string) => courses.findIndex((c) => c.code === code);
  const pre = courses.map((c) => c.prereqs.map((p) => choices(p).reduce((m, code) => m | (1 << at(code)), 0)));
  let reached = new Set([0]);
  for (let terms = 1; terms < 40; terms++) {
    const next = new Set<number>();
    for (const done of reached) {
      for (let set = 0; set <= all; set++) {
        if (set & done) continue;
        if (terms <= banTerms && banned && set & (1 << at(banned))) continue;
        const list = courses.filter((_, i) => set & (1 << i));
        if (list.some((c) => (release[c.code] ?? 1) > terms)) continue;
        if (list.reduce((s, c) => s + c.hours, held[terms - 1] ?? 0) > capacity) continue;
        if (courses.some((_, i) => set & (1 << i) && pre[i].some((any) => !(any & done)))) continue;
        next.add(done | set);
      }
    }
    if (next.has(all)) return terms;
    reached = next;
  }
  throw new Error("no schedule");
}

const run = (courses: Course[], settings: Partial<Settings> = {}) =>
  recommend({ courses, settings: { ...DEFAULT_SETTINGS, ...settings } }, NOW)!;

function expectValid(courses: Course[], settings: Partial<Settings>) {
  const r = run(courses, settings);
  const s = { ...DEFAULT_SETTINGS, ...settings };
  const passed = new Set(courses.filter((c) => c.status === "done" || c.status === "registered").map((c) => c.code));
  for (const { term, codes } of r.schedule) {
    const list = codes.map((code) => courses.find((c) => c.code === code)!);
    expect(list.reduce((n, c) => n + c.hours, 0)).toBeLessThanOrEqual(isSummer(term) ? s.summerMaxHours : s.maxHours);
    for (const c of list) for (const p of c.prereqs) if (courses.some((x) => choices(p).includes(x.code))) expect(choices(p).some((code) => passed.has(code))).toBe(true);
    codes.forEach((c) => passed.add(c));
  }
  expect(passed.size).toBe(courses.length);
  return r;
}

describe("fastest graduation", () => {
  it("matches a brute force over every schedule, including how long each course can wait", () => {
    for (let seed = 1; seed <= 120; seed++) {
      const rnd = random(seed * 7919);
      let courses: Course[] = Array.from({ length: 4 + rnd(4) }, (_, i) => ({
        code: `C${i}`, name: "", hours: [3, 4, 8, 3, 6][rnd(5)], difficulty: (1 + rnd(5)) as Difficulty, status: "todo",
        prereqs: Array.from({ length: i }, (_, j) => `C${j}`).filter(() => rnd(4) === 0), year: 1, semester: 1,
      }));
      if (seed > 60) courses = courses.map((c) => ({ ...c, prereqs: loosen(c.prereqs, rnd) }));
      const maxHours = 8 + rnd(8);
      const r = expectValid(courses, { maxHours });
      const best = bruteForce(courses, maxHours);
      expect(r.proven).toBe(true);
      expect(r.schedule.length, `seed ${seed}`).toBe(best);
      for (const { course, latest } of r.courses) {
        let wait = 0;
        while (wait + 1 < best && bruteForce(courses, maxHours, course.code, wait + 1) === best) wait++;
        let term = r.term;
        for (let i = 0; i < wait; i++) term = nextTerm(term, false);
        expect(latest, `seed ${seed} ${course.code}`).toBe(term);
      }
    }
  });

  it("proves its answer for the real study plan, never later than the quick planner", () => {
    const fresh = freshCourses();
    for (let done = 0; done < fresh.length; done += 3) {
      for (const includeSummer of [false, true]) {
        for (const maxHours of [15, 18, 21]) {
          const courses = fresh.map((c, i) => (i < done ? { ...c, status: "done" as const } : c));
          const settings = { includeSummer, maxHours };
          const r = expectValid(courses, settings);
          expect(r.proven, `${done} ${includeSummer} ${maxHours}`).toBe(true);
          const quick = buildPlan({ courses, pins: {}, settings: { ...DEFAULT_SETTINGS, ...settings, mode: "fast" } }, NOW);
          expect(r.finish).toBeLessThanOrEqual(quick.finish!);
        }
      }
    }
  });

  it("turns into a plan that graduates on the advised date", () => {
    const fresh = freshCourses();
    for (let done = 0; done < fresh.length; done += 2) {
      for (const mode of ["fast", "balanced", "gpa"] as Mode[]) {
        const courses = fresh.map((c, i) => (i < done ? { ...c, status: "done" as const } : c));
        const state = { version: 2 as const, onboarded: true, courses, pins: { TM471B: 6090 }, settings: { ...DEFAULT_SETTINGS, mode } };
        const r = recommend(state, NOW)!;
        const plan = buildPlan(follow(state, r, NOW), NOW);
        expect(plan.finish).toBe(r.finish);
        expect(plan.terms[0].courses.map((c) => c.course.code).sort()).toEqual(r.courses.map((c) => c.course.code).sort());
      }
    }
  });

  it("works out what failing a course costs, as a brute force does", () => {
    for (let seed = 1; seed <= 120; seed++) {
      const rnd = random(seed * 104729);
      let courses: Course[] = Array.from({ length: 4 + rnd(4) }, (_, i) => ({
        code: `C${i}`, name: "", hours: [3, 4, 8, 3, 6][rnd(5)], difficulty: 3, status: "todo",
        prereqs: Array.from({ length: i }, (_, j) => `C${j}`).filter(() => rnd(3) === 0), year: 1, semester: 1,
      }));
      if (seed > 60) courses = courses.map((c) => ({ ...c, prereqs: loosen(c.prereqs, rnd) }));
      const maxHours = 8 + rnd(8);
      const state = { version: 2 as const, onboarded: true, courses, pins: {}, settings: { ...DEFAULT_SETTINGS, maxHours } };
      const plan = buildPlan(state, NOW);
      const terms = (list: Course[], opened?: string) => {
        const codes = new Set(list.map((c) => c.code));
        return list.length ? bruteForce(list.map((c) => ({ ...c, prereqs: c.prereqs.filter((p) => choices(p).every((code) => codes.has(code) && code !== opened)) })), maxHours) : 0;
      };
      plan.terms.forEach((t, i) => {
        const later = plan.terms.slice(i + 1).flatMap((x) => x.courses.map((c) => c.course));
        for (const { course } of t.courses) {
          const r = ifFailed(state, plan, course.code, NOW)!;
          expect(r.proven).toBe(true);
          expect(r.term).toBe(t.term);
          expect(r.low.delay, `seed ${seed} ${course.code}`).toBe(terms([...later, course]) - terms(later));
          expect(r.near.delay, `seed ${seed} ${course.code} near`).toBe(terms([...later, course], course.code) - terms(later));
        }
      });
    }
  });

  it("lists every course held up by a failure, direct ones first", () => {
    const courses = freshCourses().map((c) => ({ ...c, status: c.code === "M110" ? ("registered" as const) : c.year === 1 ? ("done" as const) : c.status }));
    const state = { version: 2 as const, onboarded: true, courses, pins: {}, settings: { ...DEFAULT_SETTINGS, registeredTerm: 6079 } };
    const r = ifFailed(state, buildPlan(state, NOW), "M110", NOW)!;
    const direct = courses.filter((c) => c.prereqs.includes("M110")).map((c) => c.code);
    expect(r.term).toBe(6079);
    expect(r.near.blocked).toEqual([]);
    expect(r.low.finish).toBeGreaterThanOrEqual(r.near.finish);
    expect(r.low.blocked.slice(0, direct.length).map((c) => c.code)).toEqual(direct);
    expect(r.low.blocked.map((c) => c.code)).toContain("TM358");
    // M251 opens them without it.
    for (const free of ["TM351", "TM354", "TM471A", "TM471B"]) expect(r.low.blocked.map((c) => c.code)).not.toContain(free);
    expect(new Set(r.low.blocked).size).toBe(r.low.blocked.length);
    expect(ifFailed(state, buildPlan(state, NOW), "EL111", NOW)).toBeNull();
  });

  it("respects deferred finals and failures from 30, as a brute force does", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const rnd = random(seed * 15485863);
      const n = 5 + rnd(3);
      const exam = 6079 + rnd(3);
      const courses: Course[] = Array.from({ length: n }, (_, i) => ({
        code: `C${i}`, name: "", hours: [3, 4, 8, 3, 6][rnd(5)], difficulty: 3, year: 1, semester: 1,
        status: i === 0 ? "deferred" : i === 1 ? "failed" : "todo",
        ...(i === 0 ? { finalTerm: exam } : i === 1 ? { grade: { letter: "F" as const, numeric: 30 + rnd(20) } } : {}),
        prereqs: Array.from({ length: i }, (_, j) => `C${j}`).filter(() => rnd(3) === 0),
      }));
      const maxHours = 8 + rnd(8);
      const state = { version: 2 as const, onboarded: true, courses, pins: {}, settings: { ...DEFAULT_SETTINGS, maxHours } };
      const terms = [6079, 6081, 6082];
      const free = terms.findIndex((t) => t > exam) + 1;
      const left = courses.slice(1);
      const best = bruteForce(left.map((c) => ({ ...c, prereqs: c.prereqs.filter((p) => p !== "C0" && p !== "C1") })), maxHours, undefined, 1,
        Object.fromEntries(left.filter((c) => c.prereqs.includes("C0")).map((c) => [c.code, free])), [6079, 6081, 6082].map((t) => (t === exam ? courses[0].hours : 0)));
      let last = 6079;
      for (let i = 1; i < best; i++) last = nextTerm(last, false);
      const r = recommend(state, NOW)!;
      expect(r.proven).toBe(true);
      expect(r.finish, `seed ${seed}`).toBe(Math.max(last, exam));
      for (const plan of [buildPlan(state, NOW), buildPlan(follow(state, r, NOW), NOW)]) {
        expect(plan.unplaced).toEqual([]);
        for (const t of plan.terms) for (const { course, missing } of t.courses) {
          expect(missing).toEqual([]);
          expect(course.code).not.toBe("C0");
          expect(t.hours).toBeLessThanOrEqual(t.capacity);
          if (course.prereqs.includes("C0")) expect(t.term).toBeGreaterThan(exam);
        }
      }
      expect(buildPlan(follow(state, r, NOW), NOW).finish).toBe(r.finish);
    }
  });

  it("counts the registered courses as passed and starts after them", () => {
    const courses = freshCourses().map((c) => (c.code === "EL111" ? { ...c, status: "registered" as const } : c));
    const r = run(courses, { registeredTerm: 6079 });
    expect(r.term).toBe(6081);
    expect(r.courses.map((c) => c.course.code)).not.toContain("EL111");
    expect(r.courses.some((c) => c.course.prereqs.includes("EL111"))).toBe(true);
  });

  it("has no advice when nothing is left or courses require each other", () => {
    const courses = freshCourses();
    expect(run(courses.map((c) => ({ ...c, status: "done" as const })))).toBeNull();
    expect(run(courses.map((c) => (c.code === "EL111" ? { ...c, prereqs: ["M110"] } : c)))).toBeNull();
  });
});
