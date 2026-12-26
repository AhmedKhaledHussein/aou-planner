import { describe, expect, it } from "vitest";
import { freshCourses, V1_DEFAULT_DONE } from "./catalog";
import { placeInEnglish } from "./english";
import { recommend } from "./fastest";
import { classify, failsOf, forecast, gpa, letterFor, neededFor, parseGrade, projectGpa, withFails } from "./grades";
import { buildPlan, missingPrereqs, outcomeOf, termsWithExams, withMode, type Plan } from "./planner";
import { choices } from "./prereqs";
import { DEFAULT_SETTINGS, freshState, fromV1, KEY, load, parseBackup } from "./storage";
import { deferredExamTerms, nextExamTerm, termAt, termLabel } from "./terms";
import { withGrade } from "./store";
import type { Course, Mode, PlannerState, Settings, Letter } from "./types";

const NOW = new Date(2026, 11, 25);
const SPRING_27 = 2026 * 3 + 1;

const withDone = (codes: string[]) =>
  freshCourses().map((c) => (codes.includes(c.code) ? { ...c, status: "done" as const } : c));
const plan = (courses: Course[], settings: Partial<Settings> = {}, pins: PlannerState["pins"] = {}) =>
  buildPlan({ courses, settings: { ...DEFAULT_SETTINGS, ...settings }, pins }, NOW);
const where = (p: Plan, code: string) => p.terms.find((t) => t.courses.some((c) => c.course.code === code))?.term;
const placed = (p: Plan) => p.terms.flatMap((t) => t.courses.map((c) => c.course.code));

function expectValid(p: Plan, courses: Course[]) {
  const ahead = courses.filter((c) => c.status !== "done").map((c) => c.code);
  expect(placed(p).sort()).toEqual(ahead.sort());
  expect(p.unplaced).toEqual([]);
  for (const t of p.terms) {
    expect(t.hours).toBeLessThanOrEqual(t.capacity);
    for (const { course, missing } of t.courses) {
      expect(missing).toEqual([]);
      for (const pre of course.prereqs) {
        const known = choices(pre).filter((code) => courses.some((c) => c.code === code));
        const met = (code: string) => (where(p, code) ?? -1) < t.term;
        if (known.length) expect(known.some(met)).toBe(true);
      }
    }
  }
}

