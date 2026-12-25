import type { ReactNode, SVGProps } from "react";

/**
 * The site's own icons: solid shapes in two strengths of the text colour, on a 24 × 24 grid.
 * `soft` shapes sit behind, `solid` ones in front. Lines are for marks and arrows.
 */
const solid = { fill: "currentColor", stroke: "none" };
const soft = { fill: "currentColor", fillOpacity: 0.32, stroke: "none" };
const line = { strokeWidth: 2.3 };
const softLine = { strokeWidth: 2.4, strokeOpacity: 0.4 };

export type Icon = (props: SVGProps<SVGSVGElement>) => ReactNode;

const icon = (shapes: ReactNode): Icon =>
  function SiteIcon(props) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden {...props}>
        {shapes}
      </svg>
    );
  };

/* Pages */
export const HomeIcon = icon(<><path {...soft} d="M5 10.5V18a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-7.5L12 4.5z" /><path {...line} d="M3 11l7.7-6.7a2 2 0 0 1 2.6 0L21 11" /><rect {...solid} x="9.7" y="14" width="4.6" height="7" rx="1.3" /></>);
export const PlanIcon = icon(<><path {...softLine} d="M8.5 18.5H14a3 3 0 0 0 3-3v-1" /><circle {...solid} cx="5.5" cy="18.5" r="3" /><path {...solid} fillRule="evenodd" d="M17 2.5a4.7 4.7 0 0 0-4.7 4.7c0 3.5 4.7 7.3 4.7 7.3s4.7-3.8 4.7-7.3A4.7 4.7 0 0 0 17 2.5zm0 3a1.7 1.7 0 1 1 0 3.4 1.7 1.7 0 0 1 0-3.4z" /></>);
export const CoursesIcon = icon(<><path {...soft} d="M11.3 6.3C9.3 5 6.8 4.5 4 4.5A1.5 1.5 0 0 0 2.5 6v11A1.5 1.5 0 0 0 4 18.5c2.8 0 5.3.5 7.3 1.8z" /><path {...solid} d="M12.7 6.3c2-1.3 4.5-1.8 7.3-1.8A1.5 1.5 0 0 1 21.5 6v11a1.5 1.5 0 0 1-1.5 1.5c-2.8 0-5.3.5-7.3 1.8z" /></>);
export const SettingsIcon = icon(<><path {...softLine} d="M3.5 7h17M3.5 17h17" /><circle {...solid} cx="8.5" cy="7" r="3.4" /><circle {...solid} cx="15.5" cy="17" r="3.4" /></>);

/* Study */
export const CapIcon = icon(<><path {...soft} d="M5.5 11v5c0 1.9 2.9 3.4 6.5 3.4s6.5-1.5 6.5-3.4v-5z" /><path {...solid} d="M11.2 4.2a1.8 1.8 0 0 1 1.6 0l8.6 4a.9.9 0 0 1 0 1.6l-8.6 4a1.8 1.8 0 0 1-1.6 0l-8.6-4a.9.9 0 0 1 0-1.6z" /><path d="M21.2 9.5v5.5" strokeWidth="1.8" /></>);
export const SparkIcon = icon(<><path {...solid} d="M10 3.5l2 5.5 5.5 2-5.5 2-2 5.5L8 13l-5.5-2L8 9z" /><path {...soft} fillOpacity={0.5} d="M18.5 2.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9zM18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z" /></>);
export const GpaIcon = icon(<><path {...soft} d="M3.5 15.5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1V21h-4zM10 13a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v8h-4zM16.5 10.5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1V21h-4z" /><path {...line} d="M3.5 10L9 6l3.5 2.2L19.5 3.5M15.5 3h4.5v4.3" /></>);
export const CalendarIcon = icon(<><rect {...soft} x="3" y="4.5" width="18" height="17" rx="4" /><path {...solid} d="M3 10V8.5a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4V10z" /><path {...line} d="M8 2.5V6M16 2.5V6M8.8 15.5l2.3 2.3 4.2-4.3" /></>);
export const ClockIcon = icon(<><circle {...soft} cx="12" cy="12" r="9.5" /><path {...line} d="M12 7v5.2l3.4 2" /></>);
export const HourglassIcon = icon(<><path {...soft} d="M7 3h10v3.5c0 2.5-3 4-3 5.5s3 3 3 5.5V21H7v-3.5c0-2.5 3-4 3-5.5S7 9 7 6.5z" /><path {...line} d="M6 3h12M6 21h12" /><path {...solid} d="M8.3 20.5c0-2.3 2.2-3.7 3.7-3.7s3.7 1.4 3.7 3.7zM9 7h6c-.6 1.5-2 2.3-3 3.3C11 9.3 9.6 8.5 9 7z" /></>);
export const NotesIcon = icon(<><rect {...soft} x="3" y="2.5" width="14" height="19" rx="3.5" /><path {...line} d="M7 7.5h6M7 11.5h3.5" /><path {...solid} d="M12 20.5l.7-3.7 6.6-6.6a2 2 0 0 1 2.9 2.9l-6.6 6.6z" /></>);
export const CalculatorIcon = icon(<><rect {...soft} x="4" y="2.5" width="16" height="19" rx="3.8" /><rect {...solid} x="7.5" y="5.8" width="9" height="4" rx="1.2" /><path d="M8.5 13.7h.01M12 13.7h.01M15.5 13.7h.01M8.5 17.5h.01M12 17.5h.01M15.5 17.5h.01" strokeWidth="2.5" /></>);

