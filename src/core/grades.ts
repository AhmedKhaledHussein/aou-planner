import { isExempt, isExtra } from "./english";
import type { Course, Grade, Letter } from "./types";

/**
 * Points, failures, rounding and classes follow the AOU Bachelor Degree Award
 * Requirements Bylaws (articles 19, 20, 23 and 29 of the Egypt edition, 2018).
 * The mark ranges and classes match the university's "Undergraduate Level" AOU and GPA scales.
 * A mark is out of 100 over the TMA, midterm and final together, and 50 passes.
 */
export const SCALE: { letter: Letter; min: number; points: number }[] = [
  { letter: "A", min: 90, points: 4 },
  { letter: "B+", min: 82, points: 3.5 },
  { letter: "B", min: 74, points: 3 },
  { letter: "C+", min: 66, points: 2.5 },
  { letter: "C", min: 58, points: 2 },
  { letter: "D", min: 50, points: 1.5 },
  { letter: "F", min: 0, points: 0 },
];

export type Classification = "excellent" | "veryGood" | "good" | "fair" | "belowMinimum";

const CLASSES: { id: Classification; min: number }[] = [
  { id: "excellent", min: 3.67 },
  { id: "veryGood", min: 3 },
  { id: "good", min: 2.33 },
  { id: "fair", min: 2 },
  { id: "belowMinimum", min: 0 },
];

/** Only minimums are compared, so 89.5 is a B+ rather than falling between two ranges. */
export function letterFor(numeric: number): Letter {
  return SCALE.find((s) => numeric >= s.min)?.letter ?? "F";
}

export function pointsFor(letter: Letter): number {
  return SCALE.find((s) => s.letter === letter)!.points;
}

/** Rounds halves up. 2.175 is stored as 2.17499…, so the stray digits go before rounding. */
export function round2(n: number): number {
  return Math.round(Number((n * 100).toFixed(6))) / 100;
}

/** Classifies the same two-decimal figure the student sees. */
export function classify(cgpa: number): Classification {
  const shown = round2(cgpa);
  return CLASSES.find((c) => shown >= c.min)!.id;
}

/** Accepts "85", "٨٥", "87.5", "B+", "b", "fail". Null when it is not a grade. */
export function parseGrade(input: string): Grade | null {
  const text = input
    .trim()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace("٫", ".")
    .toUpperCase();
  if (/^\d{1,3}(\.\d+)?$/.test(text)) {
    const numeric = Number(text);
    return numeric <= 100 ? { numeric, letter: letterFor(numeric) } : null;
  }
  if (text === "FAIL") return { letter: "F" };
  const match = SCALE.find((s) => s.letter === text);
  return match ? { letter: match.letter } : null;
}

export function formatGrade(grade?: Grade): string {
  if (!grade) return "";
  return grade.numeric === undefined ? grade.letter : String(grade.numeric);
}

/** How many times a course was failed, the failure that still stands included. */
export const failsOf = (c: Pick<Course, "fails" | "grade">) => Math.max(c.fails ?? 0, c.grade?.letter === "F" ? 1 : 0);

/**
 * Sets how many times a course was failed. Until it is passed the last failure stands, so the F stays with it.
 * Once passed, the earlier attempts are only remembered: the passing grade replaces them in the GPA.
 */
export function withFails(course: Course, times: number): Course {
  const next = { ...course };
  delete next.fails;
  const n = course.status === "todo" ? 0 : Math.max(times, course.status === "failed" ? 1 : 0);
  if (course.status !== "done") {
    if (n && next.grade?.letter !== "F") next.grade = { letter: "F" };
    if (!n && next.grade?.letter === "F") delete next.grade;
  }
  return n > failsOf(next) ? { ...next, fails: n } : next;
}

export interface GpaSummary {
  /** Null until there is at least one grade: "no grades" is not a GPA of zero. */
  cgpa: number | null;
  points: number;
  hours: number;
  /** Completed courses that still have no grade. An exemption never gets one. */
  missing: number;
}

/** A failure stands until a retake is graded, so registering for it again does not lift the GPA. */
const stillFailed = (c: Course) =>
  c.status === "failed" || ((c.status === "registered" || c.status === "withdrawn" || c.status === "deferred") && c.grade?.letter === "F");