describe("planner", () => {
  const starts = { "new student": [] as string[], "after 11 courses": V1_DEFAULT_DONE };
  for (const [name, done] of Object.entries(starts)) {
    for (const mode of ["fast", "balanced", "gpa"] as Mode[]) {
      for (const includeSummer of [false, true]) {
        it(`places every remaining course: ${name}, ${mode}, summer ${includeSummer}`, () => {
          const courses = withDone(done);
          expectValid(plan(courses, { mode, includeSummer }), courses);
        });
      }
    }
  }

  it("graduates no later in faster modes", () => {
    for (const done of Object.values(starts)) {
      const [fast, balanced, high] = (["fast", "balanced", "gpa"] as Mode[]).map((mode) => plan(withDone(done), { mode }).finish!);
      expect(fast).toBeLessThanOrEqual(balanced);
      expect(balanced).toBeLessThanOrEqual(high);
    }
  });

  it("makes each style its own plan: fewer hours a term, and a later graduation", () => {
    const students = [...Object.values(starts).map((done) => ({ ...freshState(), courses: withDone(done) })), ...([1, 2, 3] as const).map((l) => placeInEnglish(freshState(), l))];
    for (const student of students) {
      for (const includeSummer of [false, true]) {
        const base = { ...student, settings: { ...student.settings, includeSummer } };
        const outcomes = (["fast", "balanced", "gpa"] as Mode[]).map((mode) => {
          const chosen = withMode(base, mode, NOW);
          for (const t of buildPlan(chosen, NOW).terms) expect(t.hours).toBeLessThanOrEqual(t.capacity);
          const outcome = outcomeOf(base, mode, NOW)!;
          // No schedule within those hours graduates sooner, so even a short last term is needed.
          expect(recommend(chosen, NOW, false)).toMatchObject({ finish: outcome.finish, proven: true });
          return outcome;
        });
        expect(outcomes.map((o) => o.hours)).toEqual([21, 16, 12]);
        expect(outcomes[0].finish).toBeLessThan(outcomes[1].finish);
        expect(outcomes[1].finish).toBeLessThan(outcomes[2].finish);
      }
    }
  });

  it("keeps hours the student changed until another style is chosen", () => {
    const base = { ...freshState(), settings: { ...DEFAULT_SETTINGS, maxHours: 14 } };
    expect(outcomeOf(base, "balanced", NOW)!.hours).toBe(14);
    expect(withMode(base, "gpa", NOW).settings).toMatchObject({ mode: "gpa", maxHours: 12, summerMaxHours: 4 });
  });

  it("keeps a balanced plan to two hard courses a term", () => {
    for (const done of Object.values(starts)) {
      for (const t of plan(withDone(done), { mode: "balanced" }).terms) {
        expect(t.courses.filter((c) => c.course.difficulty >= 4).length).toBeLessThanOrEqual(2);
      }
    }
  });

  it("lets go of a plan that is fixed from end to end when the style changes, but not of a few fixed courses", () => {
    const base = { courses: freshCourses(), pins: {}, settings: { ...DEFAULT_SETTINGS, mode: "fast" as const } };
    const all = Object.fromEntries(buildPlan(base, NOW).terms.flatMap((t) => t.courses.map((c) => [c.course.code, t.term])));
    expect(withMode({ ...base, pins: all }, "gpa", NOW).pins).toEqual({});
    expect(withMode({ ...base, pins: all }, "fast", NOW).pins).toEqual(all);
    const one = { GT101: all.GT101 };
    expect(withMode({ ...base, pins: one }, "gpa", NOW).pins).toEqual(one);
  });

  it("does not put more than one hard course in a high-GPA term", () => {
    for (const t of plan(freshCourses(), { mode: "gpa" }).terms) {
      expect(t.courses.filter((c) => c.course.difficulty >= 4).length).toBeLessThanOrEqual(1);
    }
  });

  it("starts after the registered term, whose courses unlock the next ones", () => {
    const courses = withDone(V1_DEFAULT_DONE).map((c) => (c.code === "TM112" ? { ...c, status: "registered" as const } : c));
    const p = plan(courses, { registeredTerm: SPRING_27 });
    expect(p.terms[0]).toMatchObject({ term: SPRING_27, registered: true });
    expect(p.start).toBe(2027 * 3);
    expect(where(p, "TT284")!).toBeGreaterThan(SPRING_27);
    expectValid(p, courses);
  });

  it("keeps a pinned course where it was put and moves its dependents after it", () => {
    const courses = withDone(V1_DEFAULT_DONE);
    const pin = 2028 * 3;
    const p = plan(courses, {}, { M269: pin });
    expect(where(p, "M269")).toBe(pin);
    expect(where(p, "TM358")!).toBeGreaterThan(pin);
    // M251 is enough for this one.
    expect(where(p, "TM351")!).toBeLessThanOrEqual(pin);
    expectValid(p, courses);
  });

  it("flags a course pinned before its prerequisite", () => {
    const p = plan(withDone(V1_DEFAULT_DONE), {}, { TM351: SPRING_27 });
    expect(p.terms[0].courses.find((c) => c.course.code === "TM351")!.missing).toEqual(["M269|M251"]);
  });

  it("ignores pins to terms that have passed", () => {
    const courses = withDone(V1_DEFAULT_DONE);
    expectValid(plan(courses, {}, { TM112: 2020 * 3 }), courses);
  });

  it("reports courses that require each other instead of looping", () => {
    const courses = freshCourses().map((c) => (c.code === "GR118" ? { ...c, prereqs: ["GT101"] } : c.code === "GT101" ? { ...c, prereqs: ["GR118"] } : c));
    const p = plan(courses);
    expect(p.unplaced.map((c) => c.code).sort()).toEqual(["GR118", "GT101"]);
    expect(p.finish).toBeNull();
  });

  it("schedules failed and withdrawn courses again", () => {
    const courses = withDone(V1_DEFAULT_DONE).map((c) => c.code === "M110" ? { ...c, status: "failed" as const } : c.code === "TM105" ? { ...c, status: "withdrawn" as const } : c);
    expectValid(plan(courses), courses);
  });

  it("opens the next courses after a failure from 30, which still has to be retaken", () => {
    const failing = (numeric?: number) => withDone(["EL111"]).map((c) => (c.code === "M110" ? withGrade(c, { letter: "F", numeric }) : c));
    const blocked = (courses: Course[]) => missingPrereqs(courses.find((c) => c.code === "TM112")!, courses).includes("M110");
    expect(withGrade({ ...freshCourses()[0], status: "deferred", finalTerm: SPRING_27 }, { letter: "F", numeric: 35 })).not.toHaveProperty("finalTerm");
    expect(blocked(failing(30))).toBe(false);
    expect(blocked(failing(29))).toBe(true);
    expect(blocked(failing())).toBe(true);
    expect(placed(plan(failing(30)))).toContain("M110");
  });

  it("holds the next courses until a deferred final is sat, without planning the course again", () => {
    const deferred = (finalTerm: number) => withDone(["EL111"]).map((c) => (c.code === "M110" ? { ...c, status: "deferred" as const, finalTerm } : c));
    const p = plan(deferred(SPRING_27 + 1));
    expect(placed(p)).not.toContain("M110");
    expect(where(p, "TM112")!).toBeGreaterThan(SPRING_27 + 1);
    const only = freshCourses().map((c) => ({ ...c, status: c.code === "TM471B" ? ("deferred" as const) : ("done" as const), finalTerm: SPRING_27 + 1 }));
    expect(plan(only)).toMatchObject({ terms: [], finish: SPRING_27 + 1 });
  });

  it("shows a deferred final in its own term, even a summer without courses", () => {
    const deferred = (finalTerm: number) => freshCourses().map((c) => (c.code === "GT101" ? { ...c, status: "deferred" as const, finalTerm } : c));
    const summer = termsWithExams(plan(deferred(SPRING_27 + 1)), deferred(SPRING_27 + 1));
    expect(summer.map((t) => t.term).slice(0, 3)).toEqual([SPRING_27, SPRING_27 + 1, SPRING_27 + 2]);
    expect(summer[1]).toMatchObject({ courses: [], hours: 3, exams: [{ code: "GT101" }] });
    const regular = termsWithExams(plan(deferred(SPRING_27)), deferred(SPRING_27));
    expect(regular[0].exams.map((c) => c.code)).toEqual(["GT101"]);
    expect(regular[0].courses.length).toBeGreaterThan(0);
    expect(regular.slice(1).every((t) => !t.exams.length)).toBe(true);
  });

  it("counts a deferred course in the hours of its exam term, and leaves that much less room", () => {
    const deferred = withDone(["EL111"]).map((c) => (c.code === "TM112" ? { ...c, status: "deferred" as const, finalTerm: SPRING_27 } : c));
    for (const mode of ["fast", "balanced", "gpa"] as Mode[]) {
      const p = buildPlan(withMode({ ...freshState(), courses: deferred }, mode, NOW), NOW);
      const own = (t: (typeof p.terms)[number]) => t.courses.reduce((n, c) => n + c.course.hours, 0);
      expect(p.terms[0]).toMatchObject({ term: SPRING_27, hours: own(p.terms[0]) + 8 });
      for (const t of p.terms) expect(t.hours).toBeLessThanOrEqual(t.capacity);
      expect(p.terms.slice(1).every((t) => t.hours === own(t))).toBe(true);
    }
    // Registered now, with the final of an earlier course in the same term.
    const now = deferred.map((c) => (c.code === "TM112" ? { ...c, finalTerm: SPRING_27 - 1 } : c.code === "MT131" ? { ...c, status: "registered" as const } : c));
    expect(plan(now).terms[0]).toMatchObject({ registered: true, hours: 12 });
  });

  it("has nothing to plan after the last course", () => {
    expect(plan(freshCourses().map((c) => ({ ...c, status: "done" as const })))).toMatchObject({ terms: [], finish: null });
  });
});

