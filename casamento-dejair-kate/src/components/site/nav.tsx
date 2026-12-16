"use client";

import { useEffect, useState } from "react";
import { wedding } from "@/config/wedding";
import { Hibiscus, Monstera, PalmFrond } from "@/components/botanicals/botanicals";

const links = [
  { href: "#convite", label: "O convite" },
  ...(wedding.story.paragraphs.length > 0 ? [{ href: "#historia", label: "Nossa história" }] : []),
  { href: "#o-dia", label: "O grande dia" },
  ...(wedding.photos.gallery.length > 0 ? [{ href: "#retratos", label: "Retratos" }] : []),
  { href: "#presentes", label: "Presentes" },
];

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-[background-color,box-shadow,backdrop-filter] duration-500 ${
          scrolled ? "bg-paper/90 shadow-[0_1px_0_rgba(42,23,32,.08)] backdrop-blur-md" : "bg-transparent"
        }`}
      >
        <nav aria-label="Principal" className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <a href="#inicio" className="group flex items-baseline gap-1.5 text-ink" aria-label="Início">
            <span className="font-display text-xl tracking-tight display-soft">D</span>
            <span className="script -mb-1 text-[1.9rem] text-hibisco-deep transition-transform duration-500 group-hover:rotate-12">&amp;</span>
            <span className="font-display text-xl tracking-tight display-soft">K</span>
          </a>

          <ul className="hidden items-center gap-8 text-[0.95rem] lg:flex">
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="ink-link text-ink-soft hover:text-ink">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-2">
            <a href="#confirmar" className="btn min-h-10 px-4 py-2 text-[0.88rem] shadow-[2px_2px_0_0_var(--color-ink)]">
              Confirmar presença
            </a>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="grid size-11 place-items-center text-ink lg:hidden"
              aria-label="Abrir menu"
              aria-expanded={open}
              aria-controls="menu-mobile"
            >
              <svg width="26" height="18" viewBox="0 0 26 18" aria-hidden>
                <path d="M1 2 C8 1 17 3 25 2 M1 9 C9 10 16 8 25 9 M7 16 C13 15 19 17 25 16" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </nav>
      </header>

      {/* Menu mobile: tela cheia em hibisco, com recortes botânicos */}
      <div
        id="menu-mobile"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className={`fixed inset-0 z-50 overflow-hidden bg-hibisco-deep text-paper transition-[clip-path,visibility] duration-700 ease-[var(--ease-soft)] lg:hidden ${
          open ? "visible [clip-path:circle(150%_at_100%_0)]" : "invisible [clip-path:circle(0%_at_100%_0)]"
        }`}
      >
        <PalmFrond fill="#f4648f" rib="#ff8fb0" className="absolute -bottom-10 -left-16 w-[120%] rotate-[8deg] opacity-60" />
        <Monstera fill="#9c1043" vein="#c42a62" className="absolute -right-14 top-24 w-64 -rotate-[30deg]" />
        <Hibiscus petal="var(--color-manga)" shade="var(--color-papaia)" eye="var(--color-papaia-deep)" pollen="var(--color-paper)" className="absolute bottom-24 right-6 w-28" />

        <div className="relative flex h-16 items-center justify-between px-5">
          <span className="kicker text-blush">{wedding.couple.first} &amp; {wedding.couple.second}</span>
          <button type="button" onClick={() => setOpen(false)} className="grid size-11 place-items-center" aria-label="Fechar menu">
            <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
              <path d="M2 2 L18 18 M18 2 L2 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <ul className="relative mt-8 space-y-2 px-7">
          {[...links, { href: "#confirmar", label: "Confirmar presença" }].map((l, i) => (
            <li
              key={l.href}
              className="transition-[opacity,transform] duration-700"
              style={{ transitionDelay: open ? `${120 + i * 60}ms` : "0ms", opacity: open ? 1 : 0, transform: open ? "none" : "translateY(18px)" }}
            >
              <a href={l.href} onClick={() => setOpen(false)} className="font-display display-soft block py-1.5 text-[2.6rem] leading-tight">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <p className="absolute bottom-8 left-7 kicker text-blush">
          {wedding.date.short} · {wedding.date.time}
        </p>
      </div>
    </>
  );
}
