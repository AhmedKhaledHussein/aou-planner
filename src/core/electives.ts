import { missingPrereqs } from "./planner";
import { choices } from "./prereqs";
import type { Course, Difficulty, ElectiveSlot } from "./types";

/**
 * What can fill the plan's three elective places. "listed" courses are in the elective tables of the Egypt
 * branch's Student Prospectus 2020-2021 (appendix 5, tables 2 and 4), the latest one published. Faculty ones
 * are also in its current course catalogue, where the descriptions come from, except MT101. Left out: courses since made
 * compulsory, those for other branches or needing business courses, and second language levels.
 * The others are three-hour computing courses of the catalogue that no table calls elective.
 */
export interface Elective {
  code: string;
  name: string;
  ar: string;
  about?: { ar: string; en: string };
  difficulty: Difficulty;
  /** Undefined where none are published. */
  prereqs?: string[];
  listed: boolean;
}

const university = (code: string, name: string, ar: string): Elective => ({ code, name, ar, difficulty: 1, prereqs: [], listed: true });
const faculty = (code: string, name: string, ar: string, difficulty: Difficulty, prereqs: string[] | undefined, aboutAr: string, en: string, listed = true): Elective =>
  ({ code, name, ar, difficulty, prereqs, listed, about: { ar: aboutAr, en } });

const UNIVERSITY: Elective[] = [
  university("GR111", "Arabic Islamic Civilization", "الحضارة العربية الإسلامية"),
  university("GR112", "Issues and Problems of Development in the Arab World", "قضايا ومشكلات التنمية في الوطن العربي"),
  university("GR115", "Current International Issues and Problems", "قضايا ومشكلات دولية معاصرة"),
  university("GR116", "Youth Empowerment", "تمكين الشباب"),
  university("GR117", "Women Empowerment", "تمكين المرأة"),
  university("GR121", "Environment and Health", "البيئة والصحة"),
  university("GR131", "General Branch Requirement", "متطلب عام خاص بالفرع"),
  university("FR101", "French for Beginners I", "الفرنسية للمبتدئين 1"),
  university("SL101", "Spanish for Beginners I", "الإسبانية للمبتدئين 1"),
  university("CHI101", "Chinese for Beginners I", "الصينية للمبتدئين 1"),
];

const FACULTY: Elective[] = [
  faculty("MT101", "General Mathematics", "الرياضيات العامة", 2, [], "مادة رياضيات عامة من غير متطلبات قبلها", "A general mathematics course with no prerequisites"),
  faculty("TM287", "Web Applications Development", "تطوير تطبيقات الويب", 3, ["TM105"], "JavaScript وPHP وMySQL، ودور المتصفح والسيرفر في موقع شغال", "JavaScript, PHP and MySQL, and what the browser and the server each do"),
  faculty("M109", ".NET Programming", "البرمجة بـ ‎.NET", 3, ["EL111"], "أساسيات عمل برامج كائنية بإطار ‎.NET", "The basics of object-oriented programs in the .NET Framework"),
  faculty("MS102", "Physics", "الفيزياء", 3, ["EL111"], "الظواهر الفيزيائية اللي أجهزة معالجة ونقل المعلومات قايمة عليها", "The physics behind devices that process and transmit information"),
  faculty("TM290", "Cryptography and Internet Security", "التشفير وأمن الإنترنت", 4, ["TM112"], "حماية المعلومات على الإنترنت من التجسس والتعطيل وسوء الاستخدام", "Protecting information online from interception, disruption and misuse"),
  faculty("TM295", "System Modelling", "نمذجة الأنظمة", 3, ["MT132"], "بناء نماذج للنظام وتحليلها قبل ما يتنفّذ", "Building and analysing models of a system before it is implemented"),
  faculty("TM297", "Compression Methods for Multimedia", "طرق ضغط الوسائط المتعددة", 4, ["TM112", "MT131"], "تخزين البيانات في مساحة أقل مع إمكانية رجوعها لأصلها", "Storing data in less space while being able to reconstruct it"),
  faculty("MT395", "Applied Cyber Security", "الأمن السيبراني التطبيقي", 3, ["TM260"], "المبادئ وأفضل الممارسات لحماية المؤسسات من التهديدات", "Principles and best practices for protecting organizations"),
  faculty("MT380", "Service Oriented Architecture", "المعمارية الموجّهة للخدمات", 4, ["M251"], "خدمات الويب والحوسبة السحابية", "Web services and cloud computing"),
  faculty("MT390", "Image Processing", "معالجة الصور", 4, ["MT132", "M251"], "أساسيات معالجة الصور، زي المستخدمة في الطب والأمن والروبوت", "The basics of image processing, as used in medicine, security and robotics"),
  faculty("MT372", "Parallel Computing", "الحوسبة المتوازية", 5, ["M269", "M251"], "البرمجة المتوازية وقياس الأداء وتحسينه", "Parallel programming and performance tuning"),
  faculty("M277", "Introduction to Competitive Programming", "مقدمة في البرمجة التنافسية", 5, ["M251", "M269"], "حل مسائل المسابقات: greedy وdynamic programming ونظرية الرسوم", "Contest problem solving: greedy, dynamic programming and graph theory", false),
  faculty("M115", "Python for ML and DS", "بايثون لتعلم الآلة وعلم البيانات", 3, undefined, "بايثون ومكتباتها لتحليل البيانات وتعلم الآلة", "Python and its libraries for data analysis and machine learning", false),
  faculty("TM280", "Smart IoT Systems", "أنظمة إنترنت الأشياء الذكية", 3, undefined, "تطبيقات إنترنت الأشياء في الصحة والزراعة والصناعة", "Internet of Things applications in health, farming and industry", false),
  faculty("TM338", "Data Mining", "التنقيب في البيانات", 4, undefined, "اكتشاف أنماط مفيدة في البيانات وخوارزمياتها", "Finding useful patterns in data, and the algorithms for it", false),
  faculty("TM339", "Big Data Analytics", "تحليل البيانات الضخمة", 4, undefined, "تخزين ومعالجة وتحليل البيانات الضخمة، ومنها Hadoop", "Storing, processing and analysing big data, including Hadoop", false),
];