describe("terms", () => {
  it("offers summer or fall for a final deferred in spring, else the next term", () => {
    expect(deferredExamTerms(SPRING_27)).toEqual([SPRING_27 + 1, SPRING_27 + 2]);
    expect(deferredExamTerms(SPRING_27 - 1)).toEqual([SPRING_27]);
    expect(deferredExamTerms(SPRING_27 + 1)).toEqual([SPRING_27 + 2]);
  });

  it("moves a deferred final to the very next term, summer or not", () => {
    expect([SPRING_27 - 1, SPRING_27, SPRING_27 + 1].map((t) => nextExamTerm(t, t))).toEqual([SPRING_27, SPRING_27 + 1, SPRING_27 + 2]);
    expect(nextExamTerm(SPRING_27 - 2, SPRING_27)).toBe(SPRING_27);
  });

  it("maps dates to terms and names them", () => {
    expect(termLabel(termAt(NOW), "en")).toBe("Fall 2026");
    expect(termLabel(termAt(new Date(2027, 0, 10)), "en")).toBe("Fall 2026");
    expect(termLabel(termAt(new Date(2027, 2, 1)), "en")).toBe("Spring 2027");
    expect(termLabel(termAt(NOW), "ar")).toBe("الترم الأول 2026/27");
    expect(termLabel(termAt(new Date(2027, 2, 1)), "ar")).toBe("الترم التاني 2026/27");
    expect(termLabel(termAt(new Date(2027, 6, 1)), "ar")).toBe("الترم الصيفي 2026/27");
  });
});

