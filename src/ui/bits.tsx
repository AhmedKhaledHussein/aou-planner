"use client";

import { clsx } from "clsx";
import type { CSSProperties, ReactNode } from "react";
import type { Difficulty, Status } from "@/core/types";
import { DIFFICULTY, STATUS } from "./labels";
import { CountUp } from "./motion";
import { useLang } from "./prefs";
import type { Icon as IconType } from "./icons";

export type Tone = "brand" | "ok" | "warn" | "bad" | "plain";

export const TONES: Record<Tone, string> = {
  brand: "bg-brand-soft text-brand",
  ok: "bg-ok-soft text-ok-text",
  warn: "bg-warn-soft text-warn-text",
  bad: "bg-bad-soft text-bad",
  plain: "bg-sunken text-muted",
};

export function StatCard({ title, value, hint, icon: Icon, tone, index = 0, className }: { title: string; className?: string; value: ReactNode; index?: number; hint?: string; icon: IconType; tone: Tone }) {
  return (
    <div className={clsx("panel lift rise group flex items-start justify-between gap-2 p-3.5 sm:p-4", className)} style={{ "--i": index } as CSSProperties}>
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted">{title}</p>
        <p className="mt-1 whitespace-nowrap text-lg font-semibold tabular-nums sm:text-2xl">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      </div>
      <span className={clsx("grid size-9 shrink-0 place-items-center rounded-xl transition-transform sm:size-10 sm:rounded-2xl duration-300 group-hover:-rotate-6 group-hover:scale-110", TONES[tone])}><Icon className="size-[22px]" /></span>
    </div>
  );
}

/** `ahead` is where the current registration will take the student, drawn behind what is earned. */
export function ProgressRing({ percent, ahead, label }: { percent: number; ahead: number; label: string }) {
  const r = 44;
  const length = 2 * Math.PI * r;
  const arc = (value: number, stroke: string) => value > 0 && (
    <circle cx="50" cy="50" r={r} fill="none" strokeWidth="9" strokeLinecap="round" stroke={stroke} className="ring-draw transition-[stroke-dashoffset] duration-1000"
      style={{ "--length": length } as CSSProperties} strokeDasharray={length} strokeDashoffset={length * (1 - value / 100)} />
  );
  return (
    <div className="relative grid size-24 shrink-0 min-[360px]:size-[7.5rem] sm:size-36 place-items-center">
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90 rtl:-scale-y-100" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="9" className="stroke-sunken" />
        {ahead > percent && arc(ahead, "var(--brand)")}
        {arc(percent, "var(--ok)")}
      </svg>
      <div className="text-center">
        <b className="block text-2xl font-semibold leading-tight sm:text-3xl"><CountUp value={percent} />%</b>
        <span className="text-[10px] text-muted min-[360px]:text-[11px] sm:text-xs">{label}</span>
      </div>
    </div>
  );
}

const badge = "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium";
const STATUS_TONE: Record<Status, Tone> = { done: "ok", registered: "brand", todo: "plain", failed: "bad", withdrawn: "plain", deferred: "warn" };
const DIFFICULTY_TONE: Record<Difficulty, Tone> = { 1: "ok", 2: "ok", 3: "warn", 4: "bad", 5: "bad" };

export function StatusBadge({ status }: { status: Status }) {
  const { tr } = useLang();
  return <span className={clsx(badge, TONES[STATUS_TONE[status]])}>{tr(...STATUS[status])}</span>;
}

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  const { tr } = useLang();
  return <span className={clsx(badge, TONES[DIFFICULTY_TONE[difficulty]])}>{tr(...DIFFICULTY[difficulty])}</span>;
}
