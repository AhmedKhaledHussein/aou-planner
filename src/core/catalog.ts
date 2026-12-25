import { electiveName } from "./electives";
import { anyOf, choices } from "./prereqs";
import type { Course, Difficulty, Major } from "./types";

type Known = [name: string, nameAr: string, hours: number, difficulty: Difficulty];

/** Every course of the five study plans. */
const COURSES: Record<string, Known> = {
  EL111: ["English Communication Skills I", "مهارات التواصل بالإنجليزية 1", 3, 1],
  GR118: ["Life Skills and Coexistence", "المهارات الحياتية والتعايش", 3, 1],
  GT101: ["Computing Essentials", "أساسيات الحوسبة", 3, 1],
  MST129: ["Applied Calculus", "التفاضل والتكامل التطبيقي", 4, 3],
  AR113: ["Arabic Communication Skills", "مهارات التواصل بالعربية", 3, 1],
  EL112: ["English Communication Skills II", "مهارات التواصل بالإنجليزية 2", 3, 1],
  MT131: ["Discrete Mathematics", "الرياضيات المتقطعة", 4, 3],
  MT132: ["Linear Algebra", "الجبر الخطي", 4, 3],
  GB102: ["Principles of Entrepreneurship", "مبادئ ريادة الأعمال", 3, 1],
  M110: ["Python Programming", "البرمجة بلغة بايثون", 8, 3],
  "University Elective": ["University Elective", "اختياري جامعة", 3, 1],
  TM112: ["Introduction to Computing and Information Technology", "مقدمة في الحوسبة وتقنية المعلومات", 8, 3],
  TM105: ["Introduction to Programming", "مقدمة في البرمجة", 4, 3],
  TM103: ["Computer Organization and Architecture", "تنظيم ومعمارية الحاسوب", 4, 4],
  "Faculty Elective": ["Faculty Elective", "اختياري كلية 1", 3, 1],
  M251: ["Object-Oriented Programming using Java", "البرمجة الكائنية بلغة جافا", 8, 4],
  TT284: ["Web Technologies", "تقنيات الويب", 8, 3],
  M269: ["Algorithms, Data Structures and Computability", "الخوارزميات وهياكل البيانات", 8, 5],
  TM298: ["Operating Systems", "نظم التشغيل", 4, 4],
  TM240: ["Computer Graphics and Multimedia", "رسوميات الحاسوب والوسائط", 4, 3],
  TM260: ["Ethics, Law and Governance in IT", "الأخلاقيات والقانون في تقنية المعلومات", 4, 1],
  TM351: ["Data Management and Analysis", "إدارة البيانات وتحليلها", 8, 4],
  TM354: ["Software Engineering", "هندسة البرمجيات", 8, 4],
  TM471A: ["Graduation Project A", "مشروع التخرج أ", 4, 3],
  TM358: ["Machine Learning and Artificial Intelligence", "تعلم الآلة والذكاء الاصطناعي", 8, 5],
  TM471B: ["Graduation Project B", "مشروع التخرج ب", 4, 3],
  "Faculty Elective 2": ["Faculty Elective", "اختياري كلية 2", 3, 1],
  MT141: ["Introduction to Probability and Statistics", "مقدمة في الاحتمالات والإحصاء", 4, 3],
  TM270: ["Artificial Intelligence", "الذكاء الاصطناعي", 8, 4],
  TM271: ["Machine Learning and Deep Learning", "تعلم الآلة والتعلم العميق", 8, 5],
  TM275: ["Parallel and Distributed Systems", "الأنظمة المتوازية والموزعة", 4, 4],
  TM276: ["Software Development Processes and Methodologies", "عمليات ومنهجيات تطوير البرمجيات", 4, 2],
  TM340: ["Natural Language Processing", "معالجة اللغات الطبيعية", 8, 5],
  TM341: ["Computer Vision", "الرؤية الحاسوبية", 8, 5],
  M140: ["Introducing Statistics", "مقدمة في الإحصاء", 8, 3],
  M218: ["Relational Databases", "قواعد البيانات العلائقية", 4, 3],
  MT248: ["Analysing Data", "تحليل البيانات", 4, 3],
  M238: ["Data Visualization", "العرض المرئي للبيانات", 4, 2],
  MST224: ["Mathematical Methods", "الطرق الرياضية", 8, 4],
  MT249: ["Practical Modern Statistics", "الإحصاء الحديث التطبيقي", 4, 4],
  M348: ["Applied Statistical Modelling", "النمذجة الإحصائية التطبيقية", 8, 5],
  TM129: ["Technologies in Practice", "التقنيات في التطبيق", 8, 3],
  T216A: ["Cisco Networking (CCNA) Part 1", "شبكات سيسكو (CCNA) الجزء 1", 8, 4],
  T216B: ["Cisco Networking (CCNA) Part 2", "شبكات سيسكو (CCNA) الجزء 2", 8, 4],
  TM256: ["Cyber Security", "الأمن السيبراني", 8, 3],
  TM311: ["Information Security", "أمن المعلومات", 8, 4],
  TM359: ["System Penetration Testing", "اختبار اختراق الأنظمة", 8, 4],
  T318: ["Applied Network Security", "أمن الشبكات التطبيقي", 8, 4],
  M252: ["Internet Programming", "برمجة الإنترنت", 8, 3],
  TM254: ["Managing IT: the Why, the What and the How", "إدارة تقنية المعلومات", 8, 2],
  TM352: ["Web, Mobile and Cloud Technologies", "تقنيات الويب والموبايل والسحابة", 8, 3],
  TM356: ["Interaction Design and User Experience", "تصميم التفاعل وتجربة المستخدم", 8, 3],
};

