"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { wedding, type Gift } from "@/config/wedding";
import { buildPixPayload } from "@/lib/pix";
import { formatBRL } from "@/lib/text";
import { Hibiscus, Monstera, Plumeria, Sunburst } from "@/components/botanicals/botanicals";
import { TornEdge } from "@/components/ui/edges";

/**
 * Lista embaralhada (pedido dos noivos: nada de ordem por preço).
 * Embaralhamento com semente fixa, para a ordem ser a mesma no servidor e no
 * navegador e não mudar a cada visita.
 */
function shuffled<T>(items: readonly T[], seed: number): T[] {
  const out = [...items];
  let t = seed;
  const rand = () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
const GIFT_ORDER_SEED = 2603;
const gifts: readonly Gift[] = shuffled(wedding.gifts.items, GIFT_ORDER_SEED);
const pix = wedding.gifts.pix;
const pixReady = Boolean(pix.key && pix.receiverName && pix.city);

const filters = [
  { id: "todos", label: "Todos", test: () => true },
  { id: "mimos", label: "Até R$ 100", test: (g: Gift) => g.price <= 100 },
  { id: "casa", label: "R$ 120 a R$ 500", test: (g: Gift) => g.price > 100 && g.price <= 500 },
  { id: "grandes", label: "Acima de R$ 500", test: (g: Gift) => g.price > 500 },
] as const;

function CopyButton({ value, label, className = "" }: { value: string; label: string; className?: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 2400);
  };
  return (
    <button type="button" onClick={copy} className={className} aria-live="polite">
      {done ? "Copiado!" : label}
    </button>
  );
}

function PixQr({ payload }: { payload: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    import("qrcode").then((QR) =>
      QR.toString(payload, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#2a1720", light: "#fffaf0" } }).then(
        (s) => alive && setSvg(s),
      ),
    );
    return () => {
      alive = false;
    };
  }, [payload]);
  return (
    <div
      className="aspect-square w-full bg-[#fffaf0] [&>svg]:h-full [&>svg]:w-full"
      role="img"
      aria-label="QR Code do Pix"
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    />
  );
}

