import { EXTRA } from "./catalog";
import type { Course, PlannerState } from "./types";

/**
 * The English placement test puts a new student in one of five levels: EL097, EL098, EL099, EL111 and EL112.
 * The first three prepare for the degree and count in neither its hours nor its GPA. Courses skipped because
 * of the test are recorded as "CR" and stay out of the cumulative average (Examination and Assessment Bylaws,
 * article 11, Egypt edition).
 */
export const ENGLISH = ["EL097", "EL098", "EL099", "EL111", "EL112"] as const;
/** The level reached in the test, 1 to 5, or 6 for a student exempted from all of them. */
export type EnglishLevel = 1 | 2 | 3 | 4 | 5 | 6;
export const LEVELS: EnglishLevel[] = [1, 2, 3, 4, 5, 6];

/** Leaves the degree's hours and GPA alone. */
export const isExtra = (c: Pick<Course, "credit">) => c.credit === "none";
export const isExempt = (c: Pick<Course, "credit">) => c.credit === "exempt";

/**
 * From the level a student starts at up to EL111, English is compulsory and taken term after term with no gap.
 * EL112 can be taken whenever the student likes after that.
 */
const LADDER = new Set<string>(ENGLISH.slice(0, 4));
export const isLadder = (c: Pick<Course, "code">) => LADDER.has(c.code);

/** An exemption ends when the course is graded, or is no longer completed. */
export function checkExempt(course: Course): Course {
  if (!isExempt(course) || (course.status === "done" && !course.grade)) return course;
  const rest = { ...course };
  delete rest.credit;
  return rest;
}

/**
 * Adds the preparatory levels from the student's own up and drops the others. A level already there keeps its status,
 * a new one is completed if the student has since moved on to a course that requires EL099,
 * and EL111 or EL112 with a grade or under way is never turned into an exemption. Undefined means not tested yet.
 */
export function placeInEnglish(s: PlannerState, level: EnglishLevel | undefined): PlannerState {
  const from = level ?? 4;
  const has = new Map(s.courses.map((c) => [c.code, c]));
  const past = s.courses.some((c) => c.prereqs.includes("EL099") && c.status !== "todo" && !isExempt(c));
  const levels = EXTRA.filter((c) => ENGLISH.indexOf(c.code as (typeof ENGLISH)[number]) + 1 >= from)
    .map((c): Course => ({ ...c, status: past ? "done" : "todo", ...has.get(c.code), credit: c.credit }));
  const rest = s.courses.filter((c) => !EXTRA.some((e) => e.code === c.code)).map((c): Course => {
    const at = ENGLISH.indexOf(c.code as (typeof ENGLISH)[number]) + 1;
    if (!at) return c;
    if (at < from) return !c.grade && (c.status === "todo" || c.status === "done") ? { ...c, status: "done", credit: "exempt" } : c;
    if (!isExempt(c)) return c;
    const back: Course = { ...c, status: "todo" };
    delete back.credit;
    return back;
  });
  const courses = [...levels, ...rest];
  const codes = new Set(courses.map((c) => c.code));
  const settings = { ...s.settings, english: level };
  return { ...s, courses, settings, pins: Object.fromEntries(Object.entries(s.pins).filter(([c]) => codes.has(c))) };
}