/* Plan styles */
export const RocketIcon = icon(<><path {...soft} fillOpacity={0.55} d="M7 11.5l-3.5 3.3V19L7 16.8zM17 11.5l3.5 3.3V19L17 16.8zM9.3 17.8h5.4L12 22.5z" /><path {...solid} fillRule="evenodd" d="M12 1.8c3.5 2.5 5.2 6 5.2 9.7v5H6.8v-5c0-3.7 1.7-7.2 5.2-9.7zm0 6a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" /></>);
export const ScalesIcon = icon(<><path {...soft} fillOpacity={0.45} d="M5.8 6.5L2 13.5h7.6zM18.2 6.5l-3.8 7H22z" /><path {...line} d="M12 3v17.5M8 20.5h8M5 6.3h14" /><path {...solid} d="M1.8 13.5h8a4 4 0 0 1-8 0zM14.2 13.5h8a4 4 0 0 1-8 0z" /></>);
export const TargetIcon = icon(<><circle {...soft} cx="12" cy="12" r="9.8" /><circle cx="12" cy="12" r="6" strokeWidth="2.2" /><circle {...solid} cx="12" cy="12" r="2.3" /></>);

/* States */
export const DoneIcon = icon(<><circle {...soft} cx="12" cy="12" r="9.5" /><path d="M7.8 12.4l3 3 5.5-6.2" strokeWidth="2.6" /></>);
export const LockIcon = icon(<><path d="M7.7 10.5V7.7a4.3 4.3 0 0 1 8.6 0v2.8" strokeWidth="2.6" strokeOpacity="0.5" /><path {...solid} fillRule="evenodd" d="M7.5 9.8h9A3.5 3.5 0 0 1 20 13.3v4.7a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 18v-4.7a3.5 3.5 0 0 1 3.5-3.5zm4.5 3.9a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6z" /></>);
export const PinIcon = icon(<><path d="M12 15.5v6" strokeWidth="2.4" strokeOpacity="0.5" /><path {...solid} d="M8 2.5h8a1 1 0 0 1 .9 1.4L15.5 7v3.5l2.7 2.8a1 1 0 0 1 .3.7v.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V14a1 1 0 0 1 .3-.7l2.7-2.8V7L7.1 3.9A1 1 0 0 1 8 2.5z" /></>);
export const InfoIcon = icon(<><circle {...soft} cx="12" cy="12" r="9.5" /><circle {...solid} cx="12" cy="7.7" r="1.5" /><path d="M12 11.7v5" strokeWidth="2.6" /></>);
export const WarningIcon = icon(<><path {...soft} d="M9.9 3.9a2.4 2.4 0 0 1 4.2 0l7.5 13.2a2.4 2.4 0 0 1-2.1 3.6h-15a2.4 2.4 0 0 1-2.1-3.6z" /><path d="M12 8.8v4.4" strokeWidth="2.6" /><circle {...solid} cx="12" cy="17" r="1.5" /></>);

