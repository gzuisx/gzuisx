"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { wedding } from "@/config/wedding";
import { Hibiscus, Plumeria, Sprig } from "@/components/botanicals/botanicals";

const photos = wedding.photos.gallery;

/* Cada impressão ganha uma inclinação própria, como fotos soltas na mesa */
const tilt = ["lg:-rotate-[1.2deg]", "lg:rotate-[1.6deg]", "lg:-rotate-[0.6deg]", "lg:rotate-[0.9deg]"];

export function Gallery() {
  const [active, setActive] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);

  const open = (i: number) => {
    setActive(i);
    dialogRef.current?.showModal();
  };
  const close = useCallback(() => {
    dialogRef.current?.close();
    setActive(null);
  }, []);
  const step = useCallback(
    (d: number) => setActive((i) => (i === null ? i : (i + d + photos.length) % photos.length)),
    [],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (active === null) return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, step]);

  if (photos.length === 0) return null;
  const current = active !== null ? photos[active] : null;

  return (
    <section id="retratos" aria-labelledby="retratos-titulo" className="relative isolate overflow-x-clip py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-6 sm:px-10">
        <div className="flex items-end justify-between gap-6">
          <div>
            <p className="kicker reveal text-hibisco-deep">Retratos</p>
            <h2 id="retratos-titulo" className="reveal display-soft mt-3 text-[clamp(2.8rem,9vw,5.2rem)] leading-none">
              Nós dois, <em className="text-papaia-deep">à beira-mar</em>
            </h2>
          </div>
          {photos.length > 1 && <Hibiscus className="reveal hidden w-24 shrink-0 rotate-12 sm:block" />}
        </div>
      </div>

      {photos.length === 1 ? (
        /* Uma foto: retrato em destaque, como uma impressão sobre a mesa */
        <div className="relative mx-auto mt-12 max-w-4xl px-6 sm:px-10">
          <button
            type="button"
            onClick={() => open(0)}
            className="reveal group relative block w-full bg-[#fffaf0] p-2.5 pb-12 shadow-[0_30px_60px_-34px_rgba(42,23,32,.6)] transition-transform duration-700 ease-[var(--ease-soft)] hover:-translate-y-1 sm:-rotate-[1.2deg] sm:p-4 sm:pb-16"
            aria-label={`Ampliar foto: ${photos[0].alt}`}
          >
            <span className="relative block overflow-hidden" style={{ aspectRatio: `${photos[0].width} / ${photos[0].height}` }}>
              <Image
                src={photos[0].src}
                alt={photos[0].alt}
                fill
                sizes="(min-width: 1024px) 860px, 92vw"
                className="object-cover transition-transform duration-[1.4s] ease-[var(--ease-soft)] group-hover:scale-[1.03]"
                style={{ objectPosition: photos[0].focus }}
              />
            </span>
            <span className="script absolute bottom-2 right-5 text-[1.9rem] text-ink-soft sm:bottom-3 sm:right-8 sm:text-[2.4rem]">
              {wedding.couple.first} &amp; {wedding.couple.second}
            </span>
          </button>
          <Hibiscus aria-hidden className="pointer-events-none absolute -left-2 -top-8 w-20 -rotate-12 sm:-left-6 sm:w-28" />
          <Plumeria aria-hidden className="pointer-events-none absolute -bottom-4 right-10 w-12 sm:w-16" />
        </div>
      ) : (
        /* Várias fotos: tira para deslizar no celular, colagem no computador */
        <ul
          className={`mt-12 flex snap-x snap-mandatory gap-5 overflow-x-auto px-6 pb-8 [scrollbar-width:none] sm:px-10 lg:mx-auto lg:block lg:max-w-6xl lg:gap-10 lg:overflow-visible lg:px-10 [&::-webkit-scrollbar]:hidden ${
            photos.length >= 3 ? "lg:columns-3" : "lg:columns-2"
          }`}
          aria-label="Fotos do casal"
        >
          {photos.map((p, i) => {
            const portrait = p.height > p.width;
            return (
              <li
                key={p.src + i}
                className={`reveal shrink-0 snap-center ${portrait ? "w-[68vw] max-w-[320px]" : "w-[84vw] max-w-[520px]"} lg:mb-10 lg:w-auto lg:max-w-none lg:break-inside-avoid ${tilt[i % tilt.length]}`}
                style={{ "--delay": `${(i % 3) * 90}ms` } as CSSProperties}
              >
                <button
                  type="button"
                  onClick={() => open(i)}
                  className="group block w-full bg-[#fffaf0] p-2.5 pb-3 text-left shadow-[0_22px_40px_-26px_rgba(42,23,32,.55)] transition-transform duration-700 ease-[var(--ease-soft)] hover:-translate-y-1.5 hover:rotate-0 sm:p-3"
                  aria-label={`Ampliar foto: ${p.alt}`}
                >
                  <span className="relative block overflow-hidden" style={{ aspectRatio: `${p.width} / ${p.height}` }}>
                    <Image
                      src={p.src}
                      alt={p.alt}
                      fill
                      sizes="(min-width: 1024px) 36vw, 85vw"
                      className="object-cover transition-transform duration-[1.4s] ease-[var(--ease-soft)] group-hover:scale-[1.035]"
                      style={{ objectPosition: p.focus }}
                    />
                  </span>
                </button>
              </li>
            );
          })}
          <li aria-hidden className="w-1 shrink-0 lg:hidden" />
        </ul>
      )}
      <Sprig aria-hidden className="pointer-events-none absolute -left-6 bottom-10 w-24 rotate-[20deg] lg:left-4" fill="var(--color-folha-2)" />

      <dialog
        ref={dialogRef}
        onClose={() => setActive(null)}
        onClick={(e) => e.target === e.currentTarget && close()}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink/95 p-0 text-paper backdrop:bg-ink/80"
        aria-label="Visualizador de fotos"
      >
        {current && (
          <div
            className="relative flex h-full w-full items-center justify-center p-4 sm:p-12"
            onClick={(e) => e.target === e.currentTarget && close()}
            onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchX.current === null) return;
              const dx = e.changedTouches[0].clientX - touchX.current;
              if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
              touchX.current = null;
            }}
          >
            <div className="relative h-full max-h-[86dvh] w-full max-w-5xl">
              <Image src={current.src} alt={current.alt} fill sizes="100vw" className="object-contain" />
            </div>
            <button
              type="button"
              onClick={close}
              className="absolute right-3 top-3 grid size-12 place-items-center text-paper"
              aria-label="Fechar"
            >
              <svg width="22" height="22" viewBox="0 0 20 20" aria-hidden>
                <path d="M2 2 L18 18 M18 2 L2 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
            {photos.length > 1 && (
              <>
                <button type="button" onClick={() => step(-1)} className="absolute left-2 top-1/2 grid size-12 -translate-y-1/2 place-items-center" aria-label="Foto anterior">
                  <svg width="14" height="24" viewBox="0 0 14 24" aria-hidden>
                    <path d="M12 2 L2 12 L12 22" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
                  </svg>
                </button>
                <button type="button" onClick={() => step(1)} className="absolute right-2 top-1/2 grid size-12 -translate-y-1/2 place-items-center" aria-label="Próxima foto">
                  <svg width="14" height="24" viewBox="0 0 14 24" aria-hidden>
                    <path d="M2 2 L12 12 L2 22" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
                  </svg>
                </button>
                <p className="kicker absolute bottom-5 left-1/2 -translate-x-1/2 text-paper/70 tabular">
                  {(active ?? 0) + 1} / {photos.length}
                </p>
              </>
            )}
          </div>
        )}
      </dialog>
    </section>
  );
}