describe("grades", () => {
  const graded = (hours: number, letter: Letter, status: Course["status"] = "done"): Course => ({
    ...freshCourses()[0], code: `${hours}${letter}${status}`, hours, status, grade: { letter },
  });

  it("leaves no gaps between grades or classifications", () => {
    expect(letterFor(89.5)).toBe("B+");
    for (let n = 50; n <= 100; n += 0.1) expect(letterFor(n)).not.toBe("F");
    for (let g = 2; g <= 4; g += 0.001) expect(classify(g)).not.toBe("belowMinimum");
    expect(classify(3.665)).not.toBe("belowMinimum");
  });

  it("matches the university's published scales at both ends of every range", () => {
    const marks: [Letter, number, number, number][] = [
      ["A", 100, 90, 4], ["B+", 89, 82, 3.5], ["B", 81, 74, 3], ["C+", 73, 66, 2.5], ["C", 65, 58, 2], ["D", 57, 50, 1.5], ["F", 49, 0, 0],
    ];
    for (const [letter, top, bottom, points] of marks) {
      expect([letterFor(top), letterFor(bottom)]).toEqual([letter, letter]);
      expect(gpa([graded(4, letter, letter === "F" ? "failed" : "done")]).cgpa).toBe(points);
    }
    const classes = [["excellent", 4, 3.67], ["veryGood", 3.66, 3], ["good", 2.99, 2.33], ["fair", 2.32, 2], ["belowMinimum", 1.99, 0]] as const;
    for (const [name, top, bottom] of classes) expect([classify(top), classify(bottom)]).toEqual([name, name]);
  });

  it("does not report a GPA without grades", () => {
    expect(gpa(withDone(V1_DEFAULT_DONE))).toMatchObject({ cgpa: null, missing: 11 });
  });

  it("weights by hours and counts failures as zero", () => {
    expect(gpa([graded(8, "A"), graded(4, "C")]).cgpa).toBe(3.33);
    expect(gpa([graded(4, "A"), graded(4, "F", "failed")]).cgpa).toBe(2);
  });

  it("matches the worked examples in the AOU guide", () => {
    // 8h A, 4h B+, 3h F = 46 points over 15 hours; then 90 points over 52 hours.
    expect(gpa([graded(8, "A"), graded(4, "B+"), graded(3, "F", "failed")]).cgpa).toBe(3.07);
    expect(gpa([graded(24, "B"), graded(12, "D"), graded(16, "F", "failed")]).cgpa).toBe(1.73);
  });

  it("rounds an exact half up", () => {
    expect(gpa([graded(54, "C+"), graded(63, "C"), graded(3, "F", "failed")]).cgpa).toBe(2.18); // 2.175
    expect(classify(3.665)).toBe("excellent");
  });

  it("keeps a failure in the GPA until its retake is graded", () => {
    const retaking = [graded(4, "A"), graded(4, "F", "registered")];
    expect(gpa(retaking).cgpa).toBe(2);
    expect(gpa([graded(4, "A"), graded(4, "F", "withdrawn")]).cgpa).toBe(2);
    expect(gpa([retaking[0], withGrade(retaking[1], { letter: "B" })]).cgpa).toBe(3.5);
  });

  it("passes at 50 of 100, and a passed retake removes the F completely", () => {
    const mark = (n: string) => parseGrade(n)!;
    expect(mark("49")).toEqual({ numeric: 49, letter: "F" });
    expect(mark("50")).toEqual({ numeric: 50, letter: "D" });
    const other = graded(4, "A");
    const failed = withGrade(graded(8, "A"), mark("49"));
    expect(failed.status).toBe("failed");
    expect(gpa([other, failed])).toMatchObject({ cgpa: 1.33, hours: 12 });
    const failedAgain = withGrade({ ...failed, status: "registered" }, mark("30"));
    expect(gpa([other, failedAgain])).toMatchObject({ cgpa: 1.33, hours: 12 });
    const passed = withGrade({ ...failedAgain, status: "registered" }, mark("75"));
    expect(passed.status).toBe("done");
    expect(gpa([other, passed])).toEqual(gpa([other, { ...graded(8, "B"), grade: mark("75") }]));
    expect(gpa([other, passed])).toMatchObject({ cgpa: 3.33, hours: 12 });
  });

  it("remembers how often a course was failed, without counting it twice", () => {
    const F = { letter: "F" as const };
    const other = graded(4, "A");
    const once = withGrade({ ...graded(8, "A"), status: "registered", grade: undefined }, F);
    expect([failsOf(once), once.fails]).toEqual([1, undefined]);
    expect(failsOf(withGrade(once, parseGrade("40")!))).toBe(1); // only the mark is corrected
    const twice = withGrade({ ...once, status: "registered" }, F);
    expect(failsOf(twice)).toBe(2);
    expect(gpa([other, twice])).toEqual(gpa([other, once]));
    const passed = withGrade({ ...twice, status: "deferred" }, { letter: "B" });
    expect(passed).toMatchObject({ status: "done", fails: 2 });
    expect(gpa([other, passed])).toEqual(gpa([other, graded(8, "B")]));
    expect(withFails(passed, 0)).not.toHaveProperty("fails");
    // Told afterwards, for a course under way: the failure stands until it is passed.
    const now = { ...graded(8, "A", "registered"), grade: undefined };
    expect(gpa([other, withFails(now, 3)])).toMatchObject({ cgpa: 1.33, hours: 12 });
    expect(withFails(withFails(now, 3), 0).grade).toBeUndefined();
    expect(failsOf(withFails(once, 0))).toBe(1);
    expect(failsOf(withFails({ ...twice, status: "todo" }, 2))).toBe(0);
  });

  it("forecasts the GPA after this term and at graduation", () => {
    const c = (code: string, hours: number, status: Course["status"], letter?: "A" | "B" | "C" | "F"): Course => ({ ...graded(hours, letter ?? "A"), code, status, grade: letter && { letter } });
    const all = [c("done", 8, "done", "B"), c("now", 4, "registered"), c("again", 4, "registered", "F"), c("later", 8, "todo")];
    const term = ["now", "again"];
    expect(gpa(all).cgpa).toBe(2);
    expect(forecast(all, term, {}, null)).toEqual({ term: null, after: null, final: 3, best: 3.67 });
    // The other failure still stands after the term until it has a guess too.
    expect(forecast(all, term, { now: "A" }, null)).toMatchObject({ term: 4, after: 2.5 });
    expect(forecast(all, term, { now: "A", again: "C" }, null)).toEqual({ term: 3, after: 3, final: 3, best: 3.33 });
    expect(forecast(all, term, { now: "A", again: "C" }, "A").final).toBe(3.33);
    // A guess for a later course changes graduation only, and one for a finished course nothing.
    expect(forecast(all, term, { now: "A", again: "C", later: "C", done: "A" }, "A")).toMatchObject({ after: 3, final: 2.67 });
    expect(forecast([c("a", 4, "todo")], [], {}, null)).toMatchObject({ final: null, best: 4 });
    expect(forecast([c("a", 4, "todo")], [], {}, "B").final).toBe(3);
  });

  it("replaces a failure when projecting its retake", () => {
    expect(projectGpa([graded(4, "A"), graded(4, "F", "failed")], { "4Ffailed": "A" })).toBe(4);
  });

  it("works out the average needed for a target", () => {
    const ahead = { ...graded(4, "A"), code: "x", status: "todo" as const, grade: undefined };
    expect(neededFor([graded(4, "C"), ahead], 3)).toEqual({ kind: "needed", average: 4, letter: "A" });
    expect(neededFor([graded(8, "C"), ahead], 3.5)).toEqual({ kind: "impossible", best: 2.67 });
    expect(neededFor([graded(4, "A"), ahead], 2)).toEqual({ kind: "secured" });
  });

  it("reads marks, letters and Arabic digits", () => {
    expect(parseGrade("٨٥")).toEqual({ numeric: 85, letter: "B+" });
    expect(parseGrade(" b+ ")).toEqual({ letter: "B+" });
    for (const bad of ["", "101", "-5", "E", "1e2"]) expect(parseGrade(bad)).toBeNull();
  });
});

