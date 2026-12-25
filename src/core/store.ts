"use client";

import { asksFor, swap } from "./prereqs";
import { useSyncExternalStore } from "react";
import { follow, ifFailed, recommend, type FailureImpact, type Recommendation } from "./fastest";
import { checkExempt } from "./english";
import { failsOf, withFails } from "./grades";
import { buildPlan, withMode, type Plan } from "./planner";
import { freshState, KEY, load } from "./storage";
import { nextExamTerm, termAt } from "./terms";
import type { Course, Grade, Mode, PlannerState, Settings } from "./types";

let state: PlannerState | null = null;
/** The saved text `state` was read from or written as. */
let saved: string | null = null;
let saveFailed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function read(): PlannerState {
  if (!state) {
    try {
      saved = localStorage.getItem(KEY);
      state = load(localStorage);
    } catch {
      state = freshState();
    }
  }
  return state;
}

/**
 * A tab left asleep on a phone misses what other tabs saved, and its next change would write the
 * old data over the new. So the saved copy is checked before each change and on waking up.
 */
function catchUp() {
  try {
    const now = localStorage.getItem(KEY);
    if (!state || saveFailed || now === null || now === saved) return;
    state = null;
    read();
    emit();
  } catch {
    // Storage is blocked. What is in memory is all there is.
  }
}

function onStorage(e: StorageEvent) {
  if (e.key !== KEY && e.key !== null) return;
  state = null;
  emit();
}

function subscribe(listener: () => void) {
  if (!listeners.size) {
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", catchUp);
    document.addEventListener("visibilitychange", catchUp);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", catchUp);
      document.removeEventListener("visibilitychange", catchUp);
    }
  };
}

/** Replaces the state, saves it, and returns a function that puts the old one back. */
export function setState(change: (s: PlannerState) => PlannerState): () => void {
  catchUp();
  const before = read();
  const commit = (next: PlannerState) => {
    state = next;
    try {
      const text = JSON.stringify(next);
      localStorage.setItem(KEY, text);
      saved = text;
      saveFailed = false;
    } catch {
      saveFailed = true;
    }
    emit();
  };
  commit(change(before));
  return () => commit(before);
}

/** Null on the server and during hydration, when the saved data is not known yet. */
export function usePlanner(): PlannerState | null {
  return useSyncExternalStore(subscribe, read, () => null);
}

export function useSaveFailed(): boolean {
  return useSyncExternalStore(subscribe, () => saveFailed, () => false);
}

/** Asks the browser not to clear the data when it runs short of space. Firefox would interrupt with a question, so it is left out. */
export function askToKeep() {
  if (navigator.userAgent.includes("Firefox")) return;
  navigator.storage?.persist?.().catch(() => {});
}

const plans = new WeakMap<PlannerState, Plan>();

export function planOf(s: PlannerState): Plan {
  let plan = plans.get(s);
  if (!plan) plans.set(s, (plan = buildPlan(s, new Date())));
  return plan;
}

const advice = new WeakMap<PlannerState, { value: Recommendation | null }>();

/** What to take next term to graduate as early as possible. */
export function adviceOf(s: PlannerState): Recommendation | null {
  let known = advice.get(s);
  if (!known) advice.set(s, (known = { value: recommend(s, new Date()) }));
  return known.value;
}

export const currentTerm = () => termAt(new Date());

/* ---------- Actions ---------- */

const without = (pins: PlannerState["pins"], codes: string[]) =>
  Object.fromEntries(Object.entries(pins).filter(([c]) => !codes.includes(c)));

/** The registered term only means something while courses are registered. */
function tidy(s: PlannerState): PlannerState {
  if (s.settings.registeredTerm === undefined || s.courses.some((c) => c.status === "registered")) return s;
  return { ...s, settings: { ...s.settings, registeredTerm: undefined } };
}

export const updateSettings = (patch: Partial<Settings>) =>
  setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));

/** Saves a course. `previousCode` is null for a new one; a changed code is followed everywhere. */
export const saveCourse = (previousCode: string | null, edited: Course) =>
  setState((s) => {
    const course = checkExempt(edited);
    if (previousCode === null) return { ...s, courses: [...s.courses, course] };
    const renamed = previousCode !== course.code;
    const courses = s.courses.map((c) => {
      if (c.code === previousCode) return course;
      return renamed && asksFor(c.prereqs, previousCode)
        ? { ...c, prereqs: swap(c.prereqs, previousCode, course.code) }
        : c;
    });
    const pin = s.pins[previousCode];
    const pins = without(s.pins, [previousCode]);
    const keepPin = pin !== undefined && (course.status === "todo" || course.status === "failed" || course.status === "withdrawn");
    return tidy({ ...s, courses, pins: keepPin ? { ...pins, [course.code]: pin } : pins });
  });

export const deleteCourse = (code: string) =>
  setState((s) =>
    tidy({
      ...s,
      courses: s.courses
        .filter((c) => c.code !== code)
        .map((c) => (asksFor(c.prereqs, code) ? { ...c, prereqs: swap(c.prereqs, code, null) } : c)),
      pins: without(s.pins, [code]),
    }),
  );

/**
 * A grade settles the course: F means failed, anything else means completed. Failing a retake is one more failure,
 * while a new mark for a course that already stands as failed only corrects it.
 */
export function withGrade(course: Course, grade: Grade | undefined): Course {
  if (!grade) {
    const rest = { ...course };
    delete rest.grade;
    return rest;
  }
  const graded: Course = { ...course, grade, status: grade.letter === "F" ? "failed" : "done" };
  delete graded.finalTerm;
  const again = graded.status === "failed" && course.status !== "failed";
  return checkExempt(withFails(graded, failsOf(course) + (again ? 1 : 0)));
}

export const setGrade = (code: string, grade: Grade | undefined) =>
  setState((s) =>
    tidy({
      ...s,
      courses: s.courses.map((c) => (c.code === code ? withGrade(c, grade) : c)),
      pins: grade && grade.letter !== "F" ? without(s.pins, [code]) : s.pins,
    }),
  );

/** Leaves the final of a registered course for the next term. An earlier failure stands until the retake is graded. */
export const deferFinal = (code: string) =>
  setState((s) => {
    const finalTerm = nextExamTerm(s.settings.registeredTerm ?? currentTerm(), currentTerm());
    return tidy({ ...s, courses: s.courses.map((c) => (c.code === code ? { ...c, status: "deferred" as const, finalTerm } : c)) });
  });

export const register = (codes: string[], term: number) =>
  setState((s) => ({
    ...s,
    courses: s.courses.map((c) => (codes.includes(c.code) ? { ...c, status: "registered" } : c)),
    settings: { ...s.settings, registeredTerm: term, startTerm: undefined },
    pins: without(s.pins, codes),
  }));

export const pinCourse = (code: string, term: number | null) =>
  setState((s) => ({ ...s, pins: term === null ? without(s.pins, [code]) : { ...s.pins, [code]: term } }));

export const setMode = (mode: Mode) => setState((s) => withMode(s, mode, new Date()));

export const clearPins = () => setState((s) => ({ ...s, pins: {} }));

export const followAdvice = (r: Recommendation) => setState((s) => follow(s, r, new Date()));

export const failureOf = (s: PlannerState, code: string): FailureImpact | null => ifFailed(s, planOf(s), code, new Date());
