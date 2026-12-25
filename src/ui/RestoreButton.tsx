"use client";

import { restoreBackup } from "./backup";
import { notify } from "./notify";
import { useLang } from "./prefs";
import { UploadIcon } from "./icons";

export function RestoreButton() {
  const { tr } = useLang();
  const onFile = async (file?: File) => {
    if (!file) return;
    const undo = await restoreBackup(file).catch(() => null);
    if (undo) {
      notify("success", tr("تم استرجاع النسخة", "Backup restored"), { text: tr("موادك ودرجاتك وخطتك رجعت.", "Your courses, grades and plan are back."), undo, duration: 10000 });
    } else {
      notify("error", tr("هذا الملف ليس نسخة احتياطية صالحة", "That file is not a valid backup"), { text: tr("بياناتك لم تتغير.", "Your data was not changed.") });
    }
  };
  return (
    <label className="btn btn-quiet has-focus-visible:outline-2 has-focus-visible:outline-brand">
      <UploadIcon className="size-4" aria-hidden />
      {tr("استرجاع نسخة", "Restore a backup")}
      <input
        type="file"
        accept="application/json,.json"
        className="sr-only"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </label>
  );
}
