"use client";

import { clsx } from "clsx";
import type { CSSProperties } from "react";
import { toast } from "sonner";
import { TONES, type Tone } from "./bits";
import { useLang } from "./prefs";
import { CloseIcon, InfoIcon, TrashIcon, UndoIcon, WarningIcon } from "./icons";

type Kind = "success" | "info" | "removed" | "error";

interface Options {
  text?: string;
  undo?: () => void;
  duration?: number;
}

const LOOK: Record<Kind, { tone: Tone; bar: string; glow: string }> = {
  success: { tone: "ok", bar: "bg-ok", glow: "from-ok/12" },
  info: { tone: "brand", bar: "bg-brand", glow: "from-brand/12" },
  removed: { tone: "warn", bar: "bg-warn", glow: "from-warn/12" },
  error: { tone: "bad", bar: "bg-bad", glow: "from-bad/12" },
};

export function notify(kind: Kind, title: string, { text, undo, duration = undo ? 7000 : 5000 }: Options = {}) {
  toast.custom((id) => <Card id={id} kind={kind} title={title} text={text} undo={undo} duration={duration} />, { duration });
}

function Card({ id, kind, title, text, undo, duration }: Options & { id: string | number; kind: Kind; title: string }) {
  const { tr } = useLang();
  const { tone, bar, glow } = LOOK[kind];
  return (
    <div role={kind === "error" ? "alert" : undefined} className="relative w-full overflow-hidden rounded-[20px] border border-line bg-surface text-ink shadow-[0_20px_50px_-12px_rgba(15,23,42,0.35)] sm:w-[25rem]">
      <div className={clsx("flex items-center gap-3 bg-linear-to-l to-transparent to-60% p-3 ps-3.5 ltr:bg-linear-to-r", glow)}>
        <span className={clsx("notice-icon grid size-10 shrink-0 place-items-center rounded-2xl", TONES[tone], kind === "error" && "notice-shake")}>
          {kind === "success" ? (
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path className="notice-check" pathLength="1" d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          ) : kind === "info" ? <InfoIcon className="size-5" aria-hidden /> : kind === "removed" ? <TrashIcon className="size-5" aria-hidden /> : <WarningIcon className="size-5" aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-snug">{title}</p>
          {text && <p className="mt-0.5 text-xs leading-relaxed text-muted">{text}</p>}
        </div>
        {undo && (
          <button type="button" onClick={() => { undo(); toast.dismiss(id); }} className="flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl bg-brand-soft px-3 text-xs font-semibold text-brand transition-transform active:scale-95">
            <UndoIcon className="size-3.5 ltr:-scale-x-100 rtl:scale-x-100" aria-hidden />{tr("رجّعها", "Undo")}
          </button>
        )}
        <button type="button" onClick={() => toast.dismiss(id)} aria-label={tr("اقفل الإشعار", "Dismiss")} className="-ms-1 grid size-9 shrink-0 place-items-center rounded-xl text-muted hover:bg-sunken hover:text-ink">
          <CloseIcon className="size-4" aria-hidden />
        </button>
      </div>
      <span aria-hidden className={clsx("notice-time absolute inset-x-0 bottom-0 h-[3px] opacity-70", bar)} style={{ "--time": `${duration}ms` } as CSSProperties} />
    </div>
  );
}
