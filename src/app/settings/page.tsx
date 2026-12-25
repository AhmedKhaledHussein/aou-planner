"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { SCALE } from "@/core/grades";
import { freshState } from "@/core/storage";
import { setState } from "@/core/store";
import { downloadBackup } from "@/ui/backup";
import { TONES } from "@/ui/bits";
import { notify } from "@/ui/notify";
import { Segmented } from "@/ui/controls";
import { setLang, setTheme, useLang, useTheme, type Lang, type Theme } from "@/ui/prefs";
import { RestoreButton } from "@/ui/RestoreButton";
import { usePlannerState } from "@/ui/Shell";
import { AppearanceIcon, BackupIcon, CalculatorIcon, DownloadIcon, LanguageIcon, TrashIcon, type Icon } from "@/ui/icons";

export default function SettingsPage() {
  const state = usePlannerState();
  const { lang, tr } = useLang();
  const theme = useTheme();
  const router = useRouter();

  const reset = () => {
    const undo = setState(() => freshState());
    router.push("/");
    notify("removed", tr("بدأت من جديد", "Started over"), { text: tr("مسحنا المواد والدرجات والخطة.", "Your courses, grades and plan were cleared."), undo, duration: 15000 });
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold ltr:tracking-tight">{tr("الإعدادات", "Settings")}</h1>
      <div className="panel rise mt-5 divide-y divide-line px-5">
        <Row icon={LanguageIcon} title={tr("اللغة", "Language")}>
          <Segmented<Lang> label={tr("اللغة", "Language")} value={lang} onChange={setLang} options={[{ value: "ar", label: "العربية" }, { value: "en", label: "English" }]} />
        </Row>
        <Row icon={AppearanceIcon} title={tr("المظهر", "Appearance")}>
          <Segmented<Theme> label={tr("المظهر", "Appearance")} value={theme} onChange={setTheme}
            options={[{ value: "system", label: tr("مثل الجهاز", "Match device") }, { value: "light", label: tr("فاتح", "Light") }, { value: "dark", label: tr("داكن", "Dark") }]} />
        </Row>
        <Row icon={BackupIcon} title={tr("نسخة احتياطية", "Backup")} hint={tr("بياناتك محفوظة في هذا المتصفح فقط. نزّل نسخة لتنقلها إلى جهاز آخر أو تحميها من الضياع.", "Your data lives only in this browser. Download a copy to move it to another device or keep it safe.")}>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-quiet" onClick={() => downloadBackup(state)}><DownloadIcon className="size-4" aria-hidden />{tr("تنزيل نسخة", "Download a backup")}</button>
            <RestoreButton />
          </div>
        </Row>
        <Row icon={TrashIcon} danger title={tr("البدء من جديد", "Start over")} hint={tr("يمسح المواد والدرجات والخطة، ويعيد شاشة البداية.", "Clears your courses, grades and plan, and shows the setup again.")}>
          <button type="button" className="btn border border-bad text-bad hover:bg-bad-soft" onClick={reset}>{tr("مسح بياناتي", "Clear my data")}</button>
        </Row>
      </div>

      <section className="panel rise mt-5 p-5" style={{ "--i": 2 } as React.CSSProperties}>
      <h2 className="flex items-center gap-3 font-semibold"><span className={`grid size-11 place-items-center rounded-2xl ${TONES.brand}`}><CalculatorIcon className="size-6" /></span>{tr("كيف يُحسب المعدل", "How the GPA is worked out")}</h2>
      <p className="mt-2 text-sm text-muted">{tr("نقاط كل مادة × ساعاتها، مقسومة على مجموع الساعات. الرسوب يُحسب صفرًا حتى تعيد المادة، ثم تحل الدرجة الجديدة محله.", "Points for each course × its hours, divided by total hours. A failure counts as zero until you retake the course, then the new grade replaces it.")}</p>
      <table className="mt-4 w-full max-w-sm text-sm">
        <thead><tr className="border-b border-line text-start text-muted">
          {[tr("التقدير", "Letter"), tr("من", "From"), tr("النقاط", "Points")].map((h) => <th key={h} className="py-2 text-start font-medium">{h}</th>)}
        </tr></thead>
        <tbody>{SCALE.map((s) => <tr key={s.letter} className="border-b border-line tabular-nums"><td className="py-2 font-semibold"><bdi>{s.letter}</bdi></td><td>{s.min}</td><td>{s.points.toFixed(2)}</td></tr>)}</tbody>
      </table>
      </section>
      <p className="mt-6 text-sm text-muted">{tr("هذا المخطِّط غير رسمي. راجع المتطلبات والساعات مع الجامعة قبل التسجيل.", "This is an unofficial planner. Check requirements and hours with the university before you register.")}</p>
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
