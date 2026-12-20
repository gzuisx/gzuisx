import Link from "next/link";
import { wedding } from "@/config/wedding";
import { Hibiscus, PalmFrond } from "@/components/botanicals/botanicals";

export function Footer() {
  return (
    <footer className="relative isolate overflow-hidden bg-ink px-6 pb-10 pt-20 text-paper/80 sm:px-10">
      <PalmFrond fill="#3a2430" rib="#46303b" className="pointer-events-none absolute -right-24 -top-10 w-[28rem] rotate-[160deg]" />
      <div className="relative mx-auto max-w-6xl">
        <div className="flex flex-col items-start gap-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Hibiscus className="mb-4 w-14" />
            <p className="script text-[3.6rem] leading-none text-paper">
              {wedding.couple.first} &amp; {wedding.couple.second}
            </p>
            <p className="kicker mt-4 text-manga">
              {wedding.date.short} · {wedding.venue.city}, {wedding.venue.state}
            </p>
          </div>
          <nav aria-label="Rodapé" className="flex flex-wrap gap-x-7 gap-y-3 text-[0.95rem]">
            <a href="#confirmar" className="ink-link">Confirmar presença</a>
            <a href="#presentes" className="ink-link">Presentes</a>
            <Link href="/privacidade" className="ink-link">Privacidade</Link>
            <Link href="/admin" prefetch={false} className="ink-link text-paper/55">Área do casal</Link>
          </nav>
        </div>
        <p className="mt-14 border-t border-paper/10 pt-6 text-[0.82rem] text-paper/45">
          Feito com carinho para celebrar {wedding.anniversaryYears} anos de casamento.
        </p>
      </div>
    </footer>
  );
}
