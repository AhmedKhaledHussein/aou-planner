"use client";

import { useEffect, useState } from "react";
import { isExtra } from "@/core/english";
import { majorOf } from "@/core/major";
import { gpa, hoursBy } from "@/core/grades";
import { setState } from "@/core/store";
import { pack, unpack } from "@/core/transfer";
import type { PlannerState } from "@/core/types";
import { CopyIcon, DevicesIcon, InfoIcon, ShareIcon } from "./icons";
import { MAJOR } from "./labels";
import { notify } from "./notify";
import { useLang } from "./prefs";
import { Sheet } from "./Sheet";

/** After the #, which browsers never send to a server: the plan goes straight from one device to the other. */
const MARK = "#plan=";

/** Opens the link and QR code that carry this plan to another device. */
export function TransferButton({ state, className = "btn btn-quiet" }: { state: PlannerState; className?: string }) {
  const { tr } = useLang();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}><DevicesIcon className="size-5" aria-hidden />{tr("افتح على جهاز تاني", "Open on another device")}</button>
      {open && <SendSheet state={state} onClose={() => setOpen(false)} />}
    </>
  );
}

function SendSheet({ state, onClose }: { state: PlannerState; onClose: () => void }) {
  const { tr } = useLang();
  const [made, setMade] = useState<{ link: string; code: { path: string; size: number } | null } | "failed" | null>(null);

  useEffect(() => {
    let current = true;
    const make = async () => {
      const link = `${location.origin}/${MARK}${await pack(state)}`;
      if (current) setMade({ link, code: await draw(link).catch(() => null) });
    };
    make().catch(() => current && setMade("failed"));
    return () => {
      current = false;
    };
  }, [state]);

  const copy = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      notify("success", tr("اللينك اتنسخ", "Link copied"), { text: tr("افتحه على الجهاز التاني.", "Open it on the other device.") });
      onClose();
    } catch {
      document.querySelector<HTMLInputElement>("#transfer-link")?.select();
    }
  };

  return (
    <Sheet title={tr("افتح خطتك على جهاز تاني", "Open your plan on another device")} onClose={onClose}>
      <p className="mt-1 text-sm text-muted">{tr("امسح الكود بكاميرا الموبايل، أو ابعت اللينك لنفسك. هتلاقي نفس موادك ودرجاتك وخطتك، من غير حساب.", "Scan the code with your phone's camera, or send yourself the link. You will find the same courses, grades and plan, with no account.")}</p>

      {made === "failed" ? (
        <p role="alert" className="mt-4 rounded-xl bg-bad-soft p-3 text-sm text-bad">{tr("المتصفح ده قديم ومش بيعرف يعمل اللينك. استخدم النسخة الاحتياطية من الإعدادات.", "This browser is too old to make the link. Use the backup in Settings instead.")}</p>
      ) : (
        <>
          <div className="mx-auto mt-4 grid aspect-square w-full max-w-64 place-items-center rounded-2xl border border-line bg-white p-2">
            {made?.code ? (
              <svg viewBox={`-4 -4 ${made.code.size + 8} ${made.code.size + 8}`} role="img" aria-label={tr("كود QR بيفتح خطتك", "QR code that opens your plan")} className="w-full" shapeRendering="crispEdges"><path d={made.code.path} fill="#000" /></svg>
            ) : made ? (
              <p className="p-4 text-center text-sm text-slate-600">{tr("خطتك أكبر من إنها تدخل في كود. استخدم اللينك.", "Your plan is too big for a code. Use the link.")}</p>
            ) : <span className="size-full animate-pulse rounded-xl bg-slate-100" />}
          </div>
          <input id="transfer-link" readOnly dir="ltr" className="field mt-4 truncate text-muted!" aria-label={tr("لينك خطتك", "Link to your plan")} value={made?.link ?? ""} onFocus={(e) => e.target.select()} />
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={!made} className="btn btn-main flex-1" onClick={() => made && copy(made.link)}><CopyIcon className="size-4" aria-hidden />{tr("انسخ اللينك", "Copy link")}</button>
            {typeof navigator.share === "function" && (
              <button type="button" disabled={!made} className="btn btn-quiet flex-1" onClick={() => made && navigator.share({ title: tr("خطتي في مخطِّط AOU", "My AOU Planner plan"), url: made.link }).catch(() => {})}><ShareIcon className="size-4" aria-hidden />{tr("شارك", "Share")}</button>
            )}
          </div>
        </>
      )}
      <ul className="mt-4 space-y-1.5 rounded-xl bg-sunken p-3 text-xs leading-relaxed text-muted">
        <li>{tr("أي حد معاه اللينك أو الكود هيشوف موادك ودرجاتك، فابعته للي تثق فيه بس.", "Anyone with the link or code can see your courses and grades, so share it only with people you trust.")}</li>
        <li>{tr("بينقل نسخة من خطتك دلوقتي. لو عدّلت بعدها على جهاز، ابعت لينك جديد للتاني.", "It carries a copy of your plan as it is now. If you change it later on one device, send a new link to the other.")}</li>
      </ul>
    </Sheet>
  );
}

