import { describe, expect, it } from "vitest";
import { ENGLISH, isExtra, LEVELS, placeInEnglish } from "./english";
import { recommend } from "./fastest";
import { gpa, hoursBy, neededFor, projectGpa } from "./grades";
import { buildPlan, missingPrereqs, withMode } from "./planner";
import { freshState, KEY, load, parseBackup, salvage } from "./storage";
import { withGrade } from "./store";
import { pack, unpack } from "./transfer";
import type { Course, PlannerState } from "./types";

const NOW = new Date("2026-10-15T12:00:00");
const edit = (s: PlannerState, code: string, patch: Partial<Course>): PlannerState => ({ ...s, courses: s.courses.map((c) => (c.code === code ? { ...c, ...patch } : c)) });
const get = (s: PlannerState, code: string) => s.courses.find((c) => c.code === code);

describe("English placement", () => {
  it("adds only the levels still to take, whatever the order of changes", () => {
    let s = freshState();
    for (const level of [...LEVELS, ...LEVELS].reverse()) {
      s = placeInEnglish(s, level);
      expect(s.courses.filter(isExtra).map((c) => c.code)).toEqual(ENGLISH.slice(0, 3).slice(level - 1));
      expect(ENGLISH.slice(3).map((c) => get(s, c)!.credit === "exempt")).toEqual([level > 4, level > 5]);
      expect(hoursBy(s.courses).total).toBe(131);
    }
    expect(placeInEnglish(s, undefined).courses).toEqual(freshState().courses);
  });

  it("keeps preparatory levels out of the hours and the GPA, passed or failed", () => {
    const base = edit(freshState(), "GR118", { status: "done", grade: { letter: "B" } });
    let s = placeInEnglish(base, 1);
    s = edit(s, "EL097", { status: "done" });
    s = edit(s, "EL098", { status: "failed", grade: { letter: "F" } });
    expect(gpa(s.courses)).toEqual(gpa(base.courses));
    expect(hoursBy(s.courses)).toEqual(hoursBy(base.courses));
    expect(neededFor(s.courses, 3)).toEqual(neededFor(base.courses, 3));
    expect(projectGpa(s.courses, { EL099: "A" })).toBe(gpa(base.courses).cgpa);
  });

  it("counts an exempted course's hours but no grade, until it is graded", () => {
    const s = placeInEnglish(freshState(), 5);
    expect(hoursBy(s.courses).done).toBe(3);
    expect(gpa(s.courses)).toEqual({ cgpa: null, points: 0, hours: 0, missing: 0 });
    expect(withGrade(get(s, "EL111")!, { letter: "A" }).credit).toBeUndefined();
  });

  it("never turns a graded or registered course into an exemption", () => {
    let s = edit(freshState(), "EL111", { status: "done", grade: { letter: "A" } });
    s = edit(s, "EL112", { status: "registered" });
    expect(placeInEnglish(s, 6).courses).toEqual(s.courses);
  });

  it("schedules each level before the next, and still finds a proven fastest plan", () => {
    const s = placeInEnglish(freshState(), 1);
    const plan = buildPlan(s, NOW);
    const term = (code: string) => plan.terms.find((t) => t.courses.some((c) => c.course.code === code))!.term;
    expect(plan.unplaced).toEqual([]);
    expect(term("EL097")).toBe(plan.terms[0].term);
    for (let i = 1; i < ENGLISH.length; i++) expect(term(ENGLISH[i])).toBeGreaterThan(term(ENGLISH[i - 1]));
    expect(recommend(s, NOW)!.proven).toBe(true);
  });

  it("treats the levels as passed for a student already beyond them", () => {
    const s = placeInEnglish(edit(freshState(), "EL111", { status: "registered" }), 1);
    expect(s.courses.filter(isExtra).map((c) => c.status)).toEqual(["done", "done", "done"]);
  });

  it("survives a link to another device", async () => {
    for (const level of LEVELS) {
      const s = { ...placeInEnglish(freshState(), level), onboarded: true };
      expect(await unpack(await pack(s))).toEqual(JSON.parse(JSON.stringify(s)));
    }
  });
});

describe("English levels", () => {
  const spots = (s: PlannerState, level: number) => {
    const { terms } = buildPlan(s, NOW);
    return ENGLISH.slice(level - 1, 4).map((e) => terms.findIndex((t) => t.courses.some((c) => c.course.code === e)));
  };

  it("follow one another up to EL111 with no term skipped, in every style, with or without summers", () => {
    for (const level of [1, 2, 3, 4] as const) {
      for (const includeSummer of [false, true]) {
        for (const mode of ["fast", "balanced", "gpa"] as const) {
          const placed = placeInEnglish(freshState(), level);
          const s = withMode({ ...placed, settings: { ...placed.settings, includeSummer } }, mode, NOW);
          expect(spots(s, level)).toEqual(ENGLISH.slice(level - 1, 4).map((_, i) => i));
          const advice = recommend(s, NOW, false)!;
          expect(advice).toMatchObject({ finish: buildPlan(s, NOW).finish, proven: true });
          ENGLISH.slice(level - 1, 4).forEach((e, i) => expect(advice.schedule[i].codes).toContain(e));
        }
      }
    }
  });

  it("cannot be put off, except EL112", () => {
    const s = placeInEnglish(freshState(), 3);
    const late = 2028 * 3;
    const moved = { ...s, pins: { EL099: late, EL111: late, EL112: late } };
    expect(spots(moved, 3)).toEqual([0, 1]);
    expect(buildPlan(moved, NOW).terms.find((t) => t.term === late)!.courses.map((c) => c.course.code)).toContain("EL112");
  });
});

describe("MST129", () => {
  it("is open from the first term at every English level, in new and saved plans", () => {
    for (const level of LEVELS) {
      const s = placeInEnglish(freshState(), level);
      const old = edit({ ...s, onboarded: true }, "MST129", { prereqs: ["EL099"] });
      for (const state of [s, parseBackup(JSON.stringify(old))!]) {
        expect(missingPrereqs(get(state, "MST129")!, state.courses)).toEqual([]);
      }
    }
  });

  it("keeps prerequisites the student set", () => {
    const own = edit(freshState(), "MST129", { prereqs: ["MT132"] });
    expect(get(parseBackup(JSON.stringify(own))!, "MST129")!.prereqs).toEqual(["MT132"]);
  });
});

describe("a damaged save", () => {
  const good = () => ({ ...edit(freshState(), "GR118", { status: "done", grade: { letter: "B", numeric: 78 } }), onboarded: true, pins: { TM351: 6084 } });

  it("loses only the damaged value", () => {
    const bad = JSON.parse(JSON.stringify(good()));
    bad.courses[0].hours = 3.5;
    bad.courses[2].status = "???";
    bad.courses.push({ nothing: true }, bad.courses[1]);
    bad.settings.maxHours = 900;
    bad.pins.M110 = "soon";
    expect(salvage(bad)).toEqual(good());
  });

  it("is rescued when the site opens, and kept aside as it was", () => {
    const raw = JSON.stringify({ ...good(), settings: null });
    const box = new Map([[KEY, raw]]);
    const store = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v) } as unknown as Storage;
    expect(load(store).courses).toEqual(good().courses);
    expect(box.get(`${KEY}-unreadable`)).toBe(raw);
  });

  it("is not made up from something else", () => {
    for (const x of [null, 5, "x", {}, { courses: [] }, { courses: "x" }]) expect(salvage(x)).toBeNull();
  });
});
