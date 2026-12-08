import Image from "next/image";
import type { CSSProperties } from "react";
import { wedding } from "@/config/wedding";
import { Hibiscus, Monstera, PalmFrond, Plumeria, Sprig, Sunburst } from "@/components/botanicals/botanicals";
import { TornEdge } from "@/components/ui/edges";

export function Hero() {
  const { hero } = wedding.photos;
  return (
    <section id="inicio" className="relative isolate overflow-x-clip pb-16 sm:pb-24 lg:pb-28">
      {/* Sol de fundo: mancha de cor quente, como tinta em papel */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-40 top-[30%] -z-10 hidden size-[46rem] rounded-full bg-manga-soft/70 blur-3xl lg:block"
      />

      <div className="mx-auto max-w-7xl lg:grid lg:grid-cols-12 lg:gap-x-10 lg:px-8 lg:pt-28">
        {/* ---------- Fotografia ---------- */}
        <div className="relative lg:order-2 lg:col-span-6 lg:col-start-7">
          <figure className="relative h-[80svh] min-h-[500px] max-h-[860px] w-full lg:h-auto lg:max-h-none lg:rotate-[1.6deg] lg:bg-[#fffaf0] lg:p-3 lg:pb-14 lg:shadow-[0_30px_60px_-30px_rgba(42,23,32,.45),0_2px_0_rgba(42,23,32,.06)]">
            <div className="relative h-full w-full overflow-hidden lg:aspect-[1066/1440] lg:h-auto">
              <Image
                src={hero.src}
                alt={hero.alt}
                fill
                priority
                sizes="(min-width: 1024px) 46vw, 100vw"
                className="object-cover"
                style={{ objectPosition: hero.focus }}
              />
              {/* leve véu de papel para integrar o P&B ao fundo creme */}
              <div aria-hidden className="absolute inset-0 bg-[#f6e6cf] mix-blend-multiply opacity-25" />
            </div>
            <figcaption className="absolute bottom-4 left-0 right-0 hidden text-center lg:block">
              <span className="script text-[2rem] text-ink-soft">o sim, outra vez</span>
            </figcaption>
            {/* fita adesiva rústica */}
            <span
              aria-hidden
              className="absolute -top-4 left-1/2 hidden h-9 w-36 -translate-x-1/2 -rotate-3 bg-manga/80 mix-blend-multiply lg:block"
              style={{ clipPath: "polygon(3% 8%, 97% 0, 100% 90%, 1% 100%)" }}
            />
          </figure>

          {/* Mobile: base da foto rasgada sobre o papel */}
          <TornEdge color="var(--color-paper)" side="top" className="absolute inset-x-0 -bottom-px lg:hidden" seed={5} />

          {/* Buquê recortado que "invade" a foto */}
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-16 -left-16 w-[14.5rem] sm:-left-12 sm:w-[20rem] lg:-bottom-16 lg:-left-28 lg:w-[25rem]"
          >
            <div className="relative aspect-square">
              <PalmFrond className="sway-slow absolute left-[-4%] top-[6%] w-[96%] -rotate-[28deg]" style={{ "--origin": "0% 80%" } as CSSProperties} />
              <Monstera className="sway absolute left-[34%] top-[0%] w-[44%] rotate-[18deg]" style={{ "--origin": "50% 100%" } as CSSProperties} />
              <Hibiscus className="absolute left-[16%] top-[36%] w-[46%]" />
              <Hibiscus
                petal="var(--color-papaia)"
                shade="var(--color-papaia-deep)"
                eye="#8a2a0a"
                className="absolute left-[54%] top-[48%] w-[30%] rotate-[50deg]"
              />
              <Plumeria className="absolute left-[4%] top-[62%] w-[20%] -rotate-12" />
              <Sunburst className="absolute left-[66%] top-[32%] w-[9%]" />
            </div>
          </div>
          <div aria-hidden className="pointer-events-none absolute -right-6 top-20 w-28 rotate-[160deg] sm:w-36 lg:-right-14 lg:top-0">
            <Sprig className="sway-slow" fill="var(--color-folha-2)" />
          </div>
        </div>

        {/* ---------- Tipografia ---------- */}
        <div className="relative z-10 px-6 pt-16 sm:px-10 lg:order-1 lg:col-span-6 lg:flex lg:flex-col lg:justify-center lg:px-0 lg:pt-8">
          <p className="kicker reveal flex flex-wrap items-center gap-x-3 gap-y-1 text-papaia-deep">
            <span>{wedding.occasion}</span>
            <Sunburst className="hidden size-3 sm:block" />
            <span>{wedding.anniversaryYears} anos de casamento</span>
          </p>

          <h1 className="reveal mt-5 text-ink" style={{ "--delay": "80ms" } as CSSProperties}>
            <span className="display-soft block text-[clamp(4.2rem,19vw,8.6rem)] leading-[0.86]">{wedding.couple.first}</span>
            <span className="relative block pl-[0.2em] text-[clamp(4.2rem,19vw,8.6rem)] leading-[0.86]">
              <span className="script absolute -left-2 top-[0.02em] text-[1.18em] text-hibisco sm:-left-4" aria-hidden>
                &amp;
              </span>
              <span className="sr-only">e</span>
              <span className="display-soft ml-[0.85em] inline-block italic">{wedding.couple.second}</span>
            </span>
          </h1>

          <div className="reveal mt-9 max-w-md border-t border-ink/15 pt-6" style={{ "--delay": "160ms" } as CSSProperties}>
            <p className="font-display text-[1.45rem] leading-snug text-ink">
              {wedding.date.weekday}, {wedding.date.long}
              <span className="text-hibisco-deep"> · {wedding.date.time}</span>
            </p>
            <p className="mt-1.5 text-ink-soft">
              {wedding.venue.name} — {wedding.venue.city}, {wedding.venue.state}
            </p>
          </div>

          <div className="reveal mt-8 flex flex-wrap items-center gap-4" style={{ "--delay": "240ms" } as CSSProperties}>
            <a href="#confirmar" className="btn">
              Confirmar presença
              <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden>
                <path d="M1 6 C6 5.5 11 6.5 16 6 M11.5 1.5 L16.5 6 L11.5 10.5" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
            <a href="#o-dia" className="ink-link px-1 py-3 font-medium text-ink">
              Como chegar
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
