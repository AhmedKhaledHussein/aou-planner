import { describe, expect, it } from "vitest";
import { freshCourses, MAJORS, shortCode } from "./catalog";
import { missingPrereqs } from "./planner";
import { asksFor, swap } from "./prereqs";
import { freshState, parseBackup } from "./storage";
import type { Major, PlannerState } from "./types";

type Term = [year: number, semester: number, hours: number, courses: string];
/** The five "2021" plans, copied from the ones the university gives its students. "/" means "or".
 * Theirs have EL099 before MST129, which is left open here on purpose. */
const FIRST: Term[] = [
  [1, 1, 13, "EL111:3<EL099 GR118:3 GT101:3 MST129:4"],
  [1, 2, 14, "AR113:3 EL112:3<EL111 MT131:4<EL111 MT132:4<EL111"],
];
const PLAN: Record<Major, Term[]> = {
  cs: [
    [2, 1, 14, "GB102:3 M110:8<EL111 University_Elective:3"],
    [2, 2, 19, "TM112:8<M110 TM105:4<EL111 TM103:4<EL111 Faculty_Elective:3"],
    [3, 1, 16, "M251:8<TM105 TT284:8<TM112"],
    [3, 2, 20, "M269:8<M110&MT131 TM298:4<TM105&TM103 TM240:4<MT132&TM105 TM260:4<TT284"],
    [4, 1, 20, "TM351:8<M269/M251 TM354:8<M251 TM471A:4<TM354/TM351/TM358"],
    [4, 2, 15, "TM358:8<M269 TM471B:4<TM471A Faculty_Elective_2:3"],
  ],
  ai: [
    [2, 1, 18, "GB102:3 M110:8<EL111 MT141:4<EL111 University_Elective:3"],
    [2, 2, 15, "TM112:8<M110 TM103:4<EL111 Faculty_Elective:3"],
    [3, 1, 16, "M269:8<M110&MT131 TM270:8<TM112&MT141"],
    [3, 2, 20, "TM271:8<MT141&TM270 TM275:4<TM103 TM276:4<TM112 TM260:4<TM271"],
    [4, 1, 20, "TM351:8<M269 TM340:8<TM271 TM471A:4<TM351/TM340/TM341"],
    [4, 2, 15, "TM341:8<TM271 TM471B:4<TM471A Faculty_Elective_2:3"],
  ],
  ds: [
    [2, 1, 14, "GB102:3 M110:8<EL111 University_Elective:3"],
    [2, 2, 20, "TM112:8<M110 M140:8<EL111 TM260:4<M110"],
    [3, 1, 16, "M218:4<M110&MT131 M269:8<M110&MT131 MT248:4<M140"],
    [3, 2, 19, "M238:4<M110 MST224:8<MST129&MT132 MT249:4<MT248 Faculty_Elective:3"],
    [4, 1, 20, "M348:8<MT248 TM351:8<M269 TM471A:4<M348/TM358/TM351"],
    [4, 2, 15, "TM358:8<M269 TM471B:4<TM471A Faculty_Elective_2:3"],
  ],
  // The headings of 2/2 and 3/2 say 20 and 19, but these are the courses under them.
  cyber: [
    [2, 1, 14, "GB102:3 M110:8<EL111 University_Elective:3"],
    [2, 2, 19, "TM112:8<M110 TM129:8<M110 Faculty_Elective:3"],
    [3, 1, 16, "TT284:8<TM112 T216A:8<TM112"],
    [3, 2, 20, "T216B:8<T216A TM256:8<TM129 TM260:4<TM256"],
    [4, 1, 20, "TM311:8<T216B TM359:8<TM256 TM471A:4<TM311/TM359/T318"],
    [4, 2, 15, "T318:8<T216B TM471B:4<TM471A Faculty_Elective_2:3"],
  ],
  web: [
    [2, 1, 14, "GB102:3 M110:8<EL111 University_Elective:3"],
    [2, 2, 19, "TM112:8<M110 TM105:4<EL111 TM103:4<EL111 Faculty_Elective:3"],
    [3, 1, 16, "M251:8<TM105 M252:8<TM112"],
    [3, 2, 20, "TM254:8<M110 TT284:8<TM112 TM260:4<TM254"],
    [4, 1, 20, "TM352:8<TT284/M251 TM354:8<M251 TM471A:4<TM352/TM354/TM356"],
    [4, 2, 15, "TM356:8<TT284 TM471B:4<TM471A Faculty_Elective_2:3"],
  ],
};

