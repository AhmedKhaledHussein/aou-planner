export type Status = "done" | "registered" | "todo" | "failed" | "withdrawn" | "deferred";
export type Letter = "A" | "B+" | "B" | "C+" | "C" | "D" | "F";
export type Mode = "fast" | "balanced" | "gpa";
/** 1 = easy … 5 = very hard */
export type Difficulty = 1 | 2 | 3 | 4 | 5;

export interface Grade {
  letter: Letter;
  /** 0–100, when the student knows the exact mark. */
  numeric?: number;
}

/** The majors of the Faculty of Computer Studies: Computer Science, Artificial Intelligence, Data Science, Cyber Security and Web Development. */
export type Major = "cs" | "ai" | "ds" | "cyber" | "web";

/** The elective places of the study plan, by the code each has until a course is chosen. */
export type ElectiveSlot = "University Elective" | "Faculty Elective" | "Faculty Elective 2";

export interface Course {
  code: string;
  name: string;
  hours: number;
  difficulty: Difficulty;
  status: Status;
  /** Each has to be met. One can name several courses, any of which is enough (see prereqs.ts). */
  prereqs: string[];
  /** Position in the official study plan (not when it was actually taken). */
  year: number;
  semester: number;
  grade?: Grade;
  /** Set once a course was chosen for an elective place, so the choice can be changed. */
  slot?: ElectiveSlot;
  /** "none": a preparatory level, outside the degree's hours and GPA. "exempt": skipped by the placement test, so its hours count but no grade does. */
  credit?: "none" | "exempt";
  /** When a deferred final exam will be sat. */
  finalTerm?: number;
  /** How often it was failed, when that is more than the grade shows. Read it with `failsOf`. */
  fails?: number;
}

export interface Settings {
  /** Whose study plan the courses follow. Undefined = not chosen, which is Computer Science, the only one there was at first. */
  major?: Major;
  mode: Mode;
  /** Hours a term may hold. Choosing a mode sets it (see limits.ts), and the student can change it after. */
  maxHours: number;
  /** Set since `maxHours` means just that. Before, the mode quietly took a share of it. */
  exact?: true;
  /** The study plan whose prerequisites the saved courses follow. Unset before the 2021 plan was matched exactly. */
  rules?: 2021;
  includeSummer: boolean;
  summerMaxHours: number;
  targetGpa: number;
  /** Term the registered courses belong to. Undefined = the current term. */
  registeredTerm?: number;
  /** First term to plan. Undefined = the next one. */
  startTerm?: number;
  /** Level reached in the English placement test (see english.ts). Undefined = not known. */
  english?: 1 | 2 | 3 | 4 | 5 | 6;
}

export interface PlannerState {
  version: 2;
  onboarded: boolean;
  courses: Course[];
  settings: Settings;
  /** Course code → term index the student fixed it to. */
  pins: Record<string, number>;
  /** Courses of an earlier major that the present one leaves out, kept with their grades in case the student goes back. */
  aside?: Course[];
}
