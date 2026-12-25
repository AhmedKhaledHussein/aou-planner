import type { Classification } from "@/core/grades";
import type { Difficulty, Major, Mode, Status } from "@/core/types";

type Pair = [ar: string, en: string];

export const MAJOR: Record<Major, Pair> = {
  cs: ["علوم الحاسب", "Computer Science"],
  ai: ["الذكاء الاصطناعي", "Artificial Intelligence"],
  ds: ["علم البيانات", "Data Science"],
  cyber: ["الأمن السيبراني", "Cyber Security"],
  web: ["تطوير الويب", "Web Development"],
};

export const MAJOR_HINT: Record<Major, Pair> = {
  cs: ["خوارزميات وجافا وأنظمة تشغيل وهندسة برمجيات", "Algorithms, Java, operating systems and software engineering"],
  ai: ["تعلم الآلة ومعالجة اللغات والرؤية الحاسوبية", "Machine learning, language processing and computer vision"],
  ds: ["إحصاء وقواعد بيانات وعرض وتحليل البيانات", "Statistics, databases, and visualizing and analysing data"],
  cyber: ["شبكات سيسكو وأمن المعلومات واختبار الاختراق", "Cisco networking, information security and penetration testing"],
  web: ["برمجة الويب والموبايل والسحابة وتجربة المستخدم", "Web, mobile and cloud programming, and user experience"],
};

/** What stands for each in place of an icon. */
export const MAJOR_MARK: Record<Major, string> = { cs: "CS", ai: "AI", ds: "DS", cyber: "Cyb", web: "WD" };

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
  fast: ["أقصى ساعات تسمح بيها الجامعة، من غير حد للمواد الصعبة.", "The most hours the university allows, with no limit on hard courses."],
  balanced: ["حمل متوسط، ومادتين صعبين بالكتير في الترم إلا لو ده هيأخّرك.", "A medium load, with at most two hard courses a term unless that delays you."],
  gpa: ["حمل خفيف، ومادة صعبة واحدة في الترم إلا لو ده هيأخّرك.", "A light load, with one hard course a term unless that delays you."],
};

export const CLASS: Record<Classification, Pair> = {
  excellent: ["ممتاز", "Excellent"],
  veryGood: ["جيد جدًا", "Very good"],
  good: ["جيد", "Good"],
  fair: ["مقبول", "Fair"],
  belowMinimum: ["أقل من المطلوب (2.00)", "Below the 2.00 minimum"],
};
