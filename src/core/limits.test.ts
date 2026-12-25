import { describe, expect, it } from "vitest";
import { freshCourses } from "./catalog";
import { recommend } from "./fastest";
import { belowMinimum, hourLimits, LIMIT, MODE_HOURS } from "./limits";
import { buildPlan } from "./planner";
import { DEFAULT_SETTINGS, freshState, parseBackup } from "./storage";
import { isSummer } from "./terms";
import type { Letter, Mode, Settings } from "./types";

const NOW = new Date(2026, 11, 25);
const graded = (letter: Letter) => freshCourses().map((c) => (["GR118", "GT101", "EL111"].includes(c.code) ? { ...c, status: "done" as const, grade: { letter } } : c));
const settings = { ...DEFAULT_SETTINGS, ...MODE_HOURS.fast, mode: "fast" as const, includeSummer: true };

describe("hour limits", () => {
  it("never goes over the university's limits", () => {
    expect(MODE_HOURS.fast).toEqual({ maxHours: 21, summerMaxHours: 12 });
    const old = { ...freshState(), settings: { ...DEFAULT_SETTINGS, maxHours: 24, summerMaxHours: 18 } };
    expect(parseBackup(JSON.stringify(old))!.settings).toMatchObject({ maxHours: 21, summerMaxHours: 12 });
    const lighter = { ...freshState(), settings: { ...DEFAULT_SETTINGS, maxHours: 15, summerMaxHours: 6 } };
    expect(parseBackup(JSON.stringify(lighter))!.settings).toMatchObject({ maxHours: 15, summerMaxHours: 6 });
  });

  it("keeps the hours older plans were really made with, once", () => {
    const old = (mode: Mode, onboarded = true) => {
      const settings: Partial<Settings> = { ...DEFAULT_SETTINGS, mode, maxHours: 18, summerMaxHours: 8 };
      delete settings.exact;
      return parseBackup(JSON.stringify({ ...freshState(), onboarded, settings }))!;
    };
    expect((["fast", "balanced", "gpa"] as Mode[]).map((m) => old(m).settings.maxHours)).toEqual([18, 16, 12]);
    expect((["fast", "balanced", "gpa"] as Mode[]).map((m) => old(m, false).settings.maxHours)).toEqual([21, 16, 12]);
    const once = old("gpa");
    expect(parseBackup(JSON.stringify(once))).toEqual(once);
  });

  it("holds the next regular term to 16 hours under a 2.00 GPA, and only that one", () => {
    expect([belowMinimum(freshCourses()), belowMinimum(graded("C")), belowMinimum(graded("D"))]).toEqual([false, false, true]);
    for (const letter of ["C", "D"] as Letter[]) {
      const state = { courses: graded(letter), settings, pins: {} };
      const plan = buildPlan(state, NOW);
      const [first, second] = plan.terms.filter((t) => !isSummer(t.term));
      expect([first.capacity, second.capacity]).toEqual([letter === "D" ? LIMIT.lowGpa : 21, 21]);
      for (const t of plan.terms) expect(t.hours).toBeLessThanOrEqual(t.capacity);
      const advice = recommend(state, NOW)!;
      expect(advice.hours).toBeLessThanOrEqual(advice.capacity);
      expect(advice.capacity).toBe(first.capacity);
      expect(advice.proven).toBe(true);
    }
  });

  it("applies the low limit after a summer, and keeps a lighter choice", () => {
    const summer = 2026 * 3 + 2;
    const limit = hourLimits(settings, summer, true);
    expect([summer, summer + 1, summer + 2].map(limit)).toEqual([12, 16, 21]);
    expect(hourLimits({ ...settings, maxHours: 12 }, summer, true)(summer + 1)).toBe(12);
  });
});
