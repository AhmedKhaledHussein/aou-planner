import { z } from "zod";
import { EXTRA, freshCourses, MAJORS, V1_DEFAULT_DONE } from "./catalog";
import { letterFor, SCALE } from "./grades";
import { LIMIT, MODE_HOURS } from "./limits";
import type { Course, Difficulty, Grade, PlannerState, Settings, Status } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  mode: "balanced",
  ...MODE_HOURS.balanced,
  exact: true,
  rules: 2021,
  includeSummer: false,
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
  credit: z.enum(["none", "exempt"]).optional(),
  slot: z.enum(["University Elective", "Faculty Elective", "Faculty Elective 2"]).optional(),
  finalTerm: z.number().int().optional(),
  fails: z.number().int().min(1).max(20).optional(),
});

const uniqueCodes = (courses: { code: string }[]) => new Set(courses.map((c) => c.code)).size === courses.length;

const englishSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]).optional();

const stateSchema = z.object({
  version: z.literal(2),
  onboarded: z.boolean(),
  courses: z.array(courseSchema).max(300).refine(uniqueCodes, "duplicate course codes"),
  settings: z.object({
    major: z.enum(MAJORS).optional(),
    mode: z.enum(["fast", "balanced", "gpa"]),
    // Higher values could be chosen before the university's limits were known here.
    maxHours: z.number().int().min(3).max(40).transform((n) => Math.min(n, LIMIT.regular)),
    includeSummer: z.boolean(),
    summerMaxHours: z.number().int().min(3).max(40).transform((n) => Math.min(n, LIMIT.summer)),
    targetGpa: z.number().min(0).max(4),
    registeredTerm: z.number().int().optional(),
    startTerm: z.number().int().optional(),
    english: englishSchema,
    exact: z.literal(true).optional(),
    rules: z.literal(2021).optional(),
  }),
  pins: z.record(z.string(), z.number().int()),
  aside: z.array(courseSchema).max(300).optional(),
});

/**
 * The mode used to plan with a share of `maxHours`, which was 18 unless changed. A saved plan keeps
 * the hours it was really made with. Someone still in the setup gets the new hours of their mode.
 */
const SHARE = { fast: 1, balanced: 8 / 9, gpa: 2 / 3 };
function upgrade(saved: PlannerState): PlannerState {
  const s = matchPlan(saved);
  const { mode, maxHours, summerMaxHours, exact } = s.settings;
  if (exact) return s;
  const real = (hours: number) => Math.max(3, Math.round(hours * SHARE[mode]));
  const hours = s.onboarded ? { maxHours: Math.max(9, real(maxHours)), summerMaxHours: real(summerMaxHours) } : MODE_HOURS[mode];
  return { ...s, settings: { ...s.settings, ...hours, exact: true } };
}
const OLD_HOURS = { maxHours: 18, summerMaxHours: 8, exact: undefined };

/** Prerequisites as they were before they were matched to the 2021 study plan. Changed once, so what a student sets later stays. */
const BEFORE_2021: Record<string, string> = { MST129: "EL099", TM351: "M269", TM471A: "TM351" };
function matchPlan(s: PlannerState): PlannerState {
  if (s.settings.rules) return s;
  const plan = new Map(freshCourses().map((c) => [c.code, c.prereqs]));
  const courses = s.courses.map((c) => (BEFORE_2021[c.code] === c.prereqs.join() ? { ...c, prereqs: plan.get(c.code)! } : c));
  return { ...s, courses, settings: { ...s.settings, rules: 2021 } };
}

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

  return upgrade({
    version: 2,
    onboarded: !untouched,
    courses,
    settings: {
      ...DEFAULT_SETTINGS,
      ...OLD_HOURS,
      rules: undefined,
      mode: V1_MODE[r.mode ?? ""] ?? DEFAULT_SETTINGS.mode,
      maxHours: r.maxCredits ? clamp(r.maxCredits, 9, LIMIT.regular) : OLD_HOURS.maxHours,
      includeSummer: r.includeSummer ?? false,
      targetGpa: r.targetGPA ?? DEFAULT_SETTINGS.targetGpa,
    },
    pins: {},
  });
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
  if (v2.success) return upgrade(v2.data);
  if (Array.isArray(data)) return fromV1(data);
  if (data && typeof data === "object" && "courses" in data && !("version" in data && data.version === 2)) {
    return fromV1(data.courses, data);
  }
  return null;
}

/** One damaged value must not cost a student everything else, so each part is read on its own and only the bad ones are dropped. */
export function salvage(data: unknown): PlannerState | null {
  const outer = z.object({
    onboarded: z.boolean().catch(true),
    courses: z.array(z.unknown()),
    settings: z.record(z.string(), z.unknown()).catch({}),
    pins: z.record(z.string(), z.unknown()).catch({}),
    aside: stateSchema.shape.aside.catch(undefined),
  }).safeParse(data);
  if (!outer.success) return null;
  const major = z.enum(MAJORS).safeParse(outer.data.settings.major).data;
  const official = new Map([...EXTRA, ...freshCourses(major)].map((c) => [c.code, c]));
  const seen = new Set<string>();
  const courses = outer.data.courses.flatMap((raw): Course[] => {
    if (!raw || typeof raw !== "object" || !("code" in raw) || typeof raw.code !== "string" || seen.has(raw.code)) return [];
    const known = official.get(raw.code) ?? { name: raw.code, hours: 3, difficulty: 3, status: "todo", prereqs: [], year: 1, semester: 1 };
    // Whatever cannot be read falls back to the study plan.
    const sound = Object.entries(courseSchema.shape).flatMap(([key, schema]) => {
      const value = schema.safeParse((raw as Record<string, unknown>)[key]);
      return value.success && value.data !== undefined ? [[key, value.data]] : [];
    });
    const course = courseSchema.safeParse({ ...known, ...Object.fromEntries(sound) });
    if (!course.success) return [];
    seen.add(raw.code);
    return [course.data];
  });
  if (!courses.length) return null;
  const settings = Object.entries(stateSchema.shape.settings.shape).flatMap(([key, schema]) => {
    const value = schema.safeParse(outer.data.settings[key]);
    return value.success && value.data !== undefined ? [[key, value.data]] : [];
  });
  const pins = Object.entries(outer.data.pins).filter(([, t]) => Number.isInteger(t));
  const whole = stateSchema.safeParse({
    version: 2, onboarded: outer.data.onboarded, courses,
    settings: { ...DEFAULT_SETTINGS, ...(outer.data.settings.exact !== true && OLD_HOURS), rules: undefined, ...Object.fromEntries(settings) }, pins: Object.fromEntries(pins), aside: outer.data.aside,
  });
  return whole.success ? upgrade(whole.data) : null;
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
    if (parsed.success) return upgrade(parsed.data);
    try {
      store.setItem(`${KEY}-unreadable`, raw);
    } catch {
      // A full store must not stop the rescue below.
    }
    const rescued = salvage(readJson(store, KEY));
    if (rescued) return rescued;
  }
  return fromV1(readJson(store, V1_COURSES), readJson(store, V1_ROADMAP)) ?? freshState();
}
