import type { Classification } from "@/core/grades";
import type { Difficulty, Mode, Status } from "@/core/types";

type Pair = [ar: string, en: string];

export const STATUS: Record<Status, Pair> = {
  done: ["مكتملة", "Completed"],
  registered: ["مسجَّلة الآن", "Registered"],
  todo: ["لم تبدأ", "Not started"],
  failed: ["رسوب، تُعاد", "Failed, retake"],
  withdrawn: ["منسحب", "Withdrawn"],
};

export const DIFFICULTY: Record<Difficulty, Pair> = {
  1: ["سهلة", "Easy"],
  2: ["عادية", "Normal"],
  3: ["متوسطة", "Medium"],
  4: ["صعبة", "Hard"],
  5: ["صعبة جدًا", "Very hard"],
};

export const MODE: Record<Mode, Pair> = {
  fast: ["تخرّج أسرع", "Finish sooner"],
  balanced: ["متوازن", "Balanced"],
  gpa: ["معدل أعلى", "Higher GPA"],
};

export const MODE_HINT: Record<Mode, Pair> = {
  fast: ["يملأ كل فصل حتى الحد الأقصى للساعات.", "Fills every term up to your hour limit."],
  balanced: ["حمل أخف قليلًا، ومادتان صعبتان على الأكثر في الفصل.", "A slightly lighter load, with at most two hard courses a term."],
  gpa: ["ثلثا الحد الأقصى تقريبًا، ومادة صعبة واحدة في الفصل.", "About two thirds of the limit, with one hard course a term."],
};

export const CLASS: Record<Classification, Pair> = {
  excellent: ["ممتاز", "Excellent"],
  veryGood: ["جيد جدًا", "Very good"],
  good: ["جيد", "Good"],
  fair: ["مقبول", "Fair"],
  belowMinimum: ["أقل من الحد المطلوب (2.00)", "Below the 2.00 minimum"],
};
