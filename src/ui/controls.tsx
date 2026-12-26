"use client";

import { clsx } from "clsx";
import { useEffect, useId, useState } from "react";
import { formatGrade, parseGrade } from "@/core/grades";
import type { Grade, Letter } from "@/core/types";
import { TONES, type Tone } from "./bits";
import { useLang } from "./prefs";
import { MinusIcon, PlusIcon } from "./icons";

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1 rounded-2xl border border-line bg-sunken/70 p-1">
      {options.map((o) => (
        <label
          key={o.value}
          className={clsx(
            "flex min-h-10 flex-1 items-center justify-center whitespace-nowrap rounded-xl px-2 text-sm font-medium transition-[background-color,color,box-shadow] duration-200 has-focus-visible:outline-2 has-focus-visible:outline-brand",
            options.length > 4 && "max-sm:min-w-[30%] max-[359px]:px-1 max-[359px]:text-xs",
            o.value === value ? "bg-surface text-brand shadow-sm" : "text-muted hover:text-ink",
          )}
        >
          <input type="radio" name={name} className="sr-only" checked={o.value === value} onChange={() => onChange(o.value)} />
          {o.label}
        </label>
      ))}
    </div>
  );
}

export function Stepper({ label, value, min, max, onChange }: {
  label: string; value: number; min: number; max: number; onChange: (n: number) => void;
}) {
  const { tr } = useLang();
  const button = "grid size-11 place-items-center rounded-xl border border-line bg-surface transition-transform hover:bg-sunken active:scale-90 disabled:opacity-40";
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <button type="button" className={button} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={tr("قلّل", "Decrease")}>
        <MinusIcon className="size-4" />
      </button>
      <output className="w-9 text-center font-semibold tabular-nums">{value}</output>
      <button type="button" className={button} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={tr("زوّد", "Increase")}>
        <PlusIcon className="size-4" />
      </button>
    </div>
  );
}

const LETTER_TONE: Record<Letter, Tone> = { A: "ok", "B+": "ok", B: "brand", "C+": "brand", C: "warn", D: "warn", F: "bad" };

/** The letter a typed mark is worth, shown inside the end of its field. Nothing for a letter: it is already there. */
export function MarkLetter({ text }: { text: string }) {
  const { tr } = useLang();
  const grade = parseGrade(text);
  if (grade?.numeric === undefined) return null;
  return (
    <span key={grade.letter} dir="ltr" role="status" aria-label={`${tr("التقدير", "Letter grade")} ${grade.letter}`} className={clsx("mark-letter pointer-events-none absolute inset-y-1.5 right-1.5 grid min-w-8 place-items-center rounded-lg px-1.5 text-xs font-bold", TONES[LETTER_TONE[grade.letter]])}>
      {grade.letter}
    </span>
  );
}

/** Takes a mark or a letter, and saves on Enter or when the field is left. */
export function GradeInput({ grade, label, guess, passing, placeholder, className = "w-24 sm:w-28", onCommit }: {
  grade?: Grade;
  label: string;
  /** For a grade that is only expected. It looks the part, and is taken as soon as the typing stops. */
  guess?: boolean;
  /** Refuses an F. */
  passing?: boolean;
  placeholder?: string;
  className?: string;
  onCommit: (grade: Grade | undefined) => void;
}) {
  const { tr } = useLang();
  const saved = formatGrade(grade);
  const [draft, setDraft] = useState({ from: saved, text: saved });
  const text = draft.from === saved ? draft.text : saved;
  const parsed = parseGrade(text);
  const invalid = text.trim() !== "" && (!parsed || (!!passing && parsed.letter === "F"));

  const commit = () => {
    if (invalid || text.trim() === saved) return;
    onCommit(parsed ?? undefined);
  };
  useEffect(() => {
    if (!guess) return;
    const timer = setTimeout(commit, 700);
    return () => clearTimeout(timer);
  });

  return (
    <span className={clsx("block shrink-0", className)}>
      <span className="relative block">
      <input
        className={clsx("field", guess && "border-dashed!", parsed?.numeric === undefined ? "text-center" : "pr-10!", invalid && "border-bad!")}
        dir="ltr"
        autoComplete="off"
        placeholder={placeholder ?? (guess ? tr("متوقع", "Expect") : tr("الدرجة", "Grade"))}
        aria-label={label}
        aria-invalid={invalid}
        value={text}
        onChange={(e) => setDraft({ from: saved, text: e.target.value })}
        onBlur={commit}
        enterKeyHint="done"
        // Leaving the field saves it, and puts the phone keyboard away.
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      <MarkLetter text={text} />
      </span>
      {invalid && <span role="alert" className="mt-1 block text-center text-xs text-bad">{passing ? tr("50–100 أو B+‎", "50–100 or B+") : tr("0–100 أو B+‎", "0–100 or B+")}</span>}
    </span>
  );
}
