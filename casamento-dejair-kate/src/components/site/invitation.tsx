import type { CSSProperties } from "react";
import { wedding } from "@/config/wedding";
import { Hibiscus, Monstera, Sprig } from "@/components/botanicals/botanicals";

export function Invitation() {
  return (
    <section id="convite" aria-labelledby="convite-titulo" className="relative isolate overflow-x-clip px-6 py-24 sm:px-10 sm:py-32">
      <Monstera
        fill="var(--color-folha)"
        vein="var(--color-folha-2)"
        className="pointer-events-none absolute -right-20 top-10 -z-10 w-56 rotate-[-35deg] opacity-[.12] sm:w-80"
      />

      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-12 lg:gap-10">
        {/* Numeral 25: o centro afetivo da celebração */}
        <div className="reveal relative mx-auto w-full max-w-sm lg:col-span-5 lg:max-w-none" aria-hidden>
          <div className="relative flex aspect-square items-center justify-center">
            <div className="absolute inset-[6%] rounded-full bg-manga-soft" />
            <div className="absolute inset-[6%] rounded-full border-[1.5px] border-dashed border-papaia/50 animate-turn" />
            <span className="font-display display-soft relative -mt-6 text-[clamp(9rem,42vw,15rem)] italic leading-none text-papaia-deep">
              25
            </span>
            <span className="script absolute bottom-[20%] right-[18%] text-[clamp(2.6rem,10vw,3.8rem)] text-hibisco-deep">anos</span>
            <Hibiscus className="absolute -left-2 top-[8%] w-[30%] -rotate-12" />
            <Sprig className="absolute -bottom-2 right-[2%] w-[22%] rotate-[30deg]" fill="var(--color-folha-2)" />
          </div>
        </div>

        <div className="lg:col-span-7 lg:pl-6">
          <p className="kicker reveal text-hibisco-deep">O convite</p>
          <h2
            id="convite-titulo"
            className="reveal display-soft mt-4 text-[clamp(2.4rem,7.5vw,4.2rem)] leading-[1.02] text-ink"
            style={{ "--delay": "60ms" } as CSSProperties}
          >
            Vinte e cinco anos depois, <em className="text-hibisco-deep">o sim de novo</em>.
          </h2>

          <div className="reveal mt-8 space-y-5 text-[1.14rem] leading-relaxed text-ink-soft" style={{ "--delay": "120ms" } as CSSProperties}>
            {wedding.invitation.paragraphs.map((p) => (
              <p key={p} className="font-display text-[1.45rem] leading-snug text-ink sm:text-[1.6rem]">
                {p}
              </p>
            ))}
            {wedding.story.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>

          <p className="reveal script mt-10 text-[3.2rem] text-ink" style={{ "--delay": "180ms" } as CSSProperties}>
            {wedding.couple.first} &amp; {wedding.couple.second}
          </p>
        </div>
      </div>
    </section>
  );
}
