import type { CSSProperties, ReactNode } from "react";

/**
 * One plain picture for each job done while a plan is prepared: the site's blue, with gold for the result.
 * Classes from globals.css move the shapes. `at(n)` starts one n tenths of a second in.
 */
const at = (tenths: number) => ({ "--at": `${tenths / 10}s` }) as CSSProperties;

const BLUE = "var(--brand)", GOLD = "#fbbf24";
const tick = { fill: "none", stroke: "#fff", strokeWidth: 5, strokeLinecap: "round", strokeLinejoin: "round", pathLength: 1 } as const;

const Grades = (
  <>
    <rect className="art-grow" x="30" y="66" width="16" height="26" rx="6" fill={BLUE} fillOpacity=".35" style={at(0)} />
    <rect className="art-grow" x="52" y="48" width="16" height="44" rx="6" fill={BLUE} style={at(1.5)} />
    <rect className="art-grow" x="74" y="28" width="16" height="64" rx="6" fill={GOLD} style={at(3)} />
  </>
);

const Links = (
  <>
    <path className="art-draw" pathLength={1} d="M42 60h36" stroke={BLUE} strokeOpacity=".35" strokeWidth="6" style={at(2)} />
    <g className="art-pop" style={at(0)}><circle cx="36" cy="60" r="17" fill={BLUE} /></g>
    <path className="art-draw" {...tick} d="M29 60l5 5 9-10" style={at(2)} />
    <g className="art-pop" style={at(5)}><circle cx="84" cy="60" r="17" fill={GOLD} /></g>
    <path className="art-draw" {...tick} d="M77 60l5 5 9-10" style={at(7)} />
  </>
);

/** The blocks of the logo, falling into place. */
const Terms = (
  <>
    {([[28, 75, 30, 0.35, 0], [62, 75, 30, 0.35, 1], [28, 53, 40, 1, 2.5], [72, 53, 20, 0.6, 3.5], [28, 31, 20, 0.6, 5]] as const).map(([x, y, w, opacity, t]) => (
      <rect key={`${x} ${y}`} className="art-drop" x={x} y={y} width={w} height="17" rx="6" fill={BLUE} fillOpacity={opacity} style={at(t)} />
    ))}
    <rect className="art-drop" x="52" y="31" width="40" height="17" rx="6" fill={GOLD} style={at(6)} />
  </>
);

const Calendar = (
  <>
    <rect x="28" y="32" width="64" height="60" rx="13" fill={BLUE} fillOpacity=".22" />
    <path d="M28 45a13 13 0 0 1 13-13h38a13 13 0 0 1 13 13v5H28z" fill={BLUE} />
    <path d="M45 26v11M75 26v11" stroke={BLUE} strokeWidth="6" strokeLinecap="round" />
    <g className="art-pop" style={at(3)}><circle cx="60" cy="71" r="14" fill={GOLD} /></g>
    <path className="art-draw" {...tick} strokeWidth={4.5} d="M54 71l4.5 4.5 8-9" style={at(6)} />
  </>
);

const Cap = (
  <g className="art-lift">
    <path d="M40 62v16c0 6 9 10 20 10s20-4 20-10V62z" fill={BLUE} fillOpacity=".5" />
    <path d="M57 36.5a7 7 0 0 1 6 0l32 14.5a3.5 3.5 0 0 1 0 6.4L63 72a7 7 0 0 1-6 0L25 57.4a3.5 3.5 0 0 1 0-6.4z" fill={BLUE} />
    <g className="art-swing"><path d="M91 56v20" stroke={GOLD} strokeWidth="4.5" strokeLinecap="round" /><circle cx="91" cy="79" r="5" fill={GOLD} /></g>
  </g>
);

export const SCENES: ReactNode[] = [Grades, Links, Terms, Calendar, Cap];

export function PreparingArt({ scene }: { scene: number }) {
  return (
    <svg viewBox="0 0 120 120" className="art mx-auto size-44" aria-hidden>
      <circle cx="60" cy="60" r="58" fill="var(--brand-soft)" />
      {/* A new key makes each picture play from its start. */}
      <g key={scene} className="art-scene">{SCENES[scene]}</g>
    </svg>
  );
}
