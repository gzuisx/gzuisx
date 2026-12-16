import Image from "next/image";
import type { CSSProperties } from "react";
import { wedding } from "@/config/wedding";
import { Plumeria, Sprig } from "@/components/botanicals/botanicals";

/** "Nossa história": texto dos noivos ao lado da foto da família na praia. */
export function Story() {
  const { story } = wedding;
  if (!story.paragraphs.length) return null;
  const photo = wedding.photos.family;
  return (
    <section id="historia" aria-labelledby="historia-titulo" className="relative isolate overflow-x-clip px-6 pb-28 pt-4 sm:px-10 sm:pb-36">
      <div className="mx-auto grid max-w-6xl items-center gap-16 lg:grid-cols-12 lg:gap-14">
        <div className="lg:order-2 lg:col-span-7">
          <div className="reveal relative mx-auto max-w-2xl">
            <figure className="relative rotate-[1.6deg] bg-[#fffaf0] p-2.5 pb-10 shadow-[0_30px_60px_-30px_rgba(42,23,32,.55)] sm:p-3 sm:pb-14">
              <div className="relative aspect-[3/2] overflow-hidden">
                <Image
                  src={photo.src}
                  alt={photo.alt}
                  fill
                  sizes="(min-width: 1024px) 40rem, 92vw"
                  className="object-cover"
                  style={{ objectPosition: photo.focus }}
                />
              </div>
              <figcaption className="script absolute bottom-1.5 right-5 text-[1.7rem] text-ink-soft sm:bottom-3 sm:text-[2rem]">
                a nossa família
              </figcaption>
            </figure>
            {/* fita adesiva */}
            <span aria-hidden className="absolute -top-3 left-1/2 h-7 w-28 -translate-x-1/2 -rotate-3 bg-manga/70 shadow-sm" />
            <Plumeria className="pointer-events-none absolute -bottom-7 -left-6 w-16 -rotate-12" />
          </div>
        </div>

        <div className="lg:order-1 lg:col-span-5">
          <p className="kicker reveal text-hibisco-deep">Nossa história</p>
          <h2
            id="historia-titulo"
            className="reveal display-soft mt-4 text-[clamp(2.1rem,6.4vw,3.4rem)] leading-[1.06] text-ink"
            style={{ "--delay": "60ms" } as CSSProperties}
          >
            {story.title}
          </h2>

          <div className="reveal mt-8 flex items-start gap-5" style={{ "--delay": "120ms" } as CSSProperties}>
            <p aria-hidden className="shrink-0 text-center">
              <span className="font-display display-soft block text-[4.2rem] italic leading-[0.85] text-hibisco-deep sm:text-[5.5rem]">{story.years}</span>
              <span className="script block text-[1.6rem] leading-none text-ink-soft">anos</span>
            </p>
            <div className="space-y-4 border-l-2 border-manga pl-5 text-[1.14rem] leading-relaxed text-ink-soft sm:text-[1.22rem]">
              {story.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </div>
          <Sprig className="pointer-events-none mt-8 hidden w-14 -rotate-[20deg] lg:block" fill="var(--color-folha-2)" />
        </div>
      </div>
    </section>
  );
}
