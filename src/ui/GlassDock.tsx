"use client";

import { TabBar } from "glisse";
import Link from "next/link";
import { useEffect, useState } from "react";
import { clsx } from "clsx";
import type { DockProps } from "./Dock";
import { useLang } from "./prefs";

/** Bending the page behind the glass is costly, so it waits until scrolling stops. */
function useSteadyScroll() {
  useEffect(() => {
    const root = document.documentElement;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const rest = () => {
      timer = undefined;
      root.removeAttribute("data-glisse-refraction");
    };
    const moving = () => {
      if (!timer) root.setAttribute("data-glisse-refraction", "off");
      clearTimeout(timer);
      timer = setTimeout(rest, 180);
    };
    addEventListener("scroll", moving, { passive: true });
    return () => {
      removeEventListener("scroll", moving);
      clearTimeout(timer);
      rest();
    };
  }, []);
}

/** True while reading down a page. The bar draws back a little, and returns on the way up. */
function useReading(path: string) {
  const [reading, setReading] = useState(false);
  useEffect(() => {
    let last = scrollY;
    let turned = last;
    let down = false;
    const move = () => {
      const y = Math.max(0, scrollY);
      if (y > last !== down) {
        down = y > last;
        turned = last;
      }
      last = y;
      if (y < 24) setReading(false);
      else if (Math.abs(y - turned) > (down ? 30 : 18)) setReading(down);
    };
    addEventListener("scroll", move, { passive: true });
    return () => {
      removeEventListener("scroll", move);
      setReading(false);
    };
  }, [path]);
  return reading;
}

/** The phone tab bar on liquid glass. The selection can be tapped or dragged. */
export default function GlassDock({ links, path }: DockProps) {
  const { lang, tr } = useLang();
  const reading = useReading(path);
  useSteadyScroll();
  const items = links.map(({ href, icon: Icon, ar, en, short = [ar, en] }) => ({
    value: href,
    href,
    label: tr(...short),
    icon: <Icon aria-hidden />,
  }));
  return (
    <div className={clsx("layer-tabs glass-dock lg:hidden print:hidden", reading && "glass-dock-back")}>
      {/* Glisse counts from the left whatever the direction, so Arabic gets a left-to-right bar with its tabs reversed. */}
      <TabBar dir="ltr" aria-label={tr("الرئيسي", "Main")} link={Link} items={lang === "ar" ? items.reverse() : items} value={links.some((l) => l.href === path) ? path : null} />
    </div>
  );
}
