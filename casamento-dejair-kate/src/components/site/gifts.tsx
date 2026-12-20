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

type Giver = { name: string; email: string };
type Step = "who" | "pay" | "sending" | "thanks";

/**
 * Etapas do presente: 1) quem presenteia (nome e e-mail obrigatórios);
 * 2) Pix com o valor do presente; 3) "Já fiz o Pix" → agradecimento na tela,
 * e-mail para quem presenteou e aviso para os noivos.
 */
function GiftCheckout({
  gift,
  payload,
  giver,
  onGiver,
  cardEnabled,
}: {
  gift: Gift;
  payload: string;
  giver: Giver | null;
  onGiver: (g: Giver) => void;
  cardEnabled: boolean;
}) {
  const [step, setStep] = useState<Step>(giver ? "pay" : "who");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cardBusy, setCardBusy] = useState(false);
  const [thanks, setThanks] = useState<{ text: string; mailed: boolean } | null>(null);

  const saveGiver = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const name = String(f.get("giver-name") ?? "").trim().replace(/\s+/g, " ");
    const email = String(f.get("giver-email") ?? "").trim();
    if (name.split(" ").length < 2) {
      setError("Digite seu nome e sobrenome.");
      return;
    }
    setError(null);
    onGiver({ name, email });
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (submitter?.value === "card") void payByCard({ name, email }, "who");
    else setStep("pay");
  };

  const confirm = async () => {
    if (!giver) return setStep("who");
    setStep("sending");
    setError(null);
    try {
      const res = await fetch("/api/gifts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ giftId: gift.id, name: giver.name, email: giver.email, message: message.trim() || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Não foi possível enviar agora. Tente de novo em instantes.");
      setThanks({ text: data.thanks, mailed: Boolean(data.mailed) });
      setStep("thanks");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível enviar agora.");
      setStep("pay");
    }
  };

  const payByCard = async (who: Giver | null = giver, back: Step = "pay") => {
    if (!who) return setStep("who");
    setCardBusy(true);
    setStep(back === "who" ? "who" : "sending");
    setError(null);
    try {
      const res = await fetch("/api/gifts/card", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ giftId: gift.id, name: who.name, email: who.email, message: message.trim() || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error || "Não foi possível abrir o pagamento no cartão agora.");
      window.location.assign(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível abrir o pagamento no cartão agora.");
      setCardBusy(false);
      setStep(back);
    }
  };

  if (step === "thanks" && thanks) {
    return (
      <div className="mt-6" role="status">
        <div className="border-l-[3px] border-hibisco bg-blush/50 px-5 py-4">
          <p className="kicker text-hibisco-deep">Obrigado, {giver?.name.split(" ")[0]}!</p>
          <p className="mt-2 font-display text-[1.25rem] leading-snug text-ink">{thanks.text}</p>
        </div>
        <p className="mt-4 text-[0.95rem] text-ink-soft">
          {thanks.mailed
            ? `Enviamos esta mensagem também para ${giver?.email}.`
            : "Os noivos já receberam o seu aviso."}
        </p>
      </div>
    );
  }

  if (step === "who") {
    return (
      <form onSubmit={saveGiver} className="mt-6 space-y-4">
        <p className="text-ink-soft">Conte para os noivos quem está dando este presente e escolha como quer pagar.</p>
        <label className="block">
          <span className="mb-1.5 block text-[0.92rem] font-semibold">Seu nome completo</span>
          <input name="giver-name" required minLength={3} maxLength={120} autoComplete="name" autoCapitalize="words" className="field" defaultValue={giver?.name} placeholder="Ex.: Maria da Silva" />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[0.92rem] font-semibold">Seu e-mail</span>
          <input name="giver-email" type="email" required maxLength={160} autoComplete="email" inputMode="email" className="field" defaultValue={giver?.email} placeholder="voce@exemplo.com" />
        </label>
        {error && (
          <p role="alert" className="border-l-[3px] border-hibisco bg-blush/60 px-4 py-2.5 text-[0.95rem]">
            {error}
          </p>
        )}
        <label className="block">
          <span className="mb-1.5 block text-[0.92rem] font-semibold">
            Recado para os noivos <span className="font-normal text-ink-mute">(opcional)</span>
          </span>
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} maxLength={600} rows={2} className="field resize-none" />
        </label>
        <div className={cardEnabled ? "grid gap-3 sm:grid-cols-2" : ""}>
          <button type="submit" name="method" value="pix" disabled={cardBusy} className="btn w-full">
            {cardEnabled ? "Pagar com Pix" : "Continuar para o Pix"}
          </button>
          {cardEnabled && (
            <button type="submit" name="method" value="card" disabled={cardBusy} className="btn w-full">
              {cardBusy ? "Abrindo o pagamento…" : "Pagar no cartão de crédito"}
            </button>
          )}
        </div>
        <p className="text-[0.82rem] leading-relaxed text-ink-mute">
          Usamos seu nome e e-mail só para avisar os noivos do presente e para mandar o seu agradecimento.
          {cardEnabled && " No cartão, o pagamento é feito no ambiente seguro da InfinitePay."}
        </p>
      </form>
    );
  }

  return (
    <>
      <p className="mt-5 text-[0.98rem] text-ink-soft">
        <span className="font-semibold text-ink">{giver?.name}</span>, você está presenteando os noivos com{" "}
        <span className="text-ink">{gift.name}</span>.{" "}
        <button type="button" onClick={() => setStep("who")} className="ink-link text-[0.9rem] text-hibisco-deep">
          Não é você?
        </button>
      </p>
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
      <CopyButton value={payload} label="Copiar Pix copia e cola" className="btn btn-ghost mt-7 w-full" />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[0.92rem]">
        <span className="text-ink-mute">
          Chave Pix: <span className="font-medium text-ink break-all">{pix.key}</span>
        </span>
        <CopyButton value={pix.key!} label="Copiar chave" className="ink-link font-semibold text-hibisco-deep" />
      </div>

      <div className="mt-6 border-t border-dashed border-ink/25 pt-5">
        {error && (
          <p role="alert" className="mt-3 border-l-[3px] border-hibisco bg-blush/60 px-4 py-2.5 text-[0.95rem]">
            {error}
          </p>
        )}
        <button type="button" onClick={confirm} disabled={step === "sending"} className="btn w-full">
          {step === "sending" ? "Enviando…" : "Já fiz o Pix"}
        </button>
        {cardEnabled && (
          <button type="button" onClick={() => void payByCard()} disabled={step === "sending"} className="btn btn-ghost mt-3 w-full">
            Prefiro pagar no cartão de crédito
          </button>
        )}
        <p className="mt-4 text-[0.82rem] leading-relaxed text-ink-mute">
          O pagamento acontece somente no app do seu banco. O site não recebe nem confere pagamentos: ele só avisa os noivos do seu presente.
          {cardEnabled && " No cartão, o pagamento é feito no ambiente seguro da InfinitePay."}
        </p>
      </div>
    </>
  );
}

