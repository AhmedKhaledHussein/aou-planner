"use client";

import { clsx } from "clsx";
import type { ComponentProps } from "react";
import { courseName, shortCode } from "@/core/catalog";
import type { Course } from "@/core/types";
import { useLang } from "./prefs";
import { GripIcon, PinIcon } from "./icons";

const PLAIN = "border-line border-t-muted/40 bg-surface text-ink";
const TONE = {
  done: "border-ok/25 border-t-ok bg-ok-soft text-ok-text",
  deferred: "border-warn/40 border-t-warn bg-warn-soft text-warn-text",
  registered: "border-brand/25 border-t-brand bg-brand-soft text-brand",
  todo: PLAIN,
  failed: "border-bad/30 border-t-bad bg-bad-soft text-bad",
  withdrawn: PLAIN,
};

interface Props extends ComponentProps<"button"> {
  course: Course;
  pinned?: boolean;
  problem?: boolean;
  /** Shows the handle that says the course can be moved. */
  grip?: boolean;
}

/** A course drawn as wide as its credit hours, or as a full row on phones, where that would be too narrow to read. */
export function Block({ course, pinned, problem, grip, className, style, ...rest }: Props) {
  const { lang, count } = useLang();
  const name = courseName(course, lang);
  const label = `${shortCode(course.code, lang)}، ${name}، ${count(course.hours, "hour")}`;
  return (
    <button
      type="button"
      title={`${name} (${count(course.hours, "hour")})`}
      aria-label={label}
      className={clsx(
        "@container m-0.5 min-w-0 overflow-hidden rounded-[10px] border border-t-[3px] text-start shadow-sm transition-[translate,box-shadow,opacity] duration-200 hover:-translate-y-0.5 hover:shadow-md max-sm:m-0 max-sm:min-h-12 max-sm:rounded-xl max-sm:border-t",
        problem ? TONE.failed : TONE[course.status],
        grip && "select-none [-webkit-touch-callout:none]",
        className,
      )}
      style={{ gridColumn: `span ${course.hours}`, ...style }}
      {...rest}
    >
      <span className="flex items-center gap-2.5 px-3 py-1.5 sm:hidden">
        <b className="w-[4.25rem] shrink-0 text-[13px] font-semibold leading-tight [overflow-wrap:anywhere]"><bdi>{shortCode(course.code, lang)}</bdi></b>
        <span className="line-clamp-2 min-w-0 flex-1 text-[13px] leading-snug">{name}</span>
        {pinned && <PinIcon className="size-3.5 shrink-0 text-brand" />}
        <span className="shrink-0 rounded-full bg-sunken px-2 py-0.5 text-[11px] font-semibold tabular-nums text-muted">{course.hours}</span>
        {grip && <GripIcon className="-me-1 size-4 shrink-0 text-muted/70" />}
      </span>
      <span className="flex h-full flex-col justify-center px-1 max-sm:hidden @min-[5rem]:px-2.5">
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