export function gpa(courses: Course[]): GpaSummary {
  let points = 0;
  let hours = 0;
  let missing = 0;
  for (const c of courses) {
    if (isExtra(c)) continue;
    if (stillFailed(c)) {
      hours += c.hours;
    } else if (c.status === "done") {
      if (!c.grade) {
        if (!isExempt(c)) missing++;
        continue;
      }
      points += pointsFor(c.grade.letter) * c.hours;
      hours += c.hours;
    }
  }
  return { cgpa: hours ? round2(points / hours) : null, points, hours, missing };
}

const isAhead = (c: Course) => c.status !== "done";

/** CGPA if the courses still ahead get these grades. A retake replaces the failed attempt. */
export function projectGpa(courses: Course[], expected: Record<string, Letter>): number | null {
  return gpa(
    courses.map((c) =>
      isAhead(c) && expected[c.code]
        ? { ...c, status: "done" as const, grade: { letter: expected[c.code] } }
        : c,
    ),
  ).cgpa;
}

export interface GpaForecast {
  /** Average of the guesses made for the term alone. Null until there is one. */
  term: number | null;
  /** CGPA once the term is over. Null until there is a guess for it. */
  after: number | null;
  /** CGPA at graduation. Null when nothing says what the other courses may bring. */
  final: number | null;
  /** CGPA at graduation with an A in every course without a guess. */
  best: number | null;
}

/**
 * Where the GPA is heading. `term` lists the courses being taken, `expected` the grades guessed for single courses, and
 * `rest` the average hoped for in all the others: null means the same average as in what was passed or guessed.
 */
export function forecast(courses: Course[], term: string[], expected: Record<string, Letter>, rest: Letter | null): GpaForecast {
  const guess = (c: Course): Course => ({ ...c, status: "done", grade: { letter: expected[c.code] } });
  const guessed = courses.filter((c) => isAhead(c) && !isExtra(c) && expected[c.code]);
  const now = guessed.filter((c) => term.includes(c.code));

  // Every failure is retaken before graduation, so none of them is left to count.
  const settled = gpa([...courses.filter((c) => !isAhead(c)), ...guessed.map(guess)]);
  const left = courses.filter((c) => isAhead(c) && !isExtra(c) && !expected[c.code]).reduce((s, c) => s + c.hours, 0);
  const finish = (average: number) => (settled.hours + left ? round2((settled.points + average * left) / (settled.hours + left)) : null);
  const average = rest ? pointsFor(rest) : settled.hours ? settled.points / settled.hours : null;
  return {
    term: gpa(now.map(guess)).cgpa,
    after: now.length ? projectGpa(courses, Object.fromEntries(now.map((c) => [c.code, expected[c.code]]))) : null,
    final: average === null ? null : finish(average),
    best: finish(4),
  };
}

export type TargetResult =
  | { kind: "needed"; average: number; letter: Letter }
  | { kind: "secured" }
  | { kind: "impossible"; best: number }
  | { kind: "finished" };

/** Average the student needs across every hour still ahead to graduate with `target`. */
export function neededFor(courses: Course[], target: number): TargetResult {
  const ahead = courses.filter((c) => isAhead(c) && !isExtra(c)).reduce((s, c) => s + c.hours, 0);
  if (!ahead) return { kind: "finished" };
  const { points, hours } = gpa(courses.filter((c) => !isAhead(c)));
  const average = (target * (hours + ahead) - points) / ahead;
  if (average <= 0) return { kind: "secured" };
  if (average > 4) return { kind: "impossible", best: round2((points + 4 * ahead) / (hours + ahead)) };
  const letter = [...SCALE].reverse().find((s) => s.points >= average - 1e-9)!.letter;
  // Round up: rounding down would show an average that misses the target.
  return { kind: "needed", average: Math.ceil((average - 1e-9) * 100) / 100, letter };
}

/** Hours of the degree. Preparatory levels are not part of it. */
export function hoursBy(all: Course[]) {
  const courses = all.filter((c) => !isExtra(c));
  const sum = (list: Course[]) => list.reduce((s, c) => s + c.hours, 0);
  const total = sum(courses);
  const done = sum(courses.filter((c) => c.status === "done"));
  const registered = sum(courses.filter((c) => c.status === "registered" || c.status === "deferred"));
  return { total, done, registered, remaining: total - done };
}