/** Names of the empty places, as in the study plan. Each is worth three hours. */
const BLANK = new Map<string, string>([
  ["University Elective", "University Elective"],
  ["Faculty Elective", "Faculty Elective"],
  ["Faculty Elective 2", "Faculty Elective"],
]);

/** The elective place a course fills, whether or not it was chosen yet. */
export const slotOf = (c: Pick<Course, "code" | "slot">): ElectiveSlot | undefined =>
  c.slot ?? (BLANK.has(c.code) ? (c.code as ElectiveSlot) : undefined);
/** An elective the student has not named yet. */
export const isOpenSlot = (c: Pick<Course, "code">) => BLANK.has(c.code);
export const electivesFor = (slot: ElectiveSlot) => (slot === "University Elective" ? UNIVERSITY : FACULTY);
export const electiveOf = (c: Pick<Course, "code" | "slot">) => (c.slot ? electivesFor(c.slot).find((e) => e.code === c.code) : undefined);

/** What an elective needs that is not among the student's courses at all, since some belong to other majors. */
export const outsideNeeds = (e: Elective, courses: Course[]) =>
  (e.prereqs ?? []).filter((p) => !choices(p).some((code) => courses.some((c) => c.code === code)));
/** Whether an elective can be taken now. */
export const isOpenElective = (e: Elective, courses: Course[]) =>
  !outsideNeeds(e, courses).length && !missingPrereqs({ code: e.code, prereqs: e.prereqs ?? [] }, courses).length;

/** Puts a course in an elective place, or empties it. Status, grade and place in the plan stay. */
export function choose(course: Course, elective: Elective | null): Course {
  const slot = slotOf(course);
  if (!slot) return course;
  const next: Course = { ...course, code: slot, name: BLANK.get(slot)!, hours: 3, difficulty: 1, prereqs: [] };
  delete next.slot;
  return elective ? { ...next, slot, code: elective.code, name: elective.name, difficulty: elective.difficulty, prereqs: [...(elective.prereqs ?? [])] } : next;
}

const ARABIC = new Map([...UNIVERSITY, ...FACULTY].map((e) => [e.code, e]));
/** Arabic name of a chosen elective, unless the student renamed it. */
export const electiveName = (c: Pick<Course, "code" | "name">) => {
  const known = ARABIC.get(c.code);
  return known?.name === c.name ? known.ar : undefined;
};