async function draw(text: string) {
  const { default: qrcode } = await import("qrcode-generator");
  const qr = qrcode(0, "L");
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  let path = "";
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (qr.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
  return { path, size };
}

/** Notices a plan arriving in the address, and asks before it replaces anything. */
export function PlanFromLink({ state }: { state: PlannerState }) {
  const { tr, count } = useLang();
  const [arrived, setArrived] = useState<PlannerState | null>(null);

  useEffect(() => {
    const look = async () => {
      if (!location.hash.startsWith(MARK)) return;
      const text = location.hash.slice(MARK.length);
      // Grades should not stay in the address bar, or in the history.
      history.replaceState(history.state, "", location.pathname + location.search);
      const next = await unpack(text);
      if (next) setArrived(next);
      else notify("error", tr("اللينك ده ناقص أو مش سليم", "That link is incomplete or damaged"), { text: tr("انسخه تاني من الجهاز الأول. بياناتك هنا زي ما هي.", "Copy it again from the first device. Your data here was not changed.") });
    };
    void look();
    window.addEventListener("hashchange", look);
    return () => window.removeEventListener("hashchange", look);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once; the words follow the language when it is read
  }, []);

  if (!arrived) return null;
  const hours = hoursBy(arrived.courses);
  const { cgpa } = gpa(arrived.courses);
  const accept = () => {
    const undo = setState(() => arrived);
    setArrived(null);
    notify("success", tr("خطتك اتفتحت هنا", "Your plan is open here"), { text: tr("واتحفظت على الجهاز ده.", "It is saved on this device."), undo: state.onboarded ? undo : undefined, duration: 10000 });
  };
  return (
    <Sheet title={tr("فيه خطة جاية من جهاز تاني", "A plan from another device")} onClose={() => setArrived(null)}>
      <p className="mt-1 text-sm text-muted">{tr(...MAJOR[majorOf(arrived)])}</p>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        {[
          [tr("خلصت", "Completed"), count(arrived.courses.filter((c) => c.status === "done" && !isExtra(c)).length, "course")],
          [tr("الساعات", "Hours"), tr(`${hours.done} من ${hours.total}`, `${hours.done} of ${hours.total}`)],
          [tr("المعدل", "GPA"), cgpa === null ? "—" : cgpa.toFixed(2)],
        ].map(([name, value]) => <div key={name} className="rounded-xl bg-sunken p-3"><dt className="text-xs text-muted">{name}</dt><dd className="mt-0.5 text-sm font-semibold">{value}</dd></div>)}
      </dl>
      {state.onboarded && (
        <p className="mt-4 flex items-start gap-2 rounded-xl bg-warn-soft p-3 text-sm text-warn-text"><InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />{tr("الجهاز ده عليه خطة أصلًا، والجديدة هتاخد مكانها.", "This device already has a plan. The new one will replace it.")}</p>
      )}
      <div className="mt-5 flex gap-2">
        <button type="button" className="btn btn-main flex-1" onClick={accept}>{state.onboarded ? tr("بدّل بالخطة الجديدة", "Replace with the new plan") : tr("افتح الخطة هنا", "Open the plan here")}</button>
        <button type="button" className="btn btn-quiet" onClick={() => setArrived(null)}>{tr("لأ", "No")}</button>
      </div>
    </Sheet>
  );
}
