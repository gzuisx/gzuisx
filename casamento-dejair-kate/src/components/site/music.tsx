"use client";

import { useState } from "react";
import { wedding } from "@/config/wedding";

/**
 * Botão flutuante de música. O som só começa com um toque do convidado
 * (os navegadores bloqueiam som automático). Toca o vídeo do YouTube num
 * mini player discreto; "Parar" desliga de vez.
 */
export function Music() {
  const [on, setOn] = useState(false);
  const music = wedding.music;
  if (!music) return null;

  if (!on) {
    return (
      <button
        type="button"
        onClick={() => setOn(true)}
        className="group fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-hibisco py-2.5 pl-3 pr-4 text-[0.88rem] font-semibold text-paper shadow-[0_14px_30px_-12px_rgba(42,23,32,.6)] transition-transform hover:scale-105 sm:bottom-6 sm:right-6"
        aria-label={`Tocar música: ${music.title}`}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden fill="currentColor">
          <path d="M9 18.5a3 3 0 1 1-2-2.83V5.5l12-2.5v12.5a3 3 0 1 1-2-2.83V6.6L9 8.27z" />
        </svg>
        Tocar música
      </button>
    );
  }

  return (
    <div
      role="region"
      aria-label="Música do site"
      className="fixed bottom-4 right-4 z-40 flex w-[17.5rem] items-center gap-3 rounded-xl bg-ink p-2 pr-3 text-paper shadow-[0_18px_40px_-14px_rgba(42,23,32,.7)] sm:bottom-6 sm:right-6"
    >
      {/* mini player (se o celular bloquear o som automático, é só tocar no play) */}
      <div className="aspect-video w-28 shrink-0 overflow-hidden rounded-md bg-black">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${music.youtubeId}?autoplay=1&playsinline=1&rel=0&loop=1&playlist=${music.youtubeId}`}
          title={music.title}
          allow="autoplay; encrypted-media; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          className="size-full"
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-[0.78rem] leading-snug text-paper/85">♪ {music.title}</p>
        <button
          type="button"
          onClick={() => setOn(false)}
          className="-ml-1 mt-1 rounded-full px-1 py-0.5 text-[0.8rem] font-semibold text-manga hover:bg-paper/10"
        >
          Parar música
        </button>
      </div>
    </div>
  );
}
