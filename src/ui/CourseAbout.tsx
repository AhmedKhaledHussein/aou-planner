"use client";

import { clsx } from "clsx";
import type { CourseContent } from "@/core/content";
import { TONES } from "./bits";
import { CoursesIcon, InfoIcon } from "./icons";
import { useLang } from "./prefs";

const UNIT = {
  chapter: { ar: ["شابتر واحد", "شابترين", "شباتر", "شابتر"], en: ["chapter", "chapters"] },
  unit: { ar: ["وحدة واحدة", "وحدتين", "وحدات", "وحدة"], en: ["unit", "units"] },
  topic: { ar: ["موضوع واحد", "موضوعين", "مواضيع", "موضوع"], en: ["topic", "topics"] },
  lecture: { ar: ["محاضرة واحدة", "محاضرتين", "محاضرات", "محاضرة"], en: ["lecture", "lectures"] },
  block: { ar: ["بلوك واحد", "بلوكين", "بلوكات", "بلوك"], en: ["block", "blocks"] },
  part: { ar: ["جزء واحد", "جزئين", "أجزاء", "جزء"], en: ["part", "parts"] },
};

/** What the course teaches, unit by unit, with where the list was found. */
export function CourseAbout({ content }: { content: CourseContent }) {
  const { lang, tr } = useLang();
  const { basis, complete, unit, about, book, caution, units, videos, sources } = content;
  const n = units.length;
  const forms = UNIT[unit];
  const total = lang === "en"
    ? `${n} ${forms.en[n === 1 ? 0 : 1]}`
    : n <= 2 ? forms.ar[n - 1] : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? forms.ar[2] : forms.ar[3]}`;

  const origin = {
    aou: tr("القايمة من ملفات للجامعة العربية المفتوحة، وممكن تكون من فرع تاني.", "This list comes from Arab Open University documents, possibly from another branch."),
    lessons: tr("القايمة من شروحات وسلايدات لطلبة الجامعة، مش من ملف رسمي.", "This list comes from lessons and slides for AOU students, not from an official document."),
    ou: tr("القايمة من نفس المادة في الـ Open University البريطانية، وممكن محتوى فرعك يختلف شوية.", "This list comes from the same module at the UK Open University. Your branch may differ a little."),
    book: tr("القايمة من فهرس الكتاب المقرر، ومش شرط تدرسه كله.", "This list is the contents of the set book. You may not study all of it."),
  }[basis];

  return (
    <div className="space-y-5">
      <p className="text-sm leading-relaxed">{about[lang]}</p>

      <p className={clsx("flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-xs leading-relaxed", TONES[caution || basis !== "aou" ? "warn" : "plain"])}>
        <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>{[n > 0 && origin, caution?.[lang]].filter(Boolean).join(" ")} {tr("راجع دليل المادة على الـ LMS.", "Check the course guide on the LMS.")}</span>
      </p>

      {n > 0 && <section aria-labelledby="course-units">
          <h3 id="course-units" className="flex items-center gap-2 font-semibold">
            <CoursesIcon className="size-5 text-brand" aria-hidden />{complete ? total : tr(`لقينا ${total}`, `${total} found`)}
          </h3>
          <ol className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line">
            {units.map((u) => (
              <li key={u.n} className="flex items-start gap-3 p-3">
                <span className={clsx("grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums", TONES.brand)}>{u.n}</span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-semibold leading-snug">{lang === "ar" ? u.ar : u.title}</p>
                  {lang === "ar" && u.ar !== u.title && <p dir="ltr" className="mt-0.5 text-end text-xs leading-snug text-muted">{u.title}</p>}
                  {u.covers[lang] && <p className="mt-1 leading-relaxed text-muted">{u.covers[lang]}</p>}
                </div>
              </li>
            ))}
          </ol>
      </section>}

      {book && (
        <p className="text-sm"><b className="font-medium">{tr("الكتاب", "Book")}</b><bdi className="block text-muted">{book.title}{book.authors && `, ${book.authors}`}</bdi></p>
      )}
      <Links title={tr("شرح على يوتيوب", "Lessons on YouTube")} links={videos} />
      <Links title={tr("المصادر", "Sources")} links={sources} />
    </div>
  );
}

function Links({ title, links }: { title: string; links: { title: string; url: string }[] }) {
  if (!links.length) return null;
  return (
    <section className="text-sm">
      <h3 className="font-medium">{title}</h3>
      <ul className="mt-1">
        {links.map((l) => (
          <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer" className="block py-2.5 text-brand underline decoration-brand/30 underline-offset-4 hover:decoration-brand"><bdi>{l.title}</bdi></a></li>
        ))}
      </ul>
    </section>
  );
}
