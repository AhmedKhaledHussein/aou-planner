import { gpa } from "./grades";
import { isSummer, type TermIndex } from "./terms";
import type { Course, Settings } from "./types";

/**
 * Most credit hours a student may register for. Regular terms: AOU Egypt "Study Load" page and article 8 of
 * the Bachelor Degree Award Requirements Bylaws (2018). Summer: article 5 of the Summer Semester Bylaws (2024).
 */
export const LIMIT = {
  regular: 21,
  summer: 12,
  /** With a cumulative GPA below 2.00. */
  lowGpa: 16,
  /** In the term a student graduates in, and only if the university approves. */
  graduating: { regular: 24, summer: 16 },
};

export const belowMinimum = (courses: Course[]) => (gpa(courses).cgpa ?? 4) < 2;

export const officialLimit = (term: TermIndex, low: boolean) => (isSummer(term) ? LIMIT.summer : low ? LIMIT.lowGpa : LIMIT.regular);

/**
 * Hours each term of a plan from `start` can hold: the student's own choice within the university's limit.
 * A low GPA is only known to hold for the first regular term. After it there will be new grades.
 */
export function hourLimits(settings: Settings, start: TermIndex, low: boolean) {
  const first = isSummer(start) ? start + 1 : start;
  return (t: TermIndex) => Math.min(isSummer(t) ? settings.summerMaxHours : settings.maxHours, officialLimit(t, low && t === first));
}