/** The courses of one term, each with its prerequisites. */
type Term = [year: number, semester: number, courses: Record<string, string[]>];

// The Egypt branch's recommended study plans of 2021, 131 credit hours each. All share the first year.
// One difference: they put EL099 before MST129, but students register MST129 from their first term, so it is open here.
const FIRST_YEAR: Term[] = [
  [1, 1, { EL111: ["EL099"], GR118: [], GT101: [], MST129: [] }],
  [1, 2, { AR113: [], EL112: ["EL111"], MT131: ["EL111"], MT132: ["EL111"] }],
];
const PLANS: Record<Major, Term[]> = {
  cs: [
    [2, 1, { GB102: [], M110: ["EL111"], "University Elective": [] }],
    [2, 2, { TM112: ["M110"], TM105: ["EL111"], TM103: ["EL111"], "Faculty Elective": [] }],
    [3, 1, { M251: ["TM105"], TT284: ["TM112"] }],
    [3, 2, { M269: ["M110", "MT131"], TM298: ["TM105", "TM103"], TM240: ["MT132", "TM105"], TM260: ["TT284"] }],
    [4, 1, { TM351: [anyOf("M269", "M251")], TM354: ["M251"], TM471A: [anyOf("TM354", "TM351", "TM358")] }],
    [4, 2, { TM358: ["M269"], TM471B: ["TM471A"], "Faculty Elective 2": [] }],
  ],
  ai: [
    [2, 1, { GB102: [], M110: ["EL111"], MT141: ["EL111"], "University Elective": [] }],
    [2, 2, { TM112: ["M110"], TM103: ["EL111"], "Faculty Elective": [] }],
    [3, 1, { M269: ["M110", "MT131"], TM270: ["TM112", "MT141"] }],
    [3, 2, { TM271: ["MT141", "TM270"], TM275: ["TM103"], TM276: ["TM112"], TM260: ["TM271"] }],
    [4, 1, { TM351: ["M269"], TM340: ["TM271"], TM471A: [anyOf("TM351", "TM340", "TM341")] }],
    [4, 2, { TM341: ["TM271"], TM471B: ["TM471A"], "Faculty Elective 2": [] }],
  ],
  ds: [
    [2, 1, { GB102: [], M110: ["EL111"], "University Elective": [] }],
    [2, 2, { TM112: ["M110"], M140: ["EL111"], TM260: ["M110"] }],
    [3, 1, { M218: ["M110", "MT131"], M269: ["M110", "MT131"], MT248: ["M140"] }],
    [3, 2, { M238: ["M110"], MST224: ["MST129", "MT132"], MT249: ["MT248"], "Faculty Elective": [] }],
    [4, 1, { M348: ["MT248"], TM351: ["M269"], TM471A: [anyOf("M348", "TM358", "TM351")] }],
    [4, 2, { TM358: ["M269"], TM471B: ["TM471A"], "Faculty Elective 2": [] }],
  ],
  // The headings of its terms 2/2 and 3/2 say 20 and 19 hours, but the courses listed under them come to 19 and 20.
  cyber: [
    [2, 1, { GB102: [], M110: ["EL111"], "University Elective": [] }],
    [2, 2, { TM112: ["M110"], TM129: ["M110"], "Faculty Elective": [] }],
    [3, 1, { TT284: ["TM112"], T216A: ["TM112"] }],
    [3, 2, { T216B: ["T216A"], TM256: ["TM129"], TM260: ["TM256"] }],
    [4, 1, { TM311: ["T216B"], TM359: ["TM256"], TM471A: [anyOf("TM311", "TM359", "T318")] }],
    [4, 2, { T318: ["T216B"], TM471B: ["TM471A"], "Faculty Elective 2": [] }],
  ],
  web: [
    [2, 1, { GB102: [], M110: ["EL111"], "University Elective": [] }],
    [2, 2, { TM112: ["M110"], TM105: ["EL111"], TM103: ["EL111"], "Faculty Elective": [] }],
    [3, 1, { M251: ["TM105"], M252: ["TM112"] }],
    [3, 2, { TM254: ["M110"], TT284: ["TM112"], TM260: ["TM254"] }],
    [4, 1, { TM352: [anyOf("TT284", "M251")], TM354: ["M251"], TM471A: [anyOf("TM352", "TM354", "TM356")] }],
    [4, 2, { TM356: ["TT284"], TM471B: ["TM471A"], "Faculty Elective 2": [] }],
  ],
};

