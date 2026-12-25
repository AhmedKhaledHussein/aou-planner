"use client";

import { clsx } from "clsx";
import { SparkIcon } from "./icons";
import { AUTHOR, UNIVERSITY } from "./links";
import { useLang } from "./prefs";

/** Says this is a trial version. A strip on phones, a pill in the header on wide screens. */
export function DemoTag({ className }: { className: string }) {
  const { tr } = useLang();
  return (
    <p className={clsx("items-center gap-2 bg-warn-soft text-xs text-warn-text print:hidden", className)}>
      <SparkIcon className="size-4 shrink-0" />
      <span><b className="font-semibold">{tr("نسخة تجريبية", "Demo version")}</b>{tr("، وكليات أكتر قريب", ", more faculties soon")}</span>
    </p>
  );
}

const link = "relative inline-block py-1 before:absolute before:-inset-y-2 before:inset-x-0 font-semibold text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand";

/** Where the courses come from and who built the site. Also closes the printed plan. */
export function Credits() {
  const { tr } = useLang();
  return (
    <>
      <p>
        {tr("المواد وبياناتها متاخدة من ", "Courses and their details come from the ")}
        <a href={UNIVERSITY} target="_blank" rel="noopener noreferrer" className={link}>{tr("الجامعة العربية المفتوحة", "Arab Open University")}</a>
        {tr("، والموقع مش تابع ليها رسميًا.", ". This site is not officially affiliated with it.")}
      </p>
      <p>
        {tr("تصميم وتطوير المهندس ", "Designed and built by Eng. ")}
        <a href={AUTHOR} target="_blank" rel="noopener noreferrer" className={link}>{tr("أحمد خالد", "Ahmed Khaled")}</a>
      </p>
    </>
  );
}

export function Footer() {
  const { tr } = useLang();
  return (
    <footer className="mx-auto max-w-6xl px-4 pb-28 sm:px-6 lg:pb-10 print:hidden">
      <div className="flex items-start gap-3.5 rounded-[18px] bg-warn-soft p-4 text-sm sm:items-center sm:p-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-surface/70 text-warn-text"><SparkIcon className="size-6" /></span>
        <div>
          <h2 className="font-semibold text-warn-text">{tr("دي نسخة تجريبية", "This is a demo version")}</h2>
          <p className="mt-0.5">{tr("لسه بنطوّر في الموقع. دلوقتي هو لتخصصات كلية الدراسات الحاسوبية الخمسة، وقريب هيبقى فيه كليات أكتر.", "The site is still being developed. It covers the five majors of the Faculty of Computer Studies for now, and more faculties are coming soon.")}</p>
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-2 border-t border-line pt-5 text-sm text-muted md:flex-row md:justify-between md:gap-6"><Credits /></div>
    </footer>
  );
}
