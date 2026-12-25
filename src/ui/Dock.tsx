"use client";

import { clsx } from "clsx";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useSyncExternalStore, type CSSProperties } from "react";
import type { Icon } from "./icons";
import { useLang } from "./prefs";

export interface DockLink { href: string; icon: Icon; ar: string; en: string; short?: [string, string] }
export interface DockProps { links: DockLink[]; path: string }

/** Below the width where the sidebar takes over. Wider screens never download the glass. */
const PHONE = "(max-width: 1023px)";
const onWidth = (listener: () => void) => {
  const media = matchMedia(PHONE);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
};

/** The same tabs without glass, for when it cannot be downloaded: offline, or a bad connection. */
function PlainDock({ links, path }: DockProps) {
  const { tr } = useLang();
  const active = links.findIndex((l) => l.href === path);
  return (
    <nav aria-label={tr("الرئيسي", "Main")} className="layer-tabs grid max-w-md grid-cols-4 rounded-[22px] border border-line bg-surface p-1.5 shadow-[0_10px_30px_-8px_rgb(15_23_42/0.28)] short:rounded-2xl short:p-1 lg:hidden dark:shadow-[0_10px_30px_-8px_rgb(0_0_0/0.8)] print:hidden">
      {active >= 0 && (
        <span aria-hidden className="absolute inset-1.5 short:inset-1">
          <span className="absolute inset-y-0 start-(--at) w-1/4 rounded-2xl bg-brand-soft transition-[inset-inline-start] duration-400 ease-(--spring) short:rounded-xl" style={{ "--at": `${active * 25}%` } as CSSProperties} />
        </span>
      )}
      {links.map(({ href, icon: Icon, ar, en, short = [ar, en] }) => {
        const on = path === href;
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined} aria-label={tr(ar, en)}
            className={clsx("relative flex min-w-0 before:absolute before:inset-x-0 before:-inset-y-1.5 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] leading-none transition-[color,scale] duration-200 active:scale-95 short:flex-row short:gap-1.5", on ? "font-semibold text-brand" : "font-medium text-muted")}>
            <Icon className={clsx("size-6 shrink-0 short:size-5", on && "tab-hop")} aria-hidden />
            <span className="max-w-full truncate leading-normal">{tr(...short)}</span>
          </Link>
        );
      })}
    </nav>
  );
}

const GlassDock = dynamic(() => import("./GlassDock").catch(() => ({ default: PlainDock })), { ssr: false });

export function Dock(props: DockProps) {
  const phone = useSyncExternalStore(onWidth, () => matchMedia(PHONE).matches, () => false);
  return phone && <GlassDock {...props} />;
}