describe("storage", () => {
  const v1 = (code: string, status: string, extra = {}) => ({ code, name: code, hours: 3, difficulty: "Hard", status, prerequisites: [], year: 1, semester: 1, ...extra });
  const v1Defaults = freshCourses().map((c) => v1(c.code, V1_DEFAULT_DONE.includes(c.code) ? "Completed" : "Not Started"));
  const memory = (entries: Record<string, string>) => {
    const m = new Map(Object.entries(entries));
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m } as unknown as Storage & { m: Map<string, string> };
  };

  it("migrates the first version's courses, grades and settings", () => {
    const store = memory({
      "aou-planner-courses": JSON.stringify([
        v1("M110", "Completed", { aouNumericGrade: 85, aouLetterGrade: "B+" }),
        v1("X1", "Completed", { aouNumericGrade: 40 }),
        v1("X2", "Dropped"),
        v1("X3", "Completed", { gpaValue: 3 }),
      ]),
      "aou-planner-roadmap": JSON.stringify({ mode: "high-gpa", maxCredits: 15, includeSummer: true, targetGPA: 3.5 }),
    });
    const s = load(store);
    expect(s.onboarded).toBe(true);
    // Its limit was 15, but the mode filled two thirds of it.
    expect(s.settings).toMatchObject({ mode: "gpa", maxHours: 10, includeSummer: true, targetGpa: 3.5 });
    expect(s.courses.map((c) => [c.status, c.grade?.letter])).toEqual([["done", "B+"], ["failed", "F"], ["withdrawn", undefined], ["done", "B"]]);
    expect(store.m.has("aou-planner-courses")).toBe(true);
  });

  it("asks visitors who only have the old sample data to set up, keeping their ticks", () => {
    const s = fromV1(v1Defaults)!;
    expect(s.onboarded).toBe(false);
    expect(s.courses.filter((c) => c.status === "done")).toHaveLength(11);
  });

  it("keeps a deferred final through a backup", () => {
    const state = { ...freshState(), courses: freshCourses().map((c, i) => (i ? c : { ...c, status: "deferred" as const, finalTerm: 6080 })) };
    expect(parseBackup(JSON.stringify(state))).toEqual(state);
  });

  it("round-trips a backup and rejects damaged ones", () => {
    const state = { ...freshState(), onboarded: true, pins: { TM112: SPRING_27 } };
    expect(parseBackup(JSON.stringify(state))).toEqual(state);
    expect(parseBackup("nope")).toBeNull();
    expect(parseBackup('{"a":1}')).toBeNull();
    expect(parseBackup(JSON.stringify({ ...state, courses: [state.courses[0], state.courses[0]] }))).toBeNull();
    expect(parseBackup(JSON.stringify({ courses: v1Defaults }))?.courses).toHaveLength(27);
  });

  it("sets unreadable data aside instead of overwriting it", () => {
    const store = memory({ [KEY]: "{broken" });
    expect(load(store).onboarded).toBe(false);
    expect(store.m.get(`${KEY}-unreadable`)).toBe("{broken");
  });
});
