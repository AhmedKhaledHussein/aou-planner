"use client";

import { ENGLISH, isExempt, isExtra, type EnglishLevel } from "@/core/english";
import type { Course } from "@/core/types";
import { useLang } from "./prefs";

/** What each result of the placement test means. Undefined is for a student who has not taken it. */
export function useLevels(): { level: EnglishLevel | undefined; title: string; text: string }[] {
  const { tr } = useLang();
  return [
    ...ENGLISH.map((code, i) => ({
      level: (i + 1) as EnglishLevel,
      title: tr(`المستوى ${i + 1}`, `Level ${i + 1}`),
      text: [
        tr(`هتبدأ من ${code}، وبعدها EL098 وEL099`, `You start at ${code}, then EL098 and EL099`),
        tr(`هتبدأ من ${code}، وبعدها EL099`, `You start at ${code}, then EL099`),
        tr(`هتبدأ من ${code}، وبعدها EL111`, `You start at ${code}, then EL111`),
        tr(`هتبدأ من ${code} على طول`, `You start straight at ${code}`),
        tr(`هتبدأ من ${code}، ومعفي من EL111`, `You start at ${code}, exempt from EL111`),
      ][i],
    })),
    { level: 6, title: tr("معفي من الإنجليزي كله", "Exempt from all English"), text: tr("من غير EL111 ولا EL112", "Neither EL111 nor EL112") },
    { level: undefined, title: tr("لسه ما امتحنتش", "Not tested yet"), text: tr("تحدّده بعدين من الإعدادات", "Set it later in Settings") },
  ];
}

/** Stands where a grade would be, on courses that never get one. */
export function NoGrade({ course }: { course: Course }) {
  const { tr } = useLang();
  if (!isExtra(course) && !isExempt(course)) return null;
  return <span className="shrink-0 rounded-full bg-sunken px-2.5 py-1 text-xs font-medium text-muted">{isExtra(course) ? tr("مش محسوبة", "Not counted") : tr("معفي CR", "Exempt CR")}</span>;
}