type CardReturn = { status: "pending" | "approved" | "rejected" | "declared"; giftName: string; thanks: string | null; mailed: boolean };

/** Mostra o resultado quando o convidado volta do checkout da InfinitePay. */
function CardReturnNotice() {
  const [info, setInfo] = useState<CardReturn | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("presente");
    if (!ref) return;
    let tries = 0;
    let timer: number | undefined;
    const check = async () => {
      const q = new URLSearchParams({ ref });
      for (const k of ["slug", "transaction_nsu"]) {
        const v = params.get(k);
        if (v) q.set(k, v);
      }
      const res = await fetch(`/api/gifts/status?${q}`).catch(() => null);
      if (!res?.ok) return;
      const data = (await res.json()) as CardReturn;
      setInfo(data);
      if (data.status === "pending" && ++tries < 10) timer = window.setTimeout(check, 4000);
    };
    void check();
    return () => window.clearTimeout(timer);
  }, []);
  if (!info) return null;
  const close = () => {
    setInfo(null);
    window.history.replaceState(null, "", window.location.pathname + "#presentes");
  };
  return (
    <div role="status" className="relative mx-auto mt-10 max-w-2xl border-l-[3px] border-hibisco bg-blush/50 px-6 py-5">
      <button type="button" onClick={close} className="absolute right-2 top-2 grid size-9 place-items-center text-ink-soft" aria-label="Fechar">
        ×
      </button>
      {info.status === "approved" && info.thanks ? (
        <>
          <p className="font-display text-[1.3rem] leading-snug text-ink">{info.thanks}</p>
          {info.mailed && <p className="mt-2 text-[0.95rem] text-ink-soft">Enviamos esta mensagem também para o seu e-mail.</p>}
        </>
      ) : info.status === "rejected" ? (
        <p className="text-ink">O pagamento de “{info.giftName}” não foi aprovado. Você pode tentar de novo com outro cartão ou pagar por Pix.</p>
      ) : (
        <p className="text-ink">
          Seu pagamento de “{info.giftName}” está em análise na InfinitePay. Assim que for aprovado, você recebe o agradecimento por e-mail.
        </p>
      )}
    </div>
  );
}