export const GripIcon = icon(<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" strokeWidth="3" />);

/* Tools */
export const SunIcon = icon(<><path {...softLine} strokeOpacity={0.55} d="M12 2v1.5M12 20.5V22M2 12h1.5M20.5 12H22M4.9 4.9L6 6M18 18l1.1 1.1M19.1 4.9L18 6M6 18l-1.1 1.1" /><circle {...solid} cx="12" cy="12" r="5" /></>);
export const MoonIcon = icon(<><path {...solid} d="M20.3 14.6A8.8 8.8 0 0 1 9.4 3.7a.7.7 0 0 0-.9-.9 9.8 9.8 0 1 0 12.7 12.7.7.7 0 0 0-.9-.9z" /><path {...soft} fillOpacity={0.5} d="M17 2.5l1.1 2.9L21 6.5l-2.9 1.1L17 10.5l-1.1-2.9L13 6.5l2.9-1.1z" /></>);
export const PrinterIcon = icon(<><path {...soft} d="M6 7.5h12a3.5 3.5 0 0 1 3.5 3.5v4a3.5 3.5 0 0 1-3.5 3.5H6A3.5 3.5 0 0 1 2.5 15v-4A3.5 3.5 0 0 1 6 7.5z" /><path {...solid} d="M8.5 2.5h7A1.5 1.5 0 0 1 17 4v3.5H7V4a1.5 1.5 0 0 1 1.5-1.5z" /><rect {...solid} x="7" y="13" width="10" height="8.5" rx="1.6" /></>);
export const SearchIcon = icon(<><circle {...soft} fillOpacity={0.2} cx="10.5" cy="10.5" r="7" /><circle cx="10.5" cy="10.5" r="7" strokeWidth="2.2" /><path d="M16 16l5 5" strokeWidth="2.8" /></>);
export const TrashIcon = icon(<><path {...soft} d="M5.3 7.5h13.4l-.9 11A3.3 3.3 0 0 1 14.5 21.5h-5a3.3 3.3 0 0 1-3.3-3z" /><path {...line} d="M3.8 6.5h16.4M9 6V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V6M10 11.5v5.5M14 11.5v5.5" /></>);
const TRAY = "M2.5 14H7a5 5 0 0 0 10 0h4.5v3.5a4 4 0 0 1-4 4h-11a4 4 0 0 1-4-4z";
export const UploadIcon = icon(<><path {...soft} d={TRAY} /><path {...line} d="M12 15V3M7.5 7.5L12 3l4.5 4.5" /></>);
export const DownloadIcon = icon(<><path {...soft} d={TRAY} /><path {...line} d="M12 3v12M7.5 10.5L12 15l4.5-4.5" /></>);
export const LanguageIcon = icon(<><circle {...soft} cx="12" cy="12" r="9.5" /><path d="M3.6 12h16.8M12 3.6c2.5 2.4 3.7 5.2 3.7 8.4s-1.2 6-3.7 8.4c-2.5-2.4-3.7-5.2-3.7-8.4s1.2-6 3.7-8.4z" strokeWidth="1.9" /></>);
export const AppearanceIcon = icon(<><circle {...soft} cx="12" cy="12" r="9.5" /><path {...solid} d="M12 2.5a9.5 9.5 0 0 1 0 19z" /></>);
export const BackupIcon = icon(<><path {...soft} d="M4 8h16v9.5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" /><rect {...solid} x="2.3" y="3" width="19.4" height="6" rx="2" /><path {...line} d="M9.7 13.5h4.6" /></>);

/* Marks */
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" strokeWidth="2.6" />);
export const MinusIcon = icon(<path d="M5 12h14" strokeWidth="2.6" />);
export const CloseIcon = icon(<path d="M6 6l12 12M18 6L6 18" strokeWidth="2.5" />);
export const CheckIcon = icon(<path d="M5 12.5l4.7 4.7L19 7.3" strokeWidth="3.4" />);
export const ChevronIcon = icon(<path d="M6 9.5l6 6 6-6" strokeWidth="2.6" />);
export const UndoIcon = icon(<path {...line} d="M8.5 4.5L4 9l4.5 4.5M4.5 9H14a5.5 5.5 0 0 1 0 11h-3" />);
export const RetakeIcon = icon(<path d="M19.5 12.5a7.5 7.5 0 1 1-2-5.5L19.5 9M19.8 4v5.2h-5.2" strokeWidth="2.8" />);

/* Moving a plan */
export const DevicesIcon = icon(<><rect {...soft} x="2" y="3.5" width="16.5" height="12.5" rx="3" /><path {...line} d="M5.5 20h6" /><rect {...solid} x="14" y="9" width="8" height="12.5" rx="2.3" /></>);
export const CopyIcon = icon(<><rect {...soft} x="3" y="3" width="13" height="13" rx="3.5" /><rect {...solid} x="8" y="8" width="13" height="13" rx="3.5" /></>);
export const ShareIcon = icon(<><path {...softLine} d="M7 12l10-6M7 12l10 6" /><circle {...solid} cx="6" cy="12" r="3.2" /><circle {...solid} cx="17.5" cy="5.5" r="3.2" /><circle {...solid} cx="17.5" cy="18.5" r="3.2" /></>);
