"use client";

import { useEffect, useRef, useState } from "react";
import { wedding } from "@/config/wedding";

/* Tipos mínimos da API de player do YouTube (iframe_api). */
type YTPlayer = { playVideo(): void; pauseVideo(): void; getPlayerState(): number };
type YTNamespace = {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string;
      host?: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: () => void;
        onStateChange?: (e: { data: number }) => void;
        onError?: (e: { data: number }) => void;
      };
    },
  ) => YTPlayer;
};
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;
function loadYouTubeApi(): Promise<YTNamespace> {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      if (window.YT) resolve(window.YT);
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.onerror = () => {
      apiPromise = null;
      reject(new Error("youtube"));
    };
    document.head.appendChild(s);
  });
  return apiPromise;
}

type Status = "idle" | "loading" | "playing" | "paused" | "tap" | "blocked";

/**
 * Música do site (vídeo do YouTube escolhido pelos noivos).
 * O player é preparado em segundo plano; o som só começa com o toque do
 * convidado. Se o celular exigir, aparece o aviso para tocar no ▶ do vídeo.
 */
export function Music() {
  const music = wedding.music;
  if (!music) return null;
  if (music.src) return <NativeMusic src={music.src} title={music.title} />;
  if (music.youtubeId) return <YouTubeMusic youtubeId={music.youtubeId} title={music.title} />;
  return null;
}

const pill =
  "fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-hibisco py-2.5 pl-3 pr-4 text-[0.88rem] font-semibold text-paper shadow-[0_14px_30px_-12px_rgba(42,23,32,.6)] transition-transform hover:scale-105 sm:bottom-6 sm:right-6";

function NoteIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden fill="currentColor">
      <path d="M9 18.5a3 3 0 1 1-2-2.83V5.5l12-2.5v12.5a3 3 0 1 1-2-2.83V6.6L9 8.27z" />
    </svg>
  );
}

/** Áudio próprio do site: um toque e toca, repetindo, sem sair da página. */
function NativeMusic({ src, title }: { src: string; title: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) void a.play().catch(() => setPlaying(false));
    else a.pause();
  };
  return (
    <>
      <audio
        ref={audio}
        src={src}
        loop
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <button type="button" onClick={toggle} className={pill} aria-pressed={playing} aria-label={playing ? `Pausar música: ${title}` : `Tocar música: ${title}`}>
        {playing ? (
          <span aria-hidden className="flex h-[18px] items-end gap-[3px]">
            {[0, 1, 2].map((i) => (
              <span key={i} className="w-[3px] animate-pulse rounded-sm bg-current" style={{ height: `${8 + i * 4}px`, animationDelay: `${i * 0.2}s` }} />
            ))}
          </span>
        ) : (
          <NoteIcon />
        )}
        {playing ? "Pausar música" : "Tocar música"}
      </button>
    </>
  );
}

function YouTubeMusic({ youtubeId, title }: { youtubeId: string; title: string }) {
  const music = { youtubeId, title };
  const holder = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const ready = useRef(false);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>("idle");

  // Prepara o player depois que a página carrega, para o toque já tocar.
  useEffect(() => {
    if (!music) return;
    let cancelled = false;
    const start = () => {
      loadYouTubeApi()
        .then((YT) => {
          if (cancelled || !holder.current || player.current) return;
          player.current = new YT.Player(holder.current, {
            videoId: music.youtubeId,
            host: "https://www.youtube-nocookie.com",
            width: "100%",
            height: "100%",
            playerVars: { playsinline: 1, rel: 0, loop: 1, playlist: music.youtubeId, controls: 1 },
            events: {
              onReady: () => {
                ready.current = true;
              },
              onStateChange: (e) => {
                if (e.data === 1) setStatus("playing");
                else if (e.data === 2) setStatus("paused");
              },
              onError: (e) => {
                // 101/150: o dono do vídeo não permite tocar fora do YouTube
                setStatus(e.data === 101 || e.data === 150 ? "blocked" : "tap");
              },
            },
          });
        })
        .catch(() => setStatus("blocked"));
    };
    const t = window.setTimeout(start, 2500);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [youtubeId]); // eslint-disable-line react-hooks/exhaustive-deps

  const play = () => {
    setOpen(true);
    if (player.current && ready.current) {
      player.current.playVideo(); // dentro do toque: o celular permite o som
      setStatus("loading");
      // Se o navegador não deixou começar, pede o toque no ▶ do vídeo.
      window.setTimeout(() => {
        setStatus((s) => (s === "loading" ? "tap" : s));
      }, 2000);
    } else {
      setStatus("tap");
    }
  };
  const stop = () => {
    player.current?.pauseVideo();
    setOpen(false);
  };

  const hint =
    status === "tap"
      ? "Toque no ▶ do vídeo para começar."
      : status === "blocked"
        ? "Não deu para tocar aqui."
        : status === "playing"
          ? "Tocando agora"
          : "Preparando…";

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={play}
          className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-hibisco py-2.5 pl-3 pr-4 text-[0.88rem] font-semibold text-paper shadow-[0_14px_30px_-12px_rgba(42,23,32,.6)] transition-transform hover:scale-105 sm:bottom-6 sm:right-6"
          aria-label={`Tocar música: ${music.title}`}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden fill="currentColor">
            <path d="M9 18.5a3 3 0 1 1-2-2.83V5.5l12-2.5v12.5a3 3 0 1 1-2-2.83V6.6L9 8.27z" />
          </svg>
          {status === "paused" ? "Continuar música" : "Tocar música"}
        </button>
      )}
      <div
        role="region"
        aria-label="Música do site"
        aria-hidden={!open}
        className={
          open
            ? "fixed bottom-4 right-4 z-40 flex w-[18rem] items-center gap-3 rounded-xl bg-ink p-2 pr-3 text-paper shadow-[0_18px_40px_-14px_rgba(42,23,32,.7)] sm:bottom-6 sm:right-6"
            : "pointer-events-none fixed bottom-0 right-0 -z-10 size-px overflow-hidden opacity-0"
        }
      >
        <div className="aspect-video w-32 shrink-0 overflow-hidden rounded-md bg-black">
          <div ref={holder} className="size-full" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[0.78rem] leading-snug text-paper/85">♪ {music.title}</p>
          <p className="mt-0.5 text-[0.74rem] text-manga" aria-live="polite">
            {status === "blocked" ? (
              <a
                href={`https://www.youtube.com/watch?v=${music.youtubeId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                Ouvir no YouTube
              </a>
            ) : (
              hint
            )}
          </p>
          <button
            type="button"
            onClick={stop}
            className="-ml-1 mt-1 rounded-full px-1 py-0.5 text-[0.8rem] font-semibold text-paper hover:bg-paper/10"
          >
            Parar música
          </button>
        </div>
      </div>
    </>
  );
}
