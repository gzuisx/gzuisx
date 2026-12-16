"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={title}
      className={`m-0 h-dvh max-h-none w-full max-w-none bg-paper p-0 text-ink backdrop:bg-ink/50 sm:m-auto sm:h-fit sm:max-h-[90dvh] ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"}`}
    >
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-ink/10 bg-paper px-5 py-4 sm:px-7">
        <h2 className="display-soft text-2xl">{title}</h2>
        <button type="button" onClick={() => ref.current?.close()} className="grid size-11 place-items-center text-ink-soft" aria-label="Fechar">
          <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden>
            <path d="M2 2 L18 18 M18 2 L2 18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      <div className="px-5 py-6 sm:px-7">{children}</div>
    </dialog>
  );
}
