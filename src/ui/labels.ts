import type { Classification } from "@/core/grades";
import type { Difficulty, Mode, Status } from "@/core/types";

type Pair = [ar: string, en: string];

export const STATUS: Record<Status, Pair> = {
  done: ["خلصتها", "Completed"],
  registered: ["مسجّلة", "Registered"],
  todo: ["لسه", "Not started"],
  failed: ["سقوط، هتتعاد", "Failed, retake"],
  withdrawn: ["انسحبت", "Withdrawn"],
  deferred: ["فاينل مؤجّل", "Final deferred"],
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
  fast: ["بيملا كل ترم لحد أقصى ساعات.", "Fills every term up to your hour limit."],
  balanced: ["حوالي تلات أرباع الحد الأقصى، ومادتين صعبين بالكتير في الترم.", "About three quarters of the limit, with at most two hard courses a term."],
  gpa: ["حوالي تلتين الحد الأقصى، ومادة صعبة واحدة في الترم.", "About two thirds of the limit, with one hard course a term."],
};

export const CLASS: Record<Classification, Pair> = {
  excellent: ["ممتاز", "Excellent"],
  veryGood: ["جيد جدًا", "Very good"],
  good: ["جيد", "Good"],
  fair: ["مقبول", "Fair"],
  belowMinimum: ["أقل من المطلوب (2.00)", "Below the 2.00 minimum"],
};
