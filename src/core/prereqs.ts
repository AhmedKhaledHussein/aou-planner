/**
 * A prerequisite is a course code, or several joined by "|" when any one of them is enough:
 * TM351 needs "M269|M251".
 */
export const choices = (prereq: string) => prereq.split("|");
export const anyOf = (...codes: string[]) => codes.join("|");

/** Whether a course asks for this one, alone or as one of several. */
export const asksFor = (prereqs: string[], code: string) => prereqs.some((p) => choices(p).includes(code));

/** Changes one code wherever it is asked for, or removes it when `to` is null. */
export const swap = (prereqs: string[], code: string, to: string | null) =>
  prereqs.map((p) => anyOf(...choices(p).flatMap((c) => (c !== code ? [c] : to === null ? [] : [to])))).filter(Boolean);
