import { describe, expect, it } from "vitest";
import { freshState } from "./storage";
import { pack, unpack } from "./transfer";
import type { PlannerState } from "./types";

const used = (): PlannerState => {
  const s = freshState();
  s.onboarded = true;
  s.courses.forEach((c, i) => {
    if (i < 8) Object.assign(c, { status: "done", grade: i % 2 ? { letter: "B+" } : { letter: "C", numeric: 60 + i } });
  });
  Object.assign(s.courses[8], { status: "failed", grade: { letter: "F", numeric: 34 } });
  Object.assign(s.courses[9], { status: "deferred", finalTerm: 6080 });
  Object.assign(s.courses[10], { status: "registered", grade: { letter: "F" }, fails: 2 });
  Object.assign(s.courses[1], { fails: 3 });
  s.settings = { ...s.settings, mode: "fast", maxHours: 15, registeredTerm: 6078 };
  s.pins = { TM351: 6084 };
  return s;
};

describe("moving a plan to another device", () => {
  it("arrives exactly as it left", async () => {
    const s = used();
    expect(await unpack(await pack(s))).toEqual(s);
  });

  it("keeps renamed, added and deleted courses", async () => {
    const s = used();
    s.courses.splice(20, 1);
    s.courses[12] = { ...s.courses[12], name: "اسم تاني", hours: 5 };
    s.courses.push({ code: "كود 1", name: "مادة + جديدة", hours: 3, difficulty: 2, status: "todo", prereqs: ["M110"], year: 4, semester: 2 });
    expect(await unpack(await pack(s))).toEqual(s);
  });

  it("is safe in a link and short enough to scan", async () => {
    const text = await pack(used());
    expect(text).toMatch(/^[\w-]+$/);
    expect(text.length).toBeLessThan(900);
  });

  it("refuses anything else", async () => {
    const text = await pack(used());
    for (const bad of ["", "hello", "%%%", text.slice(0, 40), text.slice(5)]) expect(await unpack(bad)).toBeNull();
  });
});
