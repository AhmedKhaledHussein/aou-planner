import { describe, expect, it } from "vitest";
import { courseName, freshCourses, MAJORS } from "./catalog";
import { choose, electivesFor, isOpenSlot, outsideNeeds, slotOf } from "./electives";
import { LEVELS, placeInEnglish } from "./english";
import { recommend } from "./fastest";
import { gpa, hoursBy } from "./grades";
import { changeMajor } from "./major";
import { buildPlan, externalPrereqs, outcomeOf, withMode } from "./planner";
import { freshState, KEY, load, parseBackup, salvage } from "./storage";
import { pack, unpack } from "./transfer";
import type { Course, Major, Mode, PlannerState } from "./types";

const NOW = new Date("2026-12-25T12:00:00");
const fresh = (major?: Major): PlannerState => (major ? changeMajor(freshState(), major) : freshState());
const edit = (s: PlannerState, code: string, patch: Partial<Course>): PlannerState => ({ ...s, courses: s.courses.map((c) => (c.code === code ? { ...c, ...patch } : c)) });
const get = (s: PlannerState, code: string) => s.courses.find((c) => c.code === code);
const B = { status: "done" as const, grade: { letter: "B" as const } };

/** A CS student with something in every kind of course. */
const student = (): PlannerState => {
  let s: PlannerState = { ...placeInEnglish(fresh("cs"), 3), onboarded: true };
  for (const code of ["EL099", "EL111", "M110", "MT131", "TM105", "TM112", "M251"]) s = edit(s, code, B);
  s = edit(s, "TT284", { status: "registered" });
  s = { ...s, courses: s.courses.map((c) => (c.code === "University Elective" ? { ...choose(c, electivesFor("University Elective")[0]), ...B } : c.code === "Faculty Elective" ? choose(c, electivesFor("Faculty Elective").find((e) => e.code === "TM287")!) : c)) };
  s = { ...s, courses: [...s.courses, { ...freshCourses()[0], code: "MY1", name: "Mine", prereqs: [] }], pins: { TM354: 6084, M269: 6084 } };
  return { ...s, settings: { ...s.settings, registeredTerm: 6078 } };
};

describe("changing major", () => {
  it("gives a new student exactly the major's plan, whichever they looked at before", () => {
    for (const a of MAJORS) for (const b of MAJORS) expect(changeMajor(fresh(a), b)).toEqual({ ...freshState(), courses: freshCourses(b), settings: { ...freshState().settings, major: b } });
  });

  it("keeps shared courses, chosen electives, English levels and added courses, and sets the rest aside", () => {
    const ai = changeMajor(student(), "ai");
    for (const code of ["EL111", "M110", "MT131", "TM112", "EL099", "GR111"]) expect(get(ai, code), code).toMatchObject(B);
    expect(ai.aside!.map((c) => c.code).sort()).toEqual(["M251", "TM105", "TT284"]);
    expect(get(ai, "MY1")).toBeDefined();
    // The one place whose elective needs TM105, which AI does not have.
    expect(get(ai, "TM287")).toBeUndefined();
    expect(ai.courses.filter(isOpenSlot).map((c) => c.code)).toEqual(["Faculty Elective", "Faculty Elective 2"]);
    expect(ai.pins).toEqual({ M269: 6084 });
    expect(ai.settings.registeredTerm).toBeUndefined();
    expect(get(ai, "TM351")!.prereqs).toEqual(["M269"]);
    expect(hoursBy(ai.courses).total).toBe(134);
  });

  it("brings everything back with the earlier major", () => {
    const s = student();
    for (const other of MAJORS) {
      const back = changeMajor(changeMajor(s, other), "cs");
      expect(back.aside).toBeUndefined();
      expect(gpa(back.courses)).toEqual(gpa(s.courses));
      for (const c of s.courses.filter((c) => c.status !== "todo")) expect(get(back, c.code), `${other} ${c.code}`).toEqual(c);
    }
  });

  it("keeps what the student changed by hand in a shared course", () => {
    const s = edit(fresh("cs"), "M269", { name: "Algo", difficulty: 2 });
    expect(get(changeMajor(s, "ds"), "M269")).toMatchObject({ name: "Algo", difficulty: 2, year: 3, semester: 1 });
  });

  it("moves a course typed into an elective place to its own place when it is compulsory", () => {
    const s = fresh("cs");
    s.courses = s.courses.map((c) => (c.code === "Faculty Elective" ? { ...c, ...B, code: "TM276", name: "Methods", slot: "Faculty Elective" } : c));
    const ai = changeMajor(s, "ai");
    expect(get(ai, "TM276")).toMatchObject({ ...B, hours: 4, year: 3 });
    expect(get(ai, "TM276")).not.toHaveProperty("slot");
    expect(ai.courses.map((c) => c.code)).toEqual(freshCourses("ai").map((c) => c.code));
  });

  it("does not keep courses that were only ticked in the setup", () => {
    const s = edit(edit(fresh("cs"), "TM105", { status: "done" }), "M251", B);
    expect(changeMajor(s, "ai").aside!.map((c) => c.code)).toEqual(["M251"]);
  });

  it("survives a backup, a link, a reload and a damaged save", async () => {
    for (const major of MAJORS) {
      const s = changeMajor(student(), major);
      const store = { getItem: (k: string) => (k === KEY ? JSON.stringify(s) : null), setItem: () => {} } as unknown as Storage;
      expect(parseBackup(JSON.stringify(s))).toEqual(s);
      expect(load(store)).toEqual(s);
      expect(await unpack(await pack(s))).toEqual(s);
      expect(salvage({ ...s, settings: { ...s.settings, targetGpa: "x" } })).toMatchObject({ courses: s.courses, settings: { major } });
    }
  });
});

describe("every major", () => {
  it.each(MAJORS)("%s: names every course in Arabic and needs nothing outside its plan but EL099", (major) => {
    const courses = freshCourses(major);
    expect(new Set(courses.map((c) => c.code)).size).toBe(courses.length);
    for (const c of courses) expect(courseName(c, "ar"), c.code).toMatch(/[\u0600-\u06ff]/);
    expect(externalPrereqs(courses)).toEqual(["EL099"]);
  });

  it.each(MAJORS)("%s: every style graduates as early as its hours allow, at every English level", (major) => {
    for (const level of LEVELS) {
      const s = placeInEnglish(fresh(major), level);
      for (const mode of ["fast", "balanced", "gpa"] as Mode[]) {
        const chosen = withMode(s, mode, NOW);
        const plan = buildPlan(chosen, NOW);
        expect(plan.unplaced).toEqual([]);
        for (const t of plan.terms) expect(t.hours).toBeLessThanOrEqual(t.capacity);
        expect(plan.terms.flatMap((t) => t.courses).every((c) => !c.missing.length)).toBe(true);
        expect(recommend(chosen, NOW, false), `${level} ${mode}`).toMatchObject({ finish: outcomeOf(s, mode, NOW)!.finish, proven: true });
      }
    }
  });

  it.each(MAJORS)("%s: offers electives that are not compulsory in it, with some for each place", (major) => {
    const courses = freshCourses(major);
    for (const c of courses.filter(isOpenSlot)) {
      const all = electivesFor(slotOf(c)!);
      for (const e of all) expect(courses.some((x) => x.code === e.code), e.code).toBe(false);
      expect(all.filter((e) => e.listed && !outsideNeeds(e, courses).length).length).toBeGreaterThan(4);
    }
  });
});
