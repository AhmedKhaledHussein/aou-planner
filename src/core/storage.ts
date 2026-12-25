import { z } from "zod";
import { freshCourses, V1_DEFAULT_DONE } from "./catalog";
import { letterFor, SCALE } from "./grades";
import type { Course, Difficulty, Grade, PlannerState, Settings, Status } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  mode: "balanced",
  maxHours: 18,
  includeSummer: false,
  summerMaxHours: 8,
  targetGpa: 3,
};

export function freshState(): PlannerState {
  return { version: 2, onboarded: false, courses: freshCourses(), settings: { ...DEFAULT_SETTINGS }, pins: {} };
}

const letter = z.enum(["A", "B+", "B", "C+", "C", "D", "F"]);

const courseSchema = z.object({
  code: z.string().trim().min(1).max(60),
  name: z.string().max(200),
  hours: z.number().int().min(1).max(30),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  status: z.enum(["done", "registered", "todo", "failed", "withdrawn", "deferred"]),
  prereqs: z.array(z.string()),
  year: z.number().int().min(1).max(10),
  semester: z.number().int().min(1).max(3),
  grade: z.object({ letter, numeric: z.number().min(0).max(100).optional() }).optional(),
  finalTerm: z.number().int().optional(),
});

const uniqueCodes = (courses: { code: string }[]) => new Set(courses.map((c) => c.code)).size === courses.length;

const stateSchema = z.object({
  version: z.literal(2),
  onboarded: z.boolean(),
  courses: z.array(courseSchema).max(300).refine(uniqueCodes, "duplicate course codes"),
  settings: z.object({
    mode: z.enum(["fast", "balanced", "gpa"]),
    maxHours: z.number().int().min(3).max(40),
    includeSummer: z.boolean(),
    summerMaxHours: z.number().int().min(3).max(40),
    targetGpa: z.number().min(0).max(4),
    registeredTerm: z.number().int().optional(),
    startTerm: z.number().int().optional(),
  }),
  pins: z.record(z.string(), z.number().int()),
});

/* ---------- Data written by the first version ---------- */

const v1Course = z.object({
  code: z.string().trim().min(1),
  name: z.string().catch(""),
  hours: z.coerce.number().catch(3),
  difficulty: z.string().catch("Medium"),
  status: z.string().catch("Not Started"),
  prerequisites: z.array(z.string()).catch([]),
  year: z.coerce.number().catch(1),
  semester: z.coerce.number().catch(1),
  aouNumericGrade: z.number().nullish().catch(undefined),
  aouLetterGrade: z.string().nullish().catch(undefined),
  gpaValue: z.number().nullish().catch(undefined),
});

const V1_STATUS: Record<string, Status> = {
  Completed: "done", Registered: "registered", Failed: "failed", Dropped: "withdrawn", Withdrawn: "withdrawn",
};
const V1_DIFFICULTY: Record<string, Difficulty> = { Easy: 1, Normal: 2, Medium: 3, Hard: 4, "Very Hard": 5 };
const V1_MODE: Record<string, Settings["mode"]> = { "graduate-fast": "fast", balanced: "balanced", "high-gpa": "gpa" };

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(n)));

function v1Grade(c: z.infer<typeof v1Course>): Grade | undefined {
  if (typeof c.aouNumericGrade === "number" && c.aouNumericGrade >= 0 && c.aouNumericGrade <= 100) {
    return { numeric: c.aouNumericGrade, letter: letterFor(c.aouNumericGrade) };
  }
  const named = SCALE.find((s) => s.letter === (c.aouLetterGrade === "Fail" ? "F" : c.aouLetterGrade));
  if (named) return { letter: named.letter };
  if (typeof c.gpaValue === "number") {
    return { letter: (SCALE.find((s) => c.gpaValue! >= s.points) ?? SCALE[SCALE.length - 1]).letter };
  }
  return undefined;
}

export function fromV1(rawCourses: unknown, rawRoadmap?: unknown): PlannerState | null {
  const parsed = z.array(v1Course).min(1).safeParse(rawCourses);
  if (!parsed.success) return null;

  const seen = new Set<string>();
  const courses: Course[] = [];
  for (const c of parsed.data) {
    if (seen.has(c.code)) continue;
    seen.add(c.code);
    let status = V1_STATUS[c.status] ?? "todo";
    let grade = status === "done" || status === "failed" ? v1Grade(c) : undefined;
    if (grade?.letter === "F" && status === "done") status = "failed";
    if (status === "failed" && grade?.letter !== "F") grade = { letter: "F" };
    courses.push({
      code: c.code,
      name: c.name || c.code,
      hours: clamp(c.hours, 1, 30),
      difficulty: V1_DIFFICULTY[c.difficulty] ?? 3,
      status,
      prereqs: c.prerequisites,
      year: clamp(c.year, 1, 10),
      semester: clamp(c.semester, 1, 3),
      ...(grade && { grade }),
    });
  }

  const roadmap = z
    .object({
      mode: z.string().optional().catch(undefined),
      maxCredits: z.number().optional().catch(undefined),
      includeSummer: z.boolean().optional().catch(undefined),
      targetGPA: z.number().min(0).max(4).optional().catch(undefined),
    })
    .safeParse(rawRoadmap);
  const r = roadmap.success ? roadmap.data : {};

  // The old app saved the same 11 completed courses for everyone who merely opened it.
  // Those visitors still get the setup screen, with these courses already ticked.
  const done = courses.filter((c) => c.status === "done");
  const untouched =
    done.length === V1_DEFAULT_DONE.length &&
    V1_DEFAULT_DONE.every((code) => done.some((c) => c.code === code && !c.grade)) &&
    courses.every((c) => c.status === "done" || c.status === "todo");

  return {
    version: 2,
    onboarded: !untouched,
    courses,
    settings: {
      ...DEFAULT_SETTINGS,
      mode: V1_MODE[r.mode ?? ""] ?? DEFAULT_SETTINGS.mode,
      maxHours: r.maxCredits ? clamp(r.maxCredits, 9, 24) : DEFAULT_SETTINGS.maxHours,
      includeSummer: r.includeSummer ?? false,
      targetGpa: r.targetGPA ?? DEFAULT_SETTINGS.targetGpa,
    },
    pins: {},
  };
}

/** Reads a backup from this version, or a JSON export from the first one. */
export function parseBackup(text: string): PlannerState | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  const v2 = stateSchema.safeParse(data);
  if (v2.success) return v2.data;
  if (Array.isArray(data)) return fromV1(data);
  if (data && typeof data === "object" && "courses" in data && !("version" in data && data.version === 2)) {
    return fromV1(data.courses, data);
  }
  return null;
}

/* ---------- Browser storage ---------- */

export const KEY = "aou-planner-v2";
const V1_COURSES = "aou-planner-courses";
const V1_ROADMAP = "aou-planner-roadmap";

const readJson = (store: Storage, key: string): unknown => {
  try {
    return JSON.parse(store.getItem(key) ?? "null");
  } catch {
    return null;
  }
};

/** Never deletes the first version's keys, so nothing is lost if a migration goes wrong. */
export function load(store: Storage): PlannerState {
  const raw = store.getItem(KEY);
  if (raw !== null) {
    const parsed = stateSchema.safeParse(readJson(store, KEY));
    if (parsed.success) return parsed.data;
    store.setItem(`${KEY}-unreadable`, raw);
  }
  return fromV1(readJson(store, V1_COURSES), readJson(store, V1_ROADMAP)) ?? freshState();
}
