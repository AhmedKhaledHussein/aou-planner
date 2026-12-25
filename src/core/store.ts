"use client";

import { useSyncExternalStore } from "react";
import { follow, ifFailed, recommend, type FailureImpact, type Recommendation } from "./fastest";
import { buildPlan, type Plan } from "./planner";
import { freshState, KEY, load } from "./storage";
import { termAt } from "./terms";
import type { Course, Grade, PlannerState, Settings } from "./types";

let state: PlannerState | null = null;
let saveFailed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function read(): PlannerState {
  if (!state) {
    try {
      state = load(localStorage);
    } catch {
      state = freshState();
    }
  }
  return state;
}

function onStorage(e: StorageEvent) {
  if (e.key !== KEY && e.key !== null) return;
  state = null;
  emit();
}

function subscribe(listener: () => void) {
  if (!listeners.size) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", onStorage);
  };
}

/** Replaces the state, saves it, and returns a function that puts the old one back. */
export function setState(change: (s: PlannerState) => PlannerState): () => void {
  const before = read();
  const commit = (next: PlannerState) => {
    state = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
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
export const saveCourse = (previousCode: string | null, course: Course) =>
  setState((s) => {
    if (previousCode === null) return { ...s, courses: [...s.courses, course] };
    const renamed = previousCode !== course.code;
    const courses = s.courses.map((c) => {
      if (c.code === previousCode) return course;
      return renamed && c.prereqs.includes(previousCode)
        ? { ...c, prereqs: c.prereqs.map((p) => (p === previousCode ? course.code : p)) }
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
        .map((c) => (c.prereqs.includes(code) ? { ...c, prereqs: c.prereqs.filter((p) => p !== code) } : c)),
      pins: without(s.pins, [code]),
    }),
  );

/** A grade settles the course: F means failed, anything else means completed. */
export function withGrade(course: Course, grade: Grade | undefined): Course {
  if (!grade) {
    const rest = { ...course };
    delete rest.grade;
    return rest;
  }
  const graded: Course = { ...course, grade, status: grade.letter === "F" ? "failed" : "done" };
  delete graded.finalTerm;
  return graded;
}

export const setGrade = (code: string, grade: Grade | undefined) =>
  setState((s) =>
    tidy({
      ...s,
      courses: s.courses.map((c) => (c.code === code ? withGrade(c, grade) : c)),
      pins: grade && grade.letter !== "F" ? without(s.pins, [code]) : s.pins,
    }),
  );

export const register = (codes: string[], term: number) =>
  setState((s) => ({
    ...s,
    courses: s.courses.map((c) => (codes.includes(c.code) ? { ...c, status: "registered" } : c)),
    settings: { ...s.settings, registeredTerm: term, startTerm: undefined },
    pins: without(s.pins, codes),
  }));

export const pinCourse = (code: string, term: number | null) =>
  setState((s) => ({ ...s, pins: term === null ? without(s.pins, [code]) : { ...s.pins, [code]: term } }));

export const clearPins = () => setState((s) => ({ ...s, pins: {} }));

export const followAdvice = (r: Recommendation) => setState((s) => follow(s, r, new Date()));

export const failureOf = (s: PlannerState, code: string): FailureImpact | null => ifFailed(s, planOf(s), code, new Date());
