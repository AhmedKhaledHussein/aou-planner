import { EXTRA, freshCourses } from "./catalog";
import { letterFor } from "./grades";
import { parseBackup } from "./storage";
import type { Course, Grade, Major, PlannerState } from "./types";

/**
 * A whole planner as text short enough for a link or a QR code.
 * Courses that still match the study plan are sent as code, status and grade only.
 */

type Short = [code: string, status: Course["status"], grade?: number | string | null, finalTerm?: number | null, fails?: number];

const official = (major?: Major) => new Map([...EXTRA, ...freshCourses(major)].map((c) => [c.code, c]));
/** Everything the student did not change about a course, for comparing it with the study plan. */
const shape = (c: Course) => JSON.stringify([c.name, c.hours, c.difficulty, c.prereqs, c.year, c.semester, c.credit]);

function shorten(c: Course, known?: Course): Short | Course {
  const { grade } = c;
  if (!known || shape(known) !== shape(c) || (grade?.numeric !== undefined && letterFor(grade.numeric) !== grade.letter)) return c;
  const short: Short = [c.code, c.status];
  if (grade || c.finalTerm !== undefined || c.fails) short.push(grade ? (grade.numeric ?? grade.letter) : null);
  if (c.finalTerm !== undefined || c.fails) short.push(c.finalTerm ?? null);
  if (c.fails) short.push(c.fails);
  return short;
}

function lengthen(c: Short | Course, plan: Map<string, Course>) {
  if (!Array.isArray(c)) return c;
  const [code, status, mark, finalTerm, fails] = c;
  const grade = typeof mark === "number" ? { numeric: mark, letter: letterFor(mark) } : mark ? { letter: mark as Grade["letter"] } : undefined;
  return { ...plan.get(code), code, status, ...(grade && { grade }), ...(typeof finalTerm === "number" && { finalTerm }), ...(fails && { fails }) };
}

const through = async (bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

const toText = (bytes: Uint8Array) =>
  btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const toBytes = (text: string) =>
  Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));

export async function pack(state: PlannerState): Promise<string> {
  const plan = official(state.settings.major);
  const json = JSON.stringify({ c: state.courses.map((c) => shorten(c, plan.get(c.code))), s: state.settings, p: state.pins, a: state.aside });
  return toText(await through(new TextEncoder().encode(json), new CompressionStream("deflate-raw")));
}

/** Null when the text is damaged or is not a planner. It passes the same checks as a backup file. */
export async function unpack(text: string): Promise<PlannerState | null> {
  if (!text || text.length > 50_000) return null;
  try {
    const data = JSON.parse(new TextDecoder().decode(await through(toBytes(text), new DecompressionStream("deflate-raw"))));
    const plan = official(data.s.major);
    const courses = data.c.map((c: Short | Course) => lengthen(c, plan));
    return parseBackup(JSON.stringify({ version: 2, onboarded: true, courses, settings: data.s, pins: data.p, aside: data.a }));
  } catch {
    return null;
  }
}
