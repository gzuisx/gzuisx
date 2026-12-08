"use client";

import { useState } from "react";
import { mapsEmbedUrl, wedding } from "@/config/wedding";
import { Hibiscus } from "@/components/botanicals/botanicals";

/**
 * O mapa do Google só é carregado quando o convidado toca nele: a página fica
 * mais leve e nenhum dado é enviado ao Google sem ação do visitante (LGPD).
 */
export function MapEmbed() {
  const [loaded, setLoaded] = useState(false);

  if (loaded) {
    return (
      <iframe
        title={`Mapa: ${wedding.venue.name}`}
        src={mapsEmbedUrl}
        className="h-full w-full border-0"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setLoaded(true)}
      className="group relative block h-full w-full overflow-hidden bg-kraft text-left"
      aria-label="Carregar mapa interativo do Google"
    >
      {/* Mapa ilustrado (decorativo) */}
      <svg aria-hidden viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <defs>
          <pattern id="mapgrid" width="26" height="26" patternUnits="userSpaceOnUse">
            <path d="M26 0 H0 V26" fill="none" stroke="#c9ad7e" strokeWidth=".8" />
          </pattern>
        </defs>
        <rect width="400" height="300" fill="url(#mapgrid)" />
        <path d="M-10 230 C60 210 90 150 170 150 S300 90 420 60" stroke="#fbf3e4" strokeWidth="18" fill="none" />
        <path d="M250 -10 C240 80 270 160 250 310" stroke="#fbf3e4" strokeWidth="11" fill="none" />
        <path d="M-10 230 C60 210 90 150 170 150 S300 90 420 60" stroke="#c9ad7e" strokeWidth="1.2" strokeDasharray="7 7" fill="none" />
        <path d="M40 40 C70 20 120 30 130 60 C140 90 90 110 60 100 C30 90 20 60 40 40Z" fill="#a8bf86" opacity=".7" />
        <path d="M300 200 C330 180 380 190 385 225 C390 260 340 275 310 260 C285 248 280 215 300 200Z" fill="#a8bf86" opacity=".7" />
        <ellipse cx="110" cy="250" rx="34" ry="14" fill="#9ec5c9" opacity=".7" />
      </svg>
      <div className="absolute left-1/2 top-[44%] w-16 -translate-x-1/2 -translate-y-full transition-transform duration-500 group-hover:-translate-y-[110%]">
        <Hibiscus className="drop-shadow-[0_6px_6px_rgba(42,23,32,.25)]" />
      </div>
      <span className="absolute left-1/2 top-[48%] -translate-x-1/2 whitespace-nowrap bg-paper px-3 py-1 font-display text-lg text-ink shadow-[2px_2px_0_var(--color-ink)]">
        {wedding.venue.name}
      </span>
      <span className="kicker absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap bg-paper/85 px-2.5 py-1 text-ink-soft">
        Toque para ver o mapa
      </span>
    </button>
  );
}
