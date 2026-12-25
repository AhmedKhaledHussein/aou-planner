"use client";

import { useState } from "react";
import { MAJORS, shortCode } from "@/core/catalog";
import { slotOf } from "@/core/electives";
import { isExtra } from "@/core/english";
import { hoursBy } from "@/core/grades";
import { changeMajor, majorOf } from "@/core/major";
import { setState } from "@/core/store";
import type { Major, PlannerState } from "@/core/types";
import { InfoIcon } from "./icons";
import { MAJOR } from "./labels";
import { notify } from "./notify";
import { useLang } from "./prefs";
import { Sheet } from "./Sheet";

/** Changes the major, after saying which courses stay and which leave. */
export function MajorSelect({ state }: { state: PlannerState }) {
  const { tr } = useLang();
  const [wanted, setWanted] = useState<Major | null>(null);
  return (
    <>
      <select className="field" aria-label={tr("التخصص", "Major")} value={majorOf(state)} onChange={(e) => setWanted(e.target.value as Major)}>
        {MAJORS.map((id) => <option key={id} value={id}>{tr(...MAJOR[id])}</option>)}
      </select>
      {wanted && <Confirm state={state} major={wanted} onClose={() => setWanted(null)} />}
    </>
  );
}

function Confirm({ state, major, onClose }: { state: PlannerState; major: Major; onClose: () => void }) {
  const { lang, tr, count, list } = useLang();
  const next = changeMajor(state, major);
  const hours = hoursBy(next.courses);
  const has = new Set(next.courses.map((c) => c.code));
  const before = new Set(state.aside?.map((c) => c.code));
  const kept = next.courses.filter((c) => !isExtra(c) && c.status !== "todo" && state.courses.some((x) => x.code === c.code));
  const leaving = (next.aside ?? []).filter((c) => !before.has(c.code));
  const back = (state.aside ?? []).filter((c) => has.has(c.code));
  const emptied = state.courses.filter((c) => c.slot && c.status === "todo" && next.courses.some((x) => x.code === slotOf(c)));
  const codes = (courses: { code: string }[]) => list(courses.map((c) => shortCode(c.code, lang)));
  const name = tr(...MAJOR[major]);

  const accept = () => {
    const undo = setState((s) => changeMajor(s, major));
    onClose();
    notify("success", tr(`تخصصك بقى ${name}`, `Your major is now ${name}`), { text: tr("ورتّبنا خطتك عليه.", "Your plan was arranged around it."), undo, duration: 15000 });
  };

  return (
    <Sheet title={tr(`تحوّل على ${name}؟`, `Change your major to ${name}?`)} onClose={onClose}>
      <div className="mt-4 space-y-3 text-sm leading-relaxed">
        <p>{tr(`هتبقى خلصت ${hours.done} من ${hours.total} ساعة.`, `You will have completed ${hours.done} of ${hours.total} hours.`)}{" "}
          {kept.length > 0 && tr(`${count(kept.length, "course")} من اللي سجّلتهم هيفضلوا زي ما هم.`, `${count(kept.length, "course")} you have recorded will stay as they are.`)}</p>
        {back.length > 0 && <p>{tr("هترجع بدرجاتها:", "Coming back with their grades:")} {codes(back)}.</p>}
        {emptied.length > 0 && <p>{tr("هتختار اختياري جديد بدل:", "You will choose a new elective in place of:")} {codes(emptied)}.</p>}
        {leaving.length > 0 && (
          <p className="flex items-start gap-2 rounded-xl bg-warn-soft p-3 text-warn-text">
            <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{tr("مش في خطة التخصص ده، فهتخرج من الساعات والمعدل:", "Not in this major's plan, so they leave your hours and GPA:")} <b className="font-semibold">{codes(leaving)}</b>. {tr("محفوظة عندنا، وهترجع لو رجعت لتخصص هي فيه. واسأل شؤون الطلبة هتتحسبلك ولا لأ.", "They are kept, and return with a major that has them. Ask student affairs whether they will count.")}</span>
          </p>
        )}
      </div>
      <div className="mt-5 flex gap-2">
        <button type="button" className="btn btn-main flex-1" onClick={accept}>{tr("غيّر التخصص", "Change major")}</button>
        <button type="button" className="btn btn-quiet" onClick={onClose}>{tr("لأ", "No")}</button>
      </div>
    </Sheet>
  );
}
