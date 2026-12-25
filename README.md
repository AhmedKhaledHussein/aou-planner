# AOU Planner

A study planner for students of the Faculty of Computer Studies at the Arab Open University in Egypt: Computer Science, Artificial Intelligence, Data Science, Cyber Security and Web Development. It answers three questions: which courses to register for next, when you will graduate, and what your GPA is and could be.

[Live application](https://aou-planner.vercel.app) · [العربية](README_AR.md)

## What it does

- **Home**: your graduation term, the whole degree drawn as blocks as wide as their credit hours, and the courses to register for next.
- **My plan**: arranges every remaining course over the coming terms, respecting prerequisites and your hour limit. Drag a course to another term and the rest is arranged around it.
- **Courses & grades**: enter marks or letters, see your GPA, set a target, and try expected grades.
- **Settings**: Arabic or English, light or dark, backup and restore.

Data stays in the browser; there are no accounts and no server. This is an unofficial tool, so check requirements with the university before registering.

## Run it

```bash
npm install
npm run dev
```

## Check it

```bash
npm test
npm run lint
npm run build
```

`npm run build` writes a static site to `out/`.

## Where things are

| Path | Contents |
| --- | --- |
| `src/core/catalog.ts` | The five study plans: courses, hours, prerequisites |
| `src/core/major.ts` | Moving a student from one major to another |
| `src/core/planner.ts` | Arranging courses over terms |
| `src/core/grades.ts` | Grade scale, GPA, targets, projections |
| `src/core/storage.ts` | Saving, backups, and reading data from the first version |
| `src/core/store.ts` | State and actions |
| `src/ui/` | Shared interface components |
| `src/app/` | The four pages, and redirects from the old addresses |

Built with Next.js, React, TypeScript, Tailwind CSS, dnd-kit and Zod.
