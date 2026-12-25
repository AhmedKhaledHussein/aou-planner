import data from "./content.json";

type Text = { ar: string; en: string };

export interface CourseContent {
  code: string;
  /** Where the list comes from: AOU documents, lessons recorded for AOU students, the UK Open University module, or the set book. */
  basis: "aou" | "lessons" | "ou" | "book";
  /** Whether the list covers the whole course, as far as the source shows. */
  complete: boolean;
  unit: "chapter" | "unit" | "topic" | "part" | "lecture" | "block";
  about: Text;
  book: { title: string; authors: string } | null;
  /** What to be careful about in this list. */
  caution: Text | null;
  /** Empty until a current list is found. Numbered as in the source, so a number is skipped where its title was not found. */
  units: { n: number; title: string; ar: string; covers: Text }[];
  videos: { title: string; url: string }[];
  sources: { title: string; url: string }[];
}

const CONTENT = new Map((data as CourseContent[]).map((c) => [c.code, c]));

/** What a course teaches. Undefined for electives and for courses the student added. */
export const contentOf = (code: string): CourseContent | undefined => CONTENT.get(code);
