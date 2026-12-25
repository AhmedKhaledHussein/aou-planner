"use client";

import { useEffect, useRef } from "react";
import { flushSync } from "react-dom";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Runs a change so that named elements travel to their new place instead of jumping. */
export function glide(change: () => void) {
  if (!document.startViewTransition || calm()) return change();
  const transition = document.startViewTransition(() => flushSync(change));
  // A second change cuts the first one short, which is fine.
  transition.ready.catch(() => {});
}

/** A CSS-safe name for `view-transition-name`; codes can hold spaces or Arabic. */
export const courseTransition = (code: string) => `course-${[...code].map((c) => c.codePointAt(0)!.toString(36)).join("-")}`;

/** A number that counts to its value. The markup always holds the real one. */
export function CountUp({ value, digits = 0 }: { value: number; digits?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  useEffect(() => {
    const el = ref.current;
    const start = from.current;
    from.current = value;
    if (!el || start === value || document.hidden || calm()) return;
    const began = performance.now();
    let frame = 0;
    const finish = () => {
      cancelAnimationFrame(frame);
      el.textContent = value.toFixed(digits);
    };
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, now - began) / 700);
      el.textContent = (start + (value - start) * (1 - (1 - t) ** 3)).toFixed(digits);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // Frames stop in a background tab; the timer still leaves the right number.
    const timer = setTimeout(finish, 900);
    return () => {
      clearTimeout(timer);
      finish();
    };
  }, [value, digits]);
  return <span ref={ref}>{value.toFixed(digits)}</span>;
}
