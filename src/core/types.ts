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

export interface Course {
  code: string;
  name: string;
  hours: number;
  difficulty: Difficulty;
  status: Status;
  prereqs: string[];
  /** Position in the official study plan (not when it was actually taken). */
  year: number;
  semester: number;
  grade?: Grade;
  /** When a deferred final exam will be sat. */
  finalTerm?: number;
}

export interface Settings {
  mode: Mode;
  maxHours: number;
  includeSummer: boolean;
  summerMaxHours: number;
  targetGpa: number;
  /** Term the registered courses belong to. Undefined = the current term. */
  registeredTerm?: number;
  /** First term to plan. Undefined = the next one. */
  startTerm?: number;
}

export interface PlannerState {
  version: 2;
  onboarded: boolean;
  courses: Course[];
  settings: Settings;
  /** Course code → term index the student fixed it to. */
  pins: Record<string, number>;
}
