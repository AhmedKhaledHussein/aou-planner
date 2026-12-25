/**
 * A term is one integer: academicYear * 3 + season (0 fall, 1 spring, 2 summer),
 * so terms can be compared and stepped through with plain arithmetic.
 */
export type TermIndex = number;

export const seasonOf = (t: TermIndex) => t % 3;
export const isSummer = (t: TermIndex) => seasonOf(t) === 2;

/** Fall runs September–January, spring February–June, summer July–August. */
export function termAt(date: Date): TermIndex {
  const m = date.getMonth();
  const y = date.getFullYear();
  if (m >= 8) return y * 3;
  if (m === 0) return (y - 1) * 3;
  return (y - 1) * 3 + (m <= 5 ? 1 : 2);
}

export function nextTerm(t: TermIndex, includeSummer: boolean): TermIndex {
  const n = t + 1;
  return isSummer(n) && !includeSummer ? n + 1 : n;
}

/** When a final deferred in term `t` can be sat: the next term, or after spring either summer or fall. */
export const deferredExamTerms = (t: TermIndex): TermIndex[] => (seasonOf(t) === 1 ? [t + 1, t + 2] : [t + 1]);

/** Where a final deferred in term `t` goes unless the student says otherwise: the very next term, summer included, and never one already over. */
export const nextExamTerm = (t: TermIndex, current: TermIndex): TermIndex => Math.max(t + 1, current);

const NAMES = { ar: ["الترم الأول", "الترم التاني", "الترم الصيفي"], en: ["Fall", "Spring", "Summer"] };

/**
 * Arabic numbers the terms, so it needs the academic year: "الترم التاني 2026/27".
 * English names the season, so the calendar year is enough: "Spring 2027".
 */
export function termLabel(t: TermIndex, lang: "ar" | "en"): string {
  const start = Math.floor(t / 3);
  const year = lang === "ar" ? `${start}/${String((start + 1) % 100).padStart(2, "0")}` : start + (seasonOf(t) === 0 ? 0 : 1);
  return `${NAMES[lang][seasonOf(t)]} ${year}`;
}