/** In the order they are offered. The first is the plan of anyone who has not chosen. */
export const MAJORS = ["cs", "ai", "ds", "cyber", "web"] as const satisfies Major[];

/** Preparatory English levels, for students the placement test puts in them. Not part of the 131 hours. */
const PREPARATORY: [code: string, course: Known, prereqs: string[]][] = [
  ["EL097", ["English Orientation, Level 1", "إنجليزي تحضيري، المستوى 1", 4, 1], []],
  ["EL098", ["English Orientation, Level 2", "إنجليزي تحضيري، المستوى 2", 4, 1], ["EL097"]],
  ["EL099", ["English Orientation, Level 3", "إنجليزي تحضيري، المستوى 3", 4, 1], ["EL098"]],
];

const toCourse = (code: string, [name, , hours, difficulty]: Known, prereqs: string[], year: number, semester: number): Course =>
  ({ code, name, hours, difficulty, prereqs: [...prereqs], year, semester, status: "todo" });

/** A fresh copy of a major's study plan, with nothing completed. */
export function freshCourses(major: Major = MAJORS[0]): Course[] {
  return [...FIRST_YEAR, ...PLANS[major]].flatMap(([year, semester, courses]) =>
    Object.entries(courses).map(([code, prereqs]) => toCourse(code, COURSES[code], prereqs, year, semester)));
}

export const EXTRA: Course[] = PREPARATORY.map(([code, course, prereqs]) => ({ ...toCourse(code, course, prereqs, 1, 1), credit: "none" }));

const ARABIC = new Map([...PREPARATORY.map(([code, course]): [string, Known] => [code, course]), ...Object.entries(COURSES)].map(([code, [en, ar]]) => [code, { en, ar }]));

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
