import type { CSSProperties, ReactNode } from "react";
import { mapsUrl, wazeUrl, wedding } from "@/config/wedding";
import { PalmFrond, Plumeria, Sunburst } from "@/components/botanicals/botanicals";
import { TornEdge } from "@/components/ui/edges";
import { CalendarButton } from "./calendar-button";
import { MapEmbed } from "./map-embed";

function Row({ label, children, delay = 0 }: { label: string; children: ReactNode; delay?: number }) {
  return (
    <div
      className="reveal grid gap-1 border-t border-ink/15 py-5 sm:grid-cols-[9rem_1fr] sm:gap-6"
      style={{ "--delay": `${delay}ms` } as CSSProperties}
    >
      <dt className="kicker pt-1.5 text-papaia-deep">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function Details() {
  const v = wedding.venue;
  return (
    <section id="o-dia" aria-labelledby="dia-titulo" className="relative isolate">
      <TornEdge color="var(--color-blush)" side="top" seed={23} />
      <div className="relative overflow-hidden bg-blush px-6 pb-24 pt-16 sm:px-10 sm:pb-32 sm:pt-24">
        <PalmFrond
          fill="#f2b6c4"
          rib="#eaa0b2"
          className="pointer-events-none absolute -right-28 top-12 -z-0 w-[34rem] rotate-[150deg] opacity-70"
        />

        <div className="relative mx-auto max-w-6xl">
          <p className="kicker reveal text-hibisco-deep">O grande dia</p>
          <h2 id="dia-titulo" className="reveal display-soft mt-3 text-[clamp(2.8rem,9vw,5.2rem)] leading-none text-ink">
            Onde será
          </h2>

          <div className="mt-12 grid gap-14 lg:grid-cols-12 lg:gap-12">
            <dl className="lg:col-span-6">
              <Row label="Quando">
                <p className="font-display text-[1.7rem] leading-tight text-ink">
                  {wedding.date.weekday},<br className="sm:hidden" /> {wedding.date.long}
                </p>
              </Row>
              <Row label="Horário" delay={60}>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
                  <div>
                    <p className="font-display text-[1.7rem] leading-tight text-ink">{wedding.date.time}</p>
                    <p className="mt-1 text-[0.95rem] text-ink-soft">Horário de Brasília</p>
                  </div>
                  {wedding.timeNote && (
                    <p
                      role="note"
                      className="relative max-w-[17rem] rounded-2xl bg-paper px-4 py-3 text-[0.95rem] font-medium leading-snug text-ink shadow-[0_12px_24px_-16px_rgba(42,23,32,.6)]"
                    >
                      {/* ponta do balão: para cima no celular, para a esquerda no computador */}
                      <span
                        aria-hidden
                        className="absolute -top-1.5 left-8 size-3.5 rotate-45 bg-paper sm:-left-1.5 sm:top-1/2 sm:-translate-y-1/2"
                      />
                      <span aria-hidden className="mr-1.5">⏰</span>
                      {wedding.timeNote}
                    </p>
                  )}
                </div>
              </Row>
              <Row label="Local" delay={120}>
                <p className="font-display text-[1.7rem] leading-tight text-ink">{v.name}</p>
                <p className="mt-1 text-ink-soft">
                  {v.street} — {v.district}
                  <br />
                  {v.city} – {v.state}
                </p>
              </Row>
              {wedding.dressCode && (
                <Row label="Traje" delay={150}>
                  <p className="font-display text-[1.7rem] leading-tight text-ink">{wedding.dressCode.name}</p>
                  <p className="mt-3 inline-flex items-center gap-3 rounded-full bg-paper/80 py-1.5 pl-1.5 pr-4 text-[0.98rem] text-ink-soft">
                    {/* bolinha branca riscada: branco é só da noiva */}
                    <span aria-hidden className="relative size-7 shrink-0 rounded-full bg-white shadow-[inset_0_0_0_1px_rgba(42,23,32,.25)]">
                      <span className="absolute inset-y-[-2px] left-1/2 w-[2px] -translate-x-1/2 rotate-45 bg-hibisco" />
                    </span>
                    {wedding.dressCode.note}
                  </p>
                </Row>
              )}
              {wedding.reception && (
                <Row label="Recepção" delay={180}>
                  <p className="font-display text-[1.7rem] leading-tight text-ink">{wedding.reception.name}</p>
                  <p className="mt-1 text-ink-soft">{wedding.reception.address}</p>
                </Row>
              )}
              <div className="reveal flex flex-wrap gap-3 border-t border-ink/15 pt-7" style={{ "--delay": "200ms" } as CSSProperties}>
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="btn">
                  Abrir no Google Maps
                </a>
                <a href={wazeUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost text-ink">
                  Waze
                </a>
                <CalendarButton className="btn btn-ghost text-ink" />
              </div>
            </dl>

            <div className="reveal lg:col-span-6" style={{ "--delay": "120ms" } as CSSProperties}>
              <div className="relative">
                <div className="relative aspect-[4/3.4] overflow-hidden bg-kraft p-2.5 shadow-[0_24px_50px_-28px_rgba(42,23,32,.55)] sm:-rotate-1">
                  <div className="h-full w-full overflow-hidden">
                    <MapEmbed />
                  </div>
                </div>
                <Plumeria className="pointer-events-none absolute -right-5 -top-6 w-16 rotate-12" />
              </div>
            </div>
          </div>

          {/* Aviso importante, em forma de carimbo */}
          <aside
            aria-label="Aviso importante"
            className="reveal relative mt-20 grid gap-6 bg-folha p-7 text-paper sm:grid-cols-[auto_1fr] sm:items-center sm:gap-10 sm:p-10"
            style={{ clipPath: "polygon(0 2%, 100% 0, 99.4% 100%, 0.6% 97%)" }}
          >
            <div className="flex items-center gap-4 sm:flex-col sm:items-start">
              <Sunburst className="w-12 shrink-0" />
              <p className="font-display display-soft text-[1.9rem] leading-tight text-manga">
                Confirme
                <br className="hidden sm:block" /> até {wedding.rsvpDeadline.label}
              </p>
            </div>
            <div className="space-y-3 text-[1.02rem] leading-relaxed text-paper/90">
              <p>{wedding.invitation.rsvpRequest}</p>
              <p className="font-semibold text-paper">{wedding.invitation.entryNotice}</p>
              <a href="#confirmar" className="ink-link mt-2 inline-block font-semibold text-manga">
                Confirmar presença agora
              </a>
            </div>
          </aside>
        </div>
      </div>
      {/* Sem galeria, a próxima seção é a confirmação (verde) */}
      <TornEdge
        color="var(--color-blush)"
        side="bottom"
        seed={41}
        className={wedding.photos.gallery.length > 0 ? "" : "bg-folha"}
      />
    </section>
  );
}