export function Gifts() {
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("todos");
  const [selected, setSelected] = useState<Gift | null>(null);
  const [expanded, setExpanded] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const list = useMemo(() => {
    const f = filters.find((x) => x.id === filter)!;
    return gifts.map((g, i) => ({ ...g, n: i + 1 })).filter(f.test);
  }, [filter]);
  const PREVIEW = 12;
  const collapsed = filter === "todos" && !expanded && list.length > PREVIEW;
  const visible = collapsed ? list.slice(0, PREVIEW) : list;

  const payload = useMemo(
    () =>
      selected && pixReady
        ? buildPixPayload({
            key: pix.key!,
            receiverName: pix.receiverName!,
            city: pix.city!,
            amount: selected.price,
            description: selected.name,
          })
        : null,
    [selected],
  );

  const openGift = (g: Gift) => {
    setSelected(g);
    dialogRef.current?.showModal();
  };
  const close = () => dialogRef.current?.close();

  return (
    <section id="presentes" aria-labelledby="presentes-titulo" className="relative isolate">
      <TornEdge color="var(--color-paper-2)" side="top" seed={77} className="bg-folha" />
      <div className="relative overflow-hidden bg-paper-2 px-6 pb-24 pt-16 sm:px-10 sm:pb-32 sm:pt-24">
        <Monstera className="pointer-events-none absolute -left-24 top-24 w-72 rotate-[30deg] opacity-[.14]" />

        <div className="relative mx-auto max-w-6xl">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <p className="kicker reveal text-hibisco-deep">Lista de presentes</p>
              <h2 id="presentes-titulo" className="reveal display-soft mt-3 text-[clamp(2.8rem,9vw,5.2rem)] leading-[0.95]">
                Para brindar os <em className="text-hibisco-deep">próximos 25</em>
              </h2>
            </div>
            <div className="reveal lg:col-span-5 lg:pb-3">
              <p className="text-[1.1rem] text-ink-soft">{wedding.gifts.intro}</p>
              <p className="mt-2 flex items-center gap-2 text-[0.92rem] text-ink-mute">
                <Sunburst className="size-3.5 shrink-0" />
                Toque em um presente para ver o QR Code e o Pix copia e cola.
              </p>
            </div>
          </div>

          {/* Filtros por faixa de valor */}
          <div className="reveal -mx-6 mt-12 overflow-x-auto px-6 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
            <div role="radiogroup" aria-label="Filtrar por valor" className="flex w-max gap-2">
              {filters.map((f) => {
                const on = f.id === filter;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setFilter(f.id)}
                    className={`min-h-11 whitespace-nowrap border-[1.5px] px-4 text-[0.92rem] font-medium transition-colors duration-300 ${
                      on ? "border-ink bg-ink text-paper" : "border-ink/25 text-ink-soft hover:border-ink/60 hover:text-ink"
                    }`}
                    style={{ borderRadius: "3px 5px 3px 6px" }}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* "Cardápio" de presentes */}
          <ol className="mt-8 grid gap-x-16 lg:grid-cols-2" aria-live="polite">
            {visible.map((g) => (
              <li key={g.id} className="border-b border-dashed border-ink/25">
                <button
                  type="button"
                  onClick={() => openGift(g)}
                  className="group relative grid w-full grid-cols-[2.2rem_1fr_auto] items-baseline gap-x-3 py-4 text-left sm:py-5"
                  aria-label={`${g.name}, ${formatBRL(g.price)}. Presentear`}
                >
                  <span aria-hidden className="absolute inset-y-1 -inset-x-3 origin-left scale-x-0 bg-manga-soft transition-transform duration-500 ease-[var(--ease-soft)] group-hover:scale-x-100 group-focus-visible:scale-x-100" />
                  <span className="kicker relative tabular text-papaia-deep">{g.n.toString().padStart(2, "0")}</span>
                  <span className="relative font-display text-[1.22rem] leading-snug text-ink sm:text-[1.35rem]">{g.name}</span>
                  <span className="relative flex items-baseline gap-3">
                    <span className="font-display tabular whitespace-nowrap text-[1.15rem] text-ink sm:text-[1.25rem]">
                      {formatBRL(g.price).replace(",00", "")}
                    </span>
                    <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden className="text-hibisco-deep transition-transform duration-500 group-hover:translate-x-1">
                      <path d="M1 6 C6 5.5 11 6.5 16 6 M11.5 1.5 L16.5 6 L11.5 10.5" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {collapsed && (
            <div className="mt-10 flex justify-center">
              <button type="button" onClick={() => setExpanded(true)} className="btn btn-ghost text-ink">
                Ver todos os {list.length} presentes
              </button>
            </div>
          )}
        </div>
      </div>
      <TornEdge color="var(--color-paper-2)" side="bottom" seed={91} className="bg-ink" />

      {/* Folha de pagamento (bottom sheet no celular) */}
      <dialog
        ref={dialogRef}
        onClose={() => setSelected(null)}
        onClick={(e) => e.target === e.currentTarget && close()}
        aria-labelledby="presente-nome"
        className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overflow-y-auto bg-paper p-0 text-ink backdrop:bg-ink/55 backdrop:backdrop-blur-[2px] sm:inset-0 sm:m-auto sm:h-fit sm:max-w-lg"
        style={{ borderRadius: "6px 6px 0 0" }}
      >
        {selected && (
          <div className="relative px-6 pb-8 pt-7 sm:px-9 sm:pb-10">
            <Hibiscus className="pointer-events-none absolute -right-4 -top-5 w-24 rotate-12" />
            <Plumeria className="pointer-events-none absolute right-16 top-10 w-9" />
            <button type="button" onClick={close} className="absolute left-3 top-3 grid size-11 place-items-center text-ink-soft" aria-label="Fechar">
              <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden>
                <path d="M2 2 L18 18 M18 2 L2 18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
            </button>

            <p className="kicker mt-6 text-papaia-deep">Seu presente</p>
            <h3 id="presente-nome" className="display-soft mt-2 pr-16 text-[2rem] leading-tight">
              {selected.name}
            </h3>
            <p className="font-display tabular mt-1 text-[2.4rem] text-hibisco-deep">{formatBRL(selected.price)}</p>

            {pixReady && payload ? (
              <>
                <div className="mt-6 grid gap-6 sm:grid-cols-[11rem_1fr] sm:items-center">
                  <div className="mx-auto w-48 border-[1.5px] border-ink/15 p-2 sm:w-full">
                    <PixQr payload={payload} />
                  </div>
                  <ol className="space-y-2.5 text-[0.98rem] text-ink-soft">
                    {["Abra o app do seu banco e escolha Pix.", "Leia o QR Code ou use o Pix copia e cola.", "Confira o valor e confirme."].map((t, i) => (
                      <li key={t} className="flex gap-3">
                        <span className="font-display text-hibisco-deep">{i + 1}.</span>
                        {t}
                      </li>
                    ))}
                  </ol>
                </div>
                <CopyButton value={payload} label="Copiar Pix copia e cola" className="btn mt-7 w-full" />
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-ink/25 pt-4 text-[0.92rem]">
                  <span className="text-ink-mute">
                    Chave Pix: <span className="font-medium text-ink break-all">{pix.key}</span>
                  </span>
                  <CopyButton value={pix.key!} label="Copiar chave" className="ink-link font-semibold text-hibisco-deep" />
                </div>
              </>
            ) : (
              <p className="mt-6 border-l-[3px] border-manga bg-manga-soft/60 px-4 py-3 text-ink-soft">
                Os dados de Pix dos noivos serão publicados aqui em breve. Obrigado pelo carinho!
              </p>
            )}

            <p className="mt-6 text-[0.85rem] leading-relaxed text-ink-mute">
              O pagamento acontece somente no app do seu banco — este site não recebe, processa nem registra pagamentos.
            </p>
          </div>
        )}
      </dialog>
    </section>
  );
}
