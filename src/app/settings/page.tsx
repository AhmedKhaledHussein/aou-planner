"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { placeInEnglish, type EnglishLevel } from "@/core/english";
import { SCALE } from "@/core/grades";
import { freshState } from "@/core/storage";
import { setState } from "@/core/store";
import { NO_GUESSES, saveGuesses } from "@/ui/Forecast";
import { downloadBackup } from "@/ui/backup";
import { TONES } from "@/ui/bits";
import { notify } from "@/ui/notify";
import { MajorSelect } from "@/ui/MajorSelect";
import { useLevels } from "@/ui/EnglishLevel";
import { Segmented } from "@/ui/controls";
import { setLang, setTheme, useLang, useTheme, type Lang, type Theme } from "@/ui/prefs";
import { TransferButton } from "@/ui/Transfer";
import { forgetPlace } from "@/ui/Onboarding";
import { RestoreButton } from "@/ui/RestoreButton";
import { usePlannerState } from "@/ui/Shell";
import { AppearanceIcon, BackupIcon, CalculatorIcon, CapIcon, CoursesIcon, DevicesIcon, DownloadIcon, LanguageIcon, TrashIcon, type Icon } from "@/ui/icons";

export default function SettingsPage() {
  const state = usePlannerState();
  const { lang, tr } = useLang();
  const theme = useTheme();
  const router = useRouter();

  const levels = useLevels();
  const changeEnglish = (value: string) => {
    const undo = setState((s) => placeInEnglish(s, value ? (Number(value) as EnglishLevel) : undefined));
    notify("success", tr("مستوى الإنجليزي اتغيّر", "English level changed"), { text: tr("ورتّبنا خطتك عليه.", "Your plan was arranged around it."), undo });
  };

  const reset = () => {
    forgetPlace();
    saveGuesses(NO_GUESSES);
    const undo = setState(() => freshState());
    router.push("/");
    notify("removed", tr("بدأنا من الأول", "Started over"), { text: tr("مسحنا المواد والدرجات والخطة كلها.", "Your courses, grades and plan were cleared."), undo, duration: 15000 });
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold ltr:tracking-tight">{tr("الإعدادات", "Settings")}</h1>
      <div className="panel rise mt-5 divide-y divide-line px-5">
        <Row icon={LanguageIcon} title={tr("اللغة", "Language")}>
          <Segmented<Lang> label={tr("اللغة", "Language")} value={lang} onChange={setLang} options={[{ value: "ar", label: "العربية" }, { value: "en", label: "English" }]} />
        </Row>
        <Row icon={AppearanceIcon} title={tr("الشكل", "Appearance")}>
          <Segmented<Theme> label={tr("الشكل", "Appearance")} value={theme} onChange={setTheme}
            options={[{ value: "system", label: tr("زي الجهاز", "Match device") }, { value: "light", label: tr("فاتح", "Light") }, { value: "dark", label: tr("غامق", "Dark") }]} />
        </Row>
        <Row icon={CoursesIcon} title={tr("التخصص", "Major")} hint={tr("المواد المشتركة بتفضل بدرجاتها لما تغيّر تخصصك.", "Courses in both majors keep their grades when you change.")}>
          <MajorSelect state={state} />
        </Row>
        <Row icon={CapIcon} title={tr("مستوى الإنجليزي", "English level")} hint={tr("اللي طلعت فيه في اختبار تحديد المستوى. المستويات 1 و2 و3 مش محسوبة في المعدل ولا في الساعات.", "Your placement test result. Levels 1, 2 and 3 count in neither your GPA nor your hours.")}>
          <select className="field" aria-label={tr("مستوى الإنجليزي", "English level")} value={state.settings.english ?? ""} onChange={(e) => changeEnglish(e.target.value)}>
            {levels.map((l) => <option key={l.title} value={l.level ?? ""}>{l.level ? l.title : tr("مش محدّد", "Not set")}</option>)}
          </select>
        </Row>
        <Row icon={DevicesIcon} title={tr("افتح خطتك على جهاز تاني", "Open your plan on another device")} hint={tr("بياناتك على الجهاز ده بس. اللينك أو الكود بيفتحوا نفس المواد والدرجات والخطة على موبايلك أو اللاب، من غير حساب.", "Your data is only on this device. A link or code opens the same courses, grades and plan on your phone or laptop, with no account.")}>
          <TransferButton state={state} />
        </Row>
        <Row icon={BackupIcon} title={tr("نسخة احتياطية", "Backup")} hint={tr("نزّل ملف فيه كل بياناتك عشان ماتضيعش لو المتصفح اتمسح.", "Download a file with all your data, in case this browser is ever cleared.")}>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-quiet" onClick={() => downloadBackup(state)}><DownloadIcon className="size-4" aria-hidden />{tr("نزّل نسخة", "Download a backup")}</button>
            <RestoreButton />
          </div>
        </Row>
        <Row icon={TrashIcon} danger title={tr("ابدأ من الأول", "Start over")} hint={tr("بيمسح المواد والدرجات والخطة، وبيرجّعك لشاشة البداية.", "Clears your courses, grades and plan, and shows the setup again.")}>
          <button type="button" className="btn border border-bad text-bad hover:bg-bad-soft" onClick={reset}>{tr("امسح بياناتي", "Clear my data")}</button>
        </Row>
      </div>

      <section className="panel rise mt-5 p-5" style={{ "--i": 2 } as React.CSSProperties}>
      <h2 className="flex items-center gap-3 font-semibold"><span className={`grid size-11 place-items-center rounded-2xl ${TONES.brand}`}><CalculatorIcon className="size-6" /></span>{tr("المعدل بيتحسب إزاي", "How the GPA is worked out")}</h2>
      <p className="mt-2 text-sm text-muted">{tr("نقاط كل مادة × ساعاتها، مقسومة على مجموع الساعات. السقوط بيتحسب صفر لحد ما تعيد المادة، وبعدها الدرجة الجديدة بتاخد مكانه.", "Points for each course × its hours, divided by total hours. A failure counts as zero until you retake the course, then the new grade replaces it.")}</p>
      <table className="mt-4 w-full max-w-sm text-sm">
        <thead><tr className="border-b border-line text-start text-muted">
          {[tr("التقدير", "Letter"), tr("من", "From"), tr("النقاط", "Points")].map((h) => <th key={h} className="py-2 text-start font-medium">{h}</th>)}
        </tr></thead>
        <tbody>{SCALE.map((s) => <tr key={s.letter} className="border-b border-line tabular-nums"><td className="py-2 font-semibold"><bdi>{s.letter}</bdi></td><td>{s.min}</td><td>{s.points.toFixed(2)}</td></tr>)}</tbody>
      </table>
      </section>
      <p className="mt-6 text-sm text-muted">{tr("الموقع ده مش رسمي. راجع المتطلبات والساعات مع الجامعة قبل ما تسجّل.", "This is an unofficial planner. Check requirements and hours with the university before you register.")}</p>
    </div>
  );
}

function Row({ icon: Glyph, danger, title, hint, children }: { icon: Icon; danger?: boolean; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
      <div className="flex items-start gap-3.5">
        <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${TONES[danger ? "bad" : "brand"]}`}><Glyph className="size-6" /></span>
        <div className={hint ? "" : "self-center"}><h2 className="font-semibold">{title}</h2>{hint && <p className="mt-1 text-sm text-muted">{hint}</p>}</div>
      </div>
      <div className="shrink-0">{children}</div>
    </section>
  );
}
