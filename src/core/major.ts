import { EXTRA, freshCourses, MAJORS } from "./catalog";
import { isOpenSlot, outsideNeeds, slotOf, electiveOf, choose } from "./electives";
import type { Course, Major, PlannerState } from "./types";

export const majorOf = (s: Pick<PlannerState, "settings">): Major => s.settings.major ?? MAJORS[0];

const FIELDS = ["name", "hours", "difficulty", "prereqs", "year", "semester"] as const;

/** The course as the new plan has it, with what the student did in it, and anything they changed by hand. */
function carry(mine: Course, before: Course | undefined, after: Course): Course {
  const changed = before && FIELDS.filter((f) => JSON.stringify(mine[f]) !== JSON.stringify(before[f])).map((f) => [f, mine[f]]);
  return { ...mine, ...Object.fromEntries(FIELDS.map((f) => [f, after[f]])), ...Object.fromEntries(changed ?? []) };
}

/**
 * Moves the student to another major's study plan. Courses in both plans keep their status and grade, chosen
 * electives stay in their places, and courses the student added stay too. A course the new plan leaves out is
 * set aside if anything was done in it, and comes back with its major.
 */
export function changeMajor(s: PlannerState, major: Major): PlannerState {
  if (majorOf(s) === major) return { ...s, settings: { ...s.settings, major } };
  const before = new Map(freshCourses(majorOf(s)).map((c) => [c.code, c]));
  const plan = freshCourses(major);
  const inPlan = new Set(plan.map((c) => c.code));
  const mine = new Map(s.courses.map((c) => [c.code, c]));
  const stored = new Map(s.aside?.map((c) => [c.code, c]));
  const used = new Set<string>();

  const next = plan.map((c): Course => {
    // A course typed into an elective place may be compulsory in the new plan. It then belongs there.
    const filling = isOpenSlot(c) ? s.courses.find((x) => slotOf(x) === c.code && !inPlan.has(x.code)) : undefined;
    if (filling) {
      used.add(filling.code);
      return { ...filling, year: c.year, semester: c.semester };
    }
    const known = mine.get(c.code) ?? stored.get(c.code);
    if (!known) return c;
    used.add(c.code);
    const carried = carry(known, before.get(c.code), c);
    if (!isOpenSlot(c)) delete carried.slot;
    return carried;
  });

  const left = s.courses.filter((c) => !used.has(c.code));
  const preparatory = left.filter((c) => EXTRA.some((e) => e.code === c.code));
  const own = left.filter((c) => !preparatory.includes(c) && !before.has(c.code) && !slotOf(c));
  // In the setup, courses are ticked by the term the student is in, so being completed alone proves nothing.
  const taken = (c: Course) => !!c.grade || (c.status !== "todo" && (s.onboarded || c.status !== "done"));
  const aside = [
    ...(s.aside ?? []).filter((c) => !used.has(c.code)),
    ...left.filter((c) => !preparatory.includes(c) && !own.includes(c) && !isOpenSlot(c) && taken(c)),
  ];

  const kept = [...preparatory, ...next, ...own.filter((c) => !used.has(c.code))];
  // An elective not started yet is let go if it needs a course that only the earlier plan had.
  const courses = kept.map((c) => {
    const elective = c.status === "todo" ? electiveOf(c) : undefined;
    return elective && outsideNeeds(elective, kept).length ? choose(c, null) : c;
  });
  const codes = new Set(courses.map((c) => c.code));
  const settings = { ...s.settings, major };
  if (!courses.some((c) => c.status === "registered")) delete settings.registeredTerm;
  const moved: PlannerState = {
    ...s, courses, settings,
    pins: Object.fromEntries(Object.entries(s.pins).filter(([code]) => codes.has(code))),
    aside,
  };
  if (!aside.length) delete moved.aside;
  return moved;
}
