import { describe, expect, it } from "vitest";
import { courseName, freshCourses } from "./catalog";
import { choose, electivesFor, isOpenSlot, slotOf } from "./electives";
import { hoursBy } from "./grades";
import { buildPlan } from "./planner";
import { freshState, parseBackup } from "./storage";
import { pack, unpack } from "./transfer";
import type { ElectiveSlot, PlannerState } from "./types";

const NOW = new Date("2026-10-15T12:00:00");
const SLOTS: ElectiveSlot[] = ["University Elective", "Faculty Elective", "Faculty Elective 2"];
const put = (s: PlannerState, slot: ElectiveSlot, code: string): PlannerState => ({
  ...s, courses: s.courses.map((c) => (slotOf(c) === slot ? choose(c, electivesFor(slot).find((e) => e.code === code)!) : c)),
});

describe("electives", () => {
  it("fills exactly the open places of the study plan", () => {
    const plan = freshCourses();
    expect(plan.filter(isOpenSlot).map((c) => c.code)).toEqual(SLOTS);
    for (const c of plan.filter(isOpenSlot)) expect(choose(c, null)).toEqual(c);
  });

  it("offers real courses that are not already in the plan, and need only courses that are", () => {
    const codes = new Set(freshCourses().map((c) => c.code));
    for (const slot of SLOTS) {
      const all = electivesFor(slot);
      expect(new Set(all.map((e) => e.code)).size).toBe(all.length);
      for (const e of all) {
        expect(codes.has(e.code)).toBe(false);
        for (const p of e.prereqs ?? []) expect(codes.has(p), `${e.code} needs ${p}`).toBe(true);
      }
    }
  });

  it("gives every choice its name, keeps the hours and grade, and can be undone", () => {
    for (const c of freshCourses().filter(isOpenSlot)) {
      const done = { ...c, status: "done" as const, grade: { letter: "B" as const } };
      for (const e of electivesFor(slotOf(c)!)) {
        const chosen = choose(done, e);
        expect([chosen.code, courseName(chosen, "ar"), courseName(chosen, "en"), chosen.hours, chosen.grade]).toEqual([e.code, e.ar, e.name, 3, { letter: "B" }]);
        expect(choose(chosen, null)).toEqual(done);
      }
    }
  });

  it("plans every faculty elective after what it needs, within the 131 hours", () => {
    for (const e of electivesFor("Faculty Elective")) {
      const s = put(freshState(), "Faculty Elective", e.code);
      const plan = buildPlan(s, NOW);
      const term = (code: string) => plan.terms.find((t) => t.courses.some((c) => c.course.code === code))!.term;
      expect(plan.unplaced).toEqual([]);
      expect(hoursBy(s.courses).total).toBe(131);
      for (const p of e.prereqs ?? []) expect(term(e.code)).toBeGreaterThan(term(p));
    }
  });

  it("survives a backup and a link", async () => {
    const s = { ...put(put(freshState(), "University Elective", "GR121"), "Faculty Elective 2", "MT390"), onboarded: true };
    expect(parseBackup(JSON.stringify(s))).toEqual(s);
    expect(await unpack(await pack(s))).toEqual(s);
  });
});
