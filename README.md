# AOU Planner

<p align="center"><strong>An academic planning workspace for Arab Open University students.</strong></p>

<p align="center"><a href="https://aou-planner.vercel.app">Live application</a> · <a href="https://github.com/AhmedKhaledHussein/aou-planner">Source repository</a></p>

## Overview

AOU Planner is a study and academic-progress workspace designed around the needs of Arab Open University students. It brings course planning, progress tracking, and study organization into one responsive web application.

## Features

The application supports academic planning and progress workflows. Available screens and capabilities are defined by the current implementation; always verify course information and university requirements against official AOU sources.

## Technology stack

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS 4
- React Hook Form and Zod for form workflows
- Recharts for data visualization
- Framer Motion for interface motion
- jsPDF and html2canvas for document/export workflows
- Lucide React icons

## Run locally

Requires Node.js and npm.

~~~bash
git clone https://github.com/AhmedKhaledHussein/aou-planner.git
cd aou-planner
npm install
npm run dev
~~~

Open http://localhost:3000.

## Validation

~~~bash
npm run lint
npm run build
~~~

## Deployment

The live application is hosted at https://aou-planner.vercel.app. Configure any required environment variables in the deployment provider and never commit secrets.

---

**AOU Planner** — plan your learning, track your progress.