export function Gifts({ cardEnabled = false }: { cardEnabled?: boolean }) {
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("todos");
  const [selected, setSelected] = useState<Gift | null>(null);
  const [expanded, setExpanded] = useState(false);
  // Quem está presenteando (fica lembrado enquanto a página está aberta).
  const [giver, setGiver] = useState<Giver | null>(null);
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
              <p className="kicker reveal text-hibisco-deep">Para brindar os próximos 25</p>
              <h2 id="presentes-titulo" className="reveal display-soft mt-3 text-[clamp(2.8rem,9vw,5.2rem)] leading-[0.95]">
                {wedding.gifts.title.split(" ").slice(0, -1).join(" ")}{" "}
                <em className="text-hibisco-deep">{wedding.gifts.title.split(" ").slice(-1)}</em>
              </h2>
              {wedding.gifts.lead && (
                <p className="reveal mt-6 max-w-xl border-l-[3px] border-hibisco pl-5 font-display text-[1.35rem] leading-snug text-ink sm:text-[1.5rem]">
                  “{wedding.gifts.lead}”
                </p>
              )}
            </div>
            <div className="reveal lg:col-span-5 lg:pb-3">
              <p className="text-[1.1rem] text-ink-soft">{wedding.gifts.intro}</p>
              <p className="mt-2 flex items-center gap-2 text-[0.92rem] text-ink-mute">
                <Sunburst className="size-3.5 shrink-0" />
                Toque em um presente para escolher como pagar: cartão de crédito ou Pix.
              </p>
            </div>
          </div>

          <CardReturnNotice />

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
            <div className="sticky top-3 z-20 -mx-3 -mt-4 h-0">
              <button type="button" onClick={close} className="grid size-11 place-items-center rounded-full bg-paper/90 text-ink-soft shadow-[0_1px_6px_rgb(42_23_32/0.15)]" aria-label="Fechar">
                <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden>
                  <path d="M2 2 L18 18 M18 2 L2 18" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <p className="kicker mt-11 text-papaia-deep">Seu presente</p>
            <h3 id="presente-nome" className="display-soft mt-2 pr-16 text-[2rem] leading-tight">
              {selected.name}
            </h3>
            <p className="font-display tabular mt-1 text-[2.4rem] text-hibisco-deep">{formatBRL(selected.price)}</p>

            {pixReady && payload ? (
              <GiftCheckout key={selected.id} gift={selected} payload={payload} giver={giver} onGiver={setGiver} cardEnabled={cardEnabled} />
            ) : (
              <p className="mt-6 border-l-[3px] border-manga bg-manga-soft/60 px-4 py-3 text-ink-soft">
                Os dados de Pix dos noivos serão publicados aqui em breve. Obrigado pelo carinho!
              </p>
            )}
          </div>
        )}
      </dialog>
    </section>
  );
}
