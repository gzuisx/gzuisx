"use client";

import { useEffect, useState } from "react";
import { wedding } from "@/config/wedding";
import { Hibiscus, PalmFrond, Plumeria, Sunburst } from "@/components/botanicals/botanicals";
import { ScallopEdge } from "@/components/ui/edges";

const TARGET = new Date(wedding.date.iso).getTime();

type Parts = { days: number; hours: number; minutes: number; seconds: number };

function diff(now: number): Parts | null {
  const ms = TARGET - now;
  if (ms <= 0) return null;
  const s = Math.floor(ms / 1000);
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  };
}

const pad = (n: number) => n.toString().padStart(2, "0");

export function Countdown() {
  const [parts, setParts] = useState<Parts | null | undefined>(undefined);

  useEffect(() => {
    const tick = () => setParts(diff(Date.now()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const units: { key: keyof Parts; one: string; many: string }[] = [
    { key: "days", one: "dia", many: "dias" },
    { key: "hours", one: "hora", many: "horas" },
    { key: "minutes", one: "minuto", many: "minutos" },
    { key: "seconds", one: "segundo", many: "segundos" },
  ];

  return (
    <section aria-labelledby="contagem-titulo" className="relative isolate">
      <ScallopEdge color="var(--color-hibisco-deep)" side="top" />
      <div className="relative overflow-hidden bg-hibisco-deep px-6 py-16 text-paper sm:py-20">
        <PalmFrond
          fill="#cf2a64"
          rib="#e2467c"
          className="pointer-events-none absolute -left-24 -top-10 w-[30rem] rotate-[18deg] opacity-80"
        />
        <PalmFrond
          seed={31}
          fill="#cf2a64"
          rib="#e2467c"
          className="pointer-events-none absolute -bottom-16 -right-24 w-[26rem] rotate-[200deg] opacity-80"
        />
        <Hibiscus
          petal="var(--color-manga)"
          shade="var(--color-papaia)"
          eye="var(--color-papaia-deep)"
          pollen="var(--color-paper)"
          className="sway-slow pointer-events-none absolute -right-6 top-6 w-20 sm:right-[8%] sm:w-28"
          style={{ ["--origin" as string]: "50% 50%" }}
        />
        <Plumeria className="pointer-events-none absolute bottom-6 left-[6%] w-12 sm:w-16" />

        <div className="relative mx-auto max-w-5xl text-center">
          <h2 id="contagem-titulo" className="kicker text-blush">
            {parts === null ? "Chegou o grande dia" : "Contagem regressiva para o grande dia"}
          </h2>

          {parts === null ? (
            <p className="font-display display-soft mt-6 text-5xl sm:text-7xl">Hoje dizemos sim de novo.</p>
          ) : (
            <div
              className="mt-8 grid grid-cols-4 gap-1 sm:gap-6"
              role="timer"
              aria-live="off"
              aria-label={
                parts
                  ? `Faltam ${parts.days} dias, ${parts.hours} horas e ${parts.minutes} minutos`
                  : "Calculando o tempo restante"
              }
            >
              {units.map((u, i) => {
                const v = parts?.[u.key];
                return (
                  <div key={u.key} className="relative flex flex-col items-center">
                    {i > 0 && (
                      <Sunburst aria-hidden className="absolute -left-1.5 top-[1.1rem] size-3 sm:-left-4 sm:top-[2.6rem] sm:size-4" />
                    )}
                    <span className="font-display tabular display-soft text-[clamp(2.6rem,12vw,6.5rem)] leading-none text-paper">
                      {v === undefined ? "––" : u.key === "days" ? v : pad(v)}
                    </span>
                    <span className="kicker mt-2 text-[0.62rem] text-manga-soft sm:text-[0.72rem]">
                      {v === 1 ? u.one : u.many}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <p className="mx-auto mt-10 max-w-md text-[0.95rem] text-blush">
            {wedding.date.weekday}, {wedding.date.long}, às {wedding.date.time} — horário de Brasília
          </p>
        </div>
      </div>
      <ScallopEdge color="var(--color-hibisco-deep)" side="bottom" />
    </section>
  );
}
