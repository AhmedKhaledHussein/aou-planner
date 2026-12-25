import { useId } from "react";

/** Terms as rows of course blocks, with graduation as the gold one. Keep in step with app/icon.svg and app/apple-icon.png. */
export function LogoMark({ className }: { className?: string }) {
  const gold = useId();
  return (
    <svg viewBox="9 9 30 30" className={className} fill="#fff" aria-hidden>
      <linearGradient id={gold} x2="1" y2="1"><stop stopColor="#fde047" /><stop offset="1" stopColor="#f59e0b" /></linearGradient>
      <rect x="9.5" y="10" width="18.6" height="8" rx="2.8" />
      <rect x="30.7" y="10" width="7.8" height="8" rx="2.8" fill={`url(#${gold})`} />
      <g fillOpacity=".7"><rect x="9.5" y="20" width="7.8" height="8" rx="2.8" /><rect x="19.9" y="20" width="18.6" height="8" rx="2.8" /></g>
      <g fillOpacity=".42"><rect x="9.5" y="30" width="13.2" height="8" rx="2.8" /><rect x="25.3" y="30" width="13.2" height="8" rx="2.8" /></g>
    </svg>
  );
}

export function Logo() {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-[0.7rem] bg-linear-to-br from-[#4f8dfb] via-[#2563eb] via-55% to-[#1e40af] shadow-md shadow-brand/30">
      <LogoMark className="size-[1.6rem]" />
    </span>
  );
}
