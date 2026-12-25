"use client";

import { clsx } from "clsx";
import type { ComponentProps } from "react";
import { courseName, shortCode } from "@/core/catalog";
import type { Course } from "@/core/types";
import { useLang } from "./prefs";
import { PinIcon } from "./icons";

const PLAIN = "border-line border-t-muted/40 bg-surface text-ink";
const TONE = {
  done: "border-ok/25 border-t-ok bg-ok-soft text-ok-text",
  registered: "border-brand/25 border-t-brand bg-brand-soft text-brand",
  todo: PLAIN,
  failed: "border-bad/30 border-t-bad bg-bad-soft text-bad",
  withdrawn: PLAIN,
};

interface Props extends ComponentProps<"button"> {
  course: Course;
  pinned?: boolean;
  problem?: boolean;
}

/** A course drawn as wide as its credit hours. */
export function Block({ course, pinned, problem, className, style, ...rest }: Props) {
  const { lang, count } = useLang();
  const name = courseName(course, lang);
  const label = `${shortCode(course.code, lang)}، ${name}، ${count(course.hours, "hour")}`;
  return (
    <button
      type="button"
      title={`${name} (${count(course.hours, "hour")})`}
      aria-label={label}
      className={clsx(
        "@container m-0.5 min-w-0 overflow-hidden rounded-[10px] border border-t-[3px] text-start shadow-sm transition-[translate,box-shadow,opacity] duration-200 hover:-translate-y-0.5 hover:shadow-md",
        problem ? TONE.failed : TONE[course.status],
        className,
      )}
      style={{ gridColumn: `span ${course.hours}`, ...style }}
      {...rest}
    >
      <span className="flex h-full flex-col justify-center px-1 @min-[5rem]:px-2.5">
        <span className="flex items-center justify-center gap-1 @min-[5rem]:justify-start">
          <span className="min-w-0 text-center text-[11px] font-semibold leading-tight @min-[5rem]:truncate @min-[5rem]:text-sm">
            <bdi>{shortCode(course.code, lang)}</bdi>
          </span>
          {pinned && <PinIcon className="hidden size-3 shrink-0 @min-[4rem]:block" aria-hidden />}
        </span>
        <span className="hidden truncate text-xs opacity-80 @min-[7rem]:block">{name}</span>
      </span>
    </button>
  );
}
