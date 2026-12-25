"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CloseIcon } from "./icons";
import { useLang } from "./prefs";

/** A small dialog: a sheet from the bottom on phones, a card in the middle elsewhere. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { tr } = useLang();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  const leave = () => {
    ref.current?.setAttribute("data-closing", "");
    setTimeout(onClose, 150);
  };
  return (
    <dialog ref={ref} aria-labelledby="sheet-title" onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        leave();
      }}
      onClick={(e) => e.target === ref.current && leave()}
      className="sheet m-auto max-h-[92dvh] w-[min(28rem,100vw)] overflow-y-auto overscroll-contain rounded-3xl bg-surface p-0 text-start text-ink shadow-2xl short:max-h-dvh max-sm:mb-0 max-sm:max-w-none max-sm:rounded-b-none">
      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <header className="flex items-start justify-between gap-4">
          <h2 id="sheet-title" className="text-lg font-semibold">{title}</h2>
          <button type="button" onClick={leave} aria-label={tr("اقفل", "Close")} className="-m-2 grid size-11 shrink-0 place-items-center rounded-xl hover:bg-sunken"><CloseIcon className="size-5" /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