describe("study plans", () => {
  it.each(MAJORS)("matches the %s 2021 plan in every term, hour and prerequisite", (major) => {
    const ours = freshCourses(major);
    const plan = [...FIRST, ...PLAN[major]];
    expect(plan.reduce((n, [, , h]) => n + h, 0)).toBe(131);
    expect(ours.length).toBe(plan.flatMap(([, , , row]) => row.split(" ")).length);
    for (const [year, semester, hours, row] of plan) {
      const term = ours.filter((c) => c.year === year && c.semester === semester);
      expect(term.reduce((n, c) => n + c.hours, 0)).toBe(hours);
      expect(term.map((c) => `${c.code.replaceAll(" ", "_")}:${c.hours}${c.prereqs.length ? `<${c.prereqs.join("&").replaceAll("|", "/")}` : ""}`)).toEqual(row.split(" "));
    }
  });
});

describe("a prerequisite with a choice", () => {
  const passed = (...codes: string[]) => freshCourses().map((c) => (codes.includes(c.code) ? { ...c, status: "done" as const } : c));
  const missing = (code: string, courses = freshCourses()) => missingPrereqs(courses.find((c) => c.code === code)!, courses);

  it("is met by any one of its courses", () => {
    expect(missing("TM351")).toEqual(["M269|M251"]);
    for (const one of ["M269", "M251"]) expect(missing("TM351", passed(one))).toEqual([]);
    for (const one of ["TM354", "TM351", "TM358"]) expect(missing("TM471A", passed(one))).toEqual([]);
    // A deleted course leaves the others to choose from.
    expect(missing("TM351", freshCourses().filter((c) => c.code !== "M269"))).toEqual(["M269|M251"]);
  });

  it("reads as a choice and survives renaming and deleting", () => {
    expect([shortCode("M269|M251", "ar"), shortCode("M269|M251", "en")]).toEqual(["M269 أو M251", "M269 or M251"]);
    expect(asksFor(["M269|M251"], "M251")).toBe(true);
    expect(swap(["A", "M269|M251"], "M251", "X")).toEqual(["A", "M269|X"]);
    expect(swap(swap(["A", "M269|M251"], "M251", null), "M269", null)).toEqual(["A"]);
  });
});

describe("a plan saved before the 2021 prerequisites", () => {
  const save = (old: Record<string, string[]>, rules?: 2021) => {
    const s: PlannerState = { ...freshState(), onboarded: true };
    return parseBackup(JSON.stringify({ ...s, settings: { ...s.settings, rules }, courses: s.courses.map((c) => ({ ...c, prereqs: old[c.code] ?? c.prereqs })) }))!;
  };
  const prereqs = (s: PlannerState, code: string) => s.courses.find((c) => c.code === code)!.prereqs;

  it("gets them once, and keeps what the student set", () => {
    const moved = save({ MST129: ["EL099"], TM351: ["M269"], TM471A: ["TM351"] });
    expect(moved.courses).toEqual(freshCourses());
    expect(moved.settings.rules).toBe(2021);
    expect(prereqs(save({ TM351: ["MT131"] }), "TM351")).toEqual(["MT131"]);
    expect(prereqs(save({ MST129: ["EL099"] }, 2021), "MST129")).toEqual(["EL099"]);
  });
});
