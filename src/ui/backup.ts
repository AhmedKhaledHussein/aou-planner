import { parseBackup } from "@/core/storage";
import { setState } from "@/core/store";
import type { PlannerState } from "@/core/types";

export function downloadBackup(state: PlannerState) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `aou-planner-${new Date().toLocaleDateString("en-CA")}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Restores a backup file. Returns an undo function, or null if the file is not a backup. */
export async function restoreBackup(file: File): Promise<(() => void) | null> {
  const next = parseBackup(await file.text());
  return next && setState(() => ({ ...next, onboarded: true }));
}
