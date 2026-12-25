import { expect, it } from "vitest";
import { freshCourses, MAJORS } from "./catalog";
import data from "./content.json";
import { contentOf } from "./content";

const real = [...new Map(MAJORS.flatMap((m) => freshCourses(m)).map((c) => [c.code, c])).values()].filter((c) => !c.code.includes("Elective"));

it("describes every course of every plan except the electives, once", () => {
  expect(data.map((c) => c.code).sort()).toEqual(real.map((c) => c.code).sort());
  expect(contentOf("University Elective")).toBeUndefined();
});

it("has both languages, rising numbers and a safe source for every list", () => {
  for (const { code } of real) {
    const c = contentOf(code)!;
    expect(c.about.ar && c.about.en, code).toBeTruthy();
    if (!c.units.length) {
      expect(c.caution, code).toBeTruthy();
      continue;
    }
    c.units.forEach((u, i) => {
      expect(u.title && u.ar, `${code} ${u.n}`).toBeTruthy();
      expect(!u.covers.ar, `${code} ${u.n}`).toBe(!u.covers.en);
      expect(u.n).toBeGreaterThan(c.units[i - 1]?.n ?? 0);
    });
    // A list that skips a number, or is not from AOU documents, has to say so.
    if (c.units.at(-1)!.n !== c.units.length) expect(c.caution, code).toBeTruthy();
    if (c.units.at(-1)!.n !== c.units.length) expect(c.complete, code).toBe(false);
    expect(c.sources.length + c.videos.length, code).toBeGreaterThan(0);
    for (const l of [...c.sources, ...c.videos]) expect(new URL(l.url).protocol).toBe("https:");
    for (const v of c.videos) expect(new URL(v.url).hostname).toBe("www.youtube.com");
  }
});
