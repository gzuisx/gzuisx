import Image from "next/image";
import type { CSSProperties } from "react";
import { wedding } from "@/config/wedding";
import { Hibiscus, Monstera, Sprig } from "@/components/botanicals/botanicals";

export function Invitation() {
  const photo = wedding.photos.invitation;
  return (
    <section
      id="convite"
      aria-labelledby="convite-titulo"
      className="relative isolate overflow-x-clip px-6 py-24 sm:px-10 sm:py-32"
    >
      <Monstera
        fill="var(--color-folha)"
        vein="var(--color-folha-2)"
        className="pointer-events-none absolute -right-20 top-10 -z-10 w-56 rotate-[-35deg] opacity-[.12] sm:w-80"
      />

      <div className="mx-auto grid max-w-6xl items-center gap-20 lg:grid-cols-12 lg:gap-16">
        {/* Retrato do abraço, impresso e "colado" na página, com selo dos 25 anos */}
        <div className="reveal relative mx-auto w-[80%] max-w-[22rem] lg:col-span-5 lg:w-full lg:max-w-[26rem]">
          <figure className="relative -rotate-[2.2deg] bg-[#fffaf0] p-2.5 pb-9 shadow-[0_30px_60px_-30px_rgba(42,23,32,.55)] sm:p-3 sm:pb-12">
            <div className="relative aspect-[4/5] overflow-hidden lg:aspect-[2/3]">
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                sizes="(min-width: 1024px) 26rem, 80vw"
                className="object-cover"
                style={{ objectPosition: photo.focus }}
              />
            </div>
          </figure>
          {/* selo */}
          <div
            aria-hidden
            className="absolute -bottom-8 -right-8 grid size-28 rotate-[10deg] place-items-center rounded-full bg-manga text-center shadow-[0_10px_24px_-12px_rgba(42,23,32,.5)] sm:-right-12 sm:size-32"
          >
            <div className="absolute inset-1.5 rounded-full border-[1.5px] border-dashed border-papaia-deep/50 animate-turn" />
            <span className="font-display display-soft -mt-3 text-[3.1rem] italic leading-none text-papaia-deep sm:text-[3.6rem]">
              25
            </span>
            <span className="script absolute bottom-5 right-5 text-[1.6rem] text-hibisco-deep sm:bottom-6 sm:right-6">
              anos
            </span>
          </div>
          <Hibiscus className="pointer-events-none absolute -left-8 -top-8 w-24 -rotate-12 sm:-left-10 sm:w-28" />
          <Sprig
            className="pointer-events-none absolute -bottom-10 -left-6 w-16 -rotate-[24deg]"
            fill="var(--color-folha-2)"
          />
        </div>

        <div className="lg:col-span-7 lg:pl-6">
          <p className="kicker reveal text-hibisco-deep">O convite</p>
          <h2
            id="convite-titulo"
            className="reveal display-soft mt-4 text-[clamp(2.4rem,7.5vw,4.2rem)] leading-[1.02] text-ink"
            style={{ "--delay": "60ms" } as CSSProperties}
          >
            Vinte e cinco anos depois,{" "}
            <em className="text-hibisco-deep">o sim de novo</em>.
          </h2>

          <div
            className="reveal mt-8 space-y-5 text-[1.14rem] leading-relaxed text-ink-soft"
            style={{ "--delay": "120ms" } as CSSProperties}
          >
            {wedding.invitation.paragraphs.map((p) => (
              <p
                key={p}
                className="font-display text-[1.45rem] leading-snug text-ink sm:text-[1.6rem]"
              >
                {p}
              </p>
            ))}
            {wedding.story.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>

          <p
            className="reveal script mt-10 text-[3.2rem] text-ink"
            style={{ "--delay": "180ms" } as CSSProperties}
          >
            {wedding.couple.first} &amp; {wedding.couple.second}
          </p>
        </div>
      </div>
    </section>
  );
}
