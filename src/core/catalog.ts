import { electiveName } from "./electives";
import { anyOf, choices } from "./prereqs";
import type { Course, Difficulty } from "./types";

type Row = [
  code: string,
  name: string,
  nameAr: string,
  hours: number,
  difficulty: Difficulty,
  prereqs: string[],
  year: number,
  semester: number,
];

// "Computer Science (CS) 2021", the Egypt branch's recommended study plan, 131 credit hours.
// One difference: it puts EL099 before MST129, but students register MST129 from their first term, so it is open here.
const ROWS: Row[] = [
  ["EL111", "English Communication Skills I", "مهارات التواصل بالإنجليزية 1", 3, 1, ["EL099"], 1, 1],
  ["GR118", "Life Skills and Coexistence", "المهارات الحياتية والتعايش", 3, 1, [], 1, 1],
  ["GT101", "Computing Essentials", "أساسيات الحوسبة", 3, 1, [], 1, 1],
  ["MST129", "Applied Calculus", "التفاضل والتكامل التطبيقي", 4, 3, [], 1, 1],
  ["AR113", "Arabic Communication Skills", "مهارات التواصل بالعربية", 3, 1, [], 1, 2],
  ["EL112", "English Communication Skills II", "مهارات التواصل بالإنجليزية 2", 3, 1, ["EL111"], 1, 2],
  ["MT131", "Discrete Mathematics", "الرياضيات المتقطعة", 4, 3, ["EL111"], 1, 2],
  ["MT132", "Linear Algebra", "الجبر الخطي", 4, 3, ["EL111"], 1, 2],
  ["GB102", "Principles of Entrepreneurship", "مبادئ ريادة الأعمال", 3, 1, [], 2, 1],
  ["M110", "Python Programming", "البرمجة بلغة بايثون", 8, 3, ["EL111"], 2, 1],
  ["University Elective", "University Elective", "اختياري جامعة", 3, 1, [], 2, 1],
  ["TM112", "Introduction to Computing and Information Technology", "مقدمة في الحوسبة وتقنية المعلومات", 8, 3, ["M110"], 2, 2],
  ["TM105", "Introduction to Programming", "مقدمة في البرمجة", 4, 3, ["EL111"], 2, 2],
  ["TM103", "Computer Organization and Architecture", "تنظيم ومعمارية الحاسوب", 4, 4, ["EL111"], 2, 2],
  ["Faculty Elective", "Faculty Elective", "اختياري كلية 1", 3, 1, [], 2, 2],
  ["M251", "Object-Oriented Programming using Java", "البرمجة الكائنية بلغة جافا", 8, 4, ["TM105"], 3, 1],
  ["TT284", "Web Technologies", "تقنيات الويب", 8, 3, ["TM112"], 3, 1],
  ["M269", "Algorithms, Data Structures and Computability", "الخوارزميات وهياكل البيانات", 8, 5, ["M110", "MT131"], 3, 2],
  ["TM298", "Operating Systems", "نظم التشغيل", 4, 4, ["TM105", "TM103"], 3, 2],
  ["TM240", "Computer Graphics and Multimedia", "رسوميات الحاسوب والوسائط", 4, 3, ["MT132", "TM105"], 3, 2],
  ["TM260", "Ethics, Law and Governance in IT", "الأخلاقيات والقانون في تقنية المعلومات", 4, 1, ["TT284"], 3, 2],
  ["TM351", "Data Management and Analysis", "إدارة البيانات وتحليلها", 8, 4, [anyOf("M269", "M251")], 4, 1],
  ["TM354", "Software Engineering", "هندسة البرمجيات", 8, 4, ["M251"], 4, 1],
  ["TM471A", "Graduation Project A", "مشروع التخرج أ", 4, 3, [anyOf("TM354", "TM351", "TM358")], 4, 1],
  ["TM358", "Machine Learning and Artificial Intelligence", "تعلم الآلة والذكاء الاصطناعي", 8, 5, ["M269"], 4, 2],
  ["TM471B", "Graduation Project B", "مشروع التخرج ب", 4, 3, ["TM471A"], 4, 2],
  ["Faculty Elective 2", "Faculty Elective", "اختياري كلية 2", 3, 1, [], 4, 2],
];

/** Preparatory English levels, for students the placement test puts in them. Not part of the 131 hours. */
const PREPARATORY: Row[] = [
  ["EL097", "English Orientation, Level 1", "إنجليزي تحضيري، المستوى 1", 4, 1, [], 1, 1],
  ["EL098", "English Orientation, Level 2", "إنجليزي تحضيري، المستوى 2", 4, 1, ["EL097"], 1, 1],
  ["EL099", "English Orientation, Level 3", "إنجليزي تحضيري، المستوى 3", 4, 1, ["EL098"], 1, 1],
];

/** A fresh copy of the study plan, with nothing completed. */
export function freshCourses(): Course[] {
  return ROWS.map(toCourse);
}

function toCourse([code, name, , hours, difficulty, prereqs, year, semester]: Row): Course {
  return { code, name, hours, difficulty, prereqs: [...prereqs], year, semester, status: "todo" };
}

export const EXTRA: Course[] = PREPARATORY.map((r) => ({ ...toCourse(r), credit: "none" }));

const ARABIC = new Map([...PREPARATORY, ...ROWS].map((r) => [r[0], { en: r[1], ar: r[2] }]));

/** Arabic name, unless the student renamed the course. */
export function courseName(course: Pick<Course, "code" | "name">, lang: "ar" | "en"): string {
  const known = ARABIC.get(course.code);
  if (lang === "en") return course.name;
  return (known?.en === course.name ? known.ar : electiveName(course)) ?? course.name;
}

const ELECTIVES: Record<string, { ar: string; en: string }> = {
  "University Elective": { ar: "اختياري ج", en: "Uni elec." },
  "Faculty Elective": { ar: "اختياري ك1", en: "Fac elec. 1" },
  "Faculty Elective 2": { ar: "اختياري ك2", en: "Fac elec. 2" },
};

/** An elective has no real code until one is chosen, so it gets a short readable one. Also names a prerequisite any of several courses meets. */
export function shortCode(code: string, lang: "ar" | "en"): string {
  return choices(code).map((c) => ELECTIVES[c]?.[lang] ?? c).join(lang === "ar" ? " أو " : " or ");
}

/** What the first version pre-filled for every visitor. */
export const V1_DEFAULT_DONE = [
  "EL111", "GR118", "GT101", "MST129", "AR113", "EL112", "MT131", "MT132", "GB102", "M110", "University Elective",
];
