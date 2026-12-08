"use client";

import Image from "next/image";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { wedding } from "@/config/wedding";
import { firstName } from "@/lib/text";
import type { PublicInvite, RsvpResult } from "@/lib/types";
import {
  Hibiscus,
  Monstera,
  PalmFrond,
  Plumeria,
  Sunburst,
} from "@/components/botanicals/botanicals";
import { CalendarButton } from "./calendar-button";

type Ident =
  | { name: string; website: string }
  | { token: string; guestId?: string }
  | { resume: true };

type Person = { id: string; name: string | null };

type Stage =
  | { kind: "search" }
  | { kind: "pick"; label: string; people: Person[]; token: string }
  | {
      kind: "pin";
      mode: "create" | "enter";
      firstName: string;
      ident: Ident;
      resumed: boolean;
    }
  | { kind: "form"; invite: PublicInvite; created: boolean }
  | { kind: "done"; invite: PublicInvite; result: RsvpResult };

type LookupResponse =
  | { step: "pick"; label: string; people: Person[] }
  | { step: "create_pin" | "enter_pin"; firstName: string }
  | { step: "ok"; created: boolean; invite: PublicInvite };

type Answer = { attending: boolean | null; name: string };

async function post<T>(
  url: string,
  body: unknown,
): Promise<
  { ok: true; data: T } | { ok: false; error: string; code?: string }
> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "same-origin",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok)
      return {
        ok: false,
        error: data.error ?? "Não foi possível concluir. Tente novamente.",
        code: data.code,
      };
    return { ok: true, data: data as T };
  } catch {
    return {
      ok: false,
      error:
        "Sem conexão com a internet. Verifique sua rede e tente novamente.",
    };
  }
}

function joinNames(names: string[]) {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

export function Rsvp() {
  const [stage, setStage] = useState<Stage>({ kind: "search" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const photo = wedding.photos.rsvp;

  const focusPanel = () => {
    requestAnimationFrame(() => {
      panelRef.current?.focus({ preventScroll: true });
      panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const lookup = useCallback(
    async (ident: Ident, pin?: string, opts?: { silent?: boolean }) => {
      setBusy(true);
      setError(null);
      const res = await post<LookupResponse>("/api/rsvp/lookup", {
        ...ident,
        ...(pin ? { pin } : {}),
      });
      setBusy(false);
      if (!res.ok) {
        if (!opts?.silent) setError(res.error);
        return;
      }
      const d = res.data;
      if (d.step === "pick") {
        setStage({
          kind: "pick",
          label: d.label,
          people: d.people,
          token: "token" in ident ? ident.token : "",
        });
      } else if (d.step === "ok") {
        setStage({ kind: "form", invite: d.invite, created: d.created });
      } else {
        setStage({
          kind: "pin",
          mode: d.step === "create_pin" ? "create" : "enter",
          firstName: d.firstName,
          ident,
          resumed: "resume" in ident,
        });
      }
      if (!opts?.silent) focusPanel();
    },
    [],
  );

  useEffect(() => {
    const m = window.location.hash.match(/^#convite=([A-Za-z0-9_-]{22,64})$/);
    if (!m) {
      // Aparelho já ligado a alguém? Vai direto para o código dessa pessoa.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void lookup({ resume: true }, undefined, { silent: true });
      return;
    }
    // Link do convite: https://site/#convite=TOKEN
    // Remove o token da barra de endereço (não fica em prints nem no histórico)
    history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}#confirmar`,
    );
    document
      .getElementById("confirmar")
      ?.scrollIntoView({ behavior: "instant" as ScrollBehavior });
    void lookup({ token: m[1] });
  }, [lookup]);

  const toSearch = () => {
    setStage({ kind: "search" });
    setError(null);
  };

  return (
    <section
      id="confirmar"
      aria-labelledby="rsvp-titulo"
      className="relative isolate overflow-hidden bg-folha px-5 py-24 text-paper sm:px-10 sm:py-32"
    >
      {/* Moldura botânica */}
      <PalmFrond
        fill="#2a5e4a"
        rib="#336f57"
        className="pointer-events-none absolute -left-32 -top-16 w-[36rem] rotate-[24deg]"
      />
      <Monstera
        fill="#2a5e4a"
        vein="#1f4a3a"
        className="pointer-events-none absolute -right-24 bottom-10 w-80 -rotate-[40deg]"
      />
      <Hibiscus
        className="sway-slow pointer-events-none absolute right-[6%] top-16 hidden w-28 sm:block"
        style={{ ["--origin" as string]: "50% 50%" }}
      />
      <Hibiscus
        petal="var(--color-papaia)"
        shade="var(--color-papaia-deep)"
        eye="#8a2a0a"
        className="pointer-events-none absolute bottom-24 left-[4%] hidden w-20 rotate-45 md:block"
      />
      <Plumeria className="pointer-events-none absolute right-[16%] top-36 hidden w-10 sm:block" />

      <div className="relative mx-auto grid max-w-6xl lg:grid-cols-12 lg:gap-x-14">
        {/* Retrato: os dois caminhando de mãos dadas, vindo ao encontro de quem confirma */}
        <div className="relative order-2 mx-auto mt-10 w-[62%] max-w-[16rem] lg:col-span-5 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:w-full lg:max-w-none lg:pt-4">
          <figure className="reveal relative z-10 rotate-[2.4deg] bg-[#fffaf0] p-2 pb-9 shadow-[0_30px_60px_-28px_rgba(0,0,0,.7)] sm:p-3 sm:pb-12 lg:sticky lg:top-28 lg:-rotate-[1.8deg]">
            <div className="relative aspect-[4/5] overflow-hidden lg:aspect-[2/3]">
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                sizes="(min-width: 1024px) 30rem, 66vw"
                className="object-cover"
                style={{ objectPosition: photo.focus }}
              />
            </div>
            <figcaption className="script absolute bottom-1.5 right-4 text-[1.6rem] text-ink-soft sm:bottom-2 sm:text-[2.1rem]">
              vem com a gente
            </figcaption>
          </figure>
        </div>

        <div className="order-1 text-center lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:text-left">
          <p className="kicker reveal text-manga">Confirmação de presença</p>
          <h2
            id="rsvp-titulo"
            className="reveal display-soft mt-3 text-[clamp(2.8rem,10vw,5.4rem)] leading-[0.95]"
          >
            Confirme sua <em className="text-manga">presença</em>
          </h2>
          <p className="reveal mx-auto mt-5 max-w-xl text-[1.05rem] text-paper/80 lg:mx-0">
            Procure seu nome e confirme a sua presença. Cada convidado responde
            por si. Responda até{" "}
            <strong className="font-semibold text-paper">
              {wedding.rsvpDeadline.long}
            </strong>
            .
          </p>
        </div>

        <div className="order-3 -mt-8 lg:col-span-7 lg:col-start-6 lg:row-start-2 lg:mt-0">
          {/* Bilhete de papel */}
          <div
            ref={panelRef}
            tabIndex={-1}
            className="reveal relative mt-0 scroll-mt-24 bg-paper lg:mt-12 text-ink shadow-[0_40px_80px_-40px_rgba(0,0,0,.6)] outline-none"
          >
            <div
              aria-hidden
              className="absolute inset-x-0 -top-[9px] h-[10px] bg-[radial-gradient(circle_at_9px_0,transparent_7px,var(--color-paper)_7.5px)] bg-[length:18px_10px] bg-repeat-x"
            />
            <div className="px-5 pb-9 pt-14 sm:px-12 sm:pb-12 sm:pt-16 lg:pt-12">
              {stage.kind === "search" && (
                <SearchForm busy={busy} error={error} onSubmit={lookup} />
              )}
              {stage.kind === "pick" && (
                <WhoAreYou
                  label={stage.label}
                  people={stage.people}
                  busy={busy}
                  error={error}
                  onPick={(guestId) =>
                    void lookup({ token: stage.token, guestId })
                  }
                />
              )}
              {stage.kind === "pin" && (
                <PinForm
                  key={`${stage.mode}-${stage.firstName}`}
                  mode={stage.mode}
                  firstName={stage.firstName}
                  resumed={stage.resumed}
                  busy={busy}
                  error={error}
                  onSubmit={(pin) => void lookup(stage.ident, pin)}
                  onBack={toSearch}
                />
              )}
              {stage.kind === "form" && (
                <AnswerForm
                  invite={stage.invite}
                  created={stage.created}
                  onLogout={async () => {
                    const out = await post("/api/rsvp/logout", {});
                    if (out.ok) {
                      toSearch();
                      focusPanel();
                    } else {
                      // Sessão expirou: pede o código de novo.
                      void lookup({ resume: true });
                    }
                  }}
                  onDone={(invite, result) => {
                    setStage({ kind: "done", invite, result });
                    focusPanel();
                  }}
                />
              )}
              {stage.kind === "done" && (
                <Success
                  result={stage.result}
                  onEdit={() => {
                    setStage({ kind: "form", invite: stage.invite, created: false });
                    focusPanel();
                  }}
                />
              )}
            </div>
            <div
              aria-hidden
              className="absolute inset-x-0 -bottom-[9px] h-[10px] rotate-180 bg-[radial-gradient(circle_at_9px_0,transparent_7px,var(--color-paper)_7.5px)] bg-[length:18px_10px] bg-repeat-x"
            />
          </div>

          <p className="mx-auto mt-10 max-w-xl text-center text-[0.85rem] leading-relaxed text-paper/75 lg:mx-0 lg:text-left">
            Seus dados são usados apenas para organizar a lista de convidados
            desta celebração.{" "}
            <Link href="/privacidade" className="ink-link text-paper/80">
              Política de privacidade
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */

function SearchForm({
  busy,
  error,
  onSubmit,
}: {
  busy: boolean;
  error: string | null;
  onSubmit: (b: { name: string; website: string }) => void | Promise<void>;
}) {
  const id = useId();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    onSubmit({
      name: String(fd.get("name") ?? ""),
      website: String(fd.get("website") ?? ""),
    });
  };
  return (
    <form
      onSubmit={submit}
      noValidate={false}
      aria-describedby={error ? `${id}-err` : undefined}
    >
      <div className="flex items-start gap-4">
        <Sunburst className="mt-1 size-8 shrink-0" />
        <div>
          <h3 className="font-display text-[1.7rem] leading-tight">
            Encontre seu convite
          </h3>
          <p className="mt-1 text-ink-soft">
            Digite seu nome e sobrenome, como estão no convite. Vamos mostrar
            todas as pessoas convidadas junto com você.
          </p>
        </div>
      </div>

      <div className="mt-8 max-w-md">
        <label className="block">
          <span className="mb-2 block text-[0.92rem] font-semibold">
            Seu nome completo
          </span>
          <input
            name="name"
            required
            minLength={2}
            maxLength={120}
            autoComplete="name"
            autoCapitalize="words"
            enterKeyHint="search"
            className="field"
            placeholder="Ex.: Maria da Silva"
          />
        </label>
      </div>
      {/* Campo-isca para robôs (invisível para pessoas) */}
      <div
        aria-hidden
        className="absolute left-[-9999px] h-px w-px overflow-hidden"
      >
        <label>
          Site
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {error && (
        <p
          id={`${id}-err`}
          role="alert"
          className="mt-6 border-l-[3px] border-hibisco bg-blush/60 px-4 py-3 text-[0.98rem] text-ink"
        >
          {error}
          {wedding.contact && (
            <>
              {" "}
              <a
                className="ink-link font-semibold text-hibisco-deep"
                href={`https://wa.me/${wedding.contact.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {wedding.contact.label}
              </a>
            </>
          )}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="btn mt-8 w-full sm:w-auto"
      >
        {busy ? "Procurando…" : "Buscar meu convite"}
      </button>
    </form>
  );
}

/* -------------------------------------------------------------------------- */

function PinForm({
  mode,
  firstName: name,
  resumed,
  busy,
  error,
  onSubmit,
  onBack,
}: {
  mode: "create" | "enter";
  firstName: string;
  resumed: boolean;
  busy: boolean;
  error: string | null;
  onSubmit: (pin: string) => void;
  onBack: () => void;
}) {
  const [pin, setPin] = useState("");
  const [again, setAgain] = useState("");
  const [local, setLocal] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  const clean = (v: string) => v.replace(/\D/g, "").slice(0, 8);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setLocal(null);
    if (pin.length < 4) return setLocal("Use de 4 a 8 números.");
    if (mode === "create" && pin !== again)
      return setLocal("Os dois códigos não são iguais. Digite de novo.");
    onSubmit(pin);
  };
  const shown = local ?? error;
  const field = "field text-center font-mono text-[1.4rem] tracking-[0.5em]";
  return (
    <form onSubmit={submit}>
      <div className="flex items-start gap-4">
        <Sunburst className="mt-1 size-8 shrink-0" />
        <div>
          <h3 className="font-display text-[1.7rem] leading-tight">
            {mode === "create"
              ? `${name}, crie seu código pessoal`
              : `Olá, ${name}! Digite seu código`}
          </h3>
          <p className="mt-1 text-ink-soft">
            {mode === "create"
              ? "Com ele, só você consegue ver o seu convite e mudar a sua resposta. Use de 4 a 8 números e guarde bem."
              : "É o código que você criou na primeira vez que confirmou."}
          </p>
        </div>
      </div>

      <div className="mt-8 grid max-w-md gap-5">
        <label className="block">
          <span className="mb-2 block text-[0.92rem] font-semibold">
            {mode === "create" ? "Novo código" : "Seu código"}
          </span>
          <input
            className={field}
            type="password"
            inputMode="numeric"
            autoComplete={mode === "create" ? "new-password" : "current-password"}
            pattern="[0-9]*"
            value={pin}
            onChange={(e) => setPin(clean(e.target.value))}
            autoFocus
            required
          />
        </label>
        {mode === "create" && (
          <label className="block">
            <span className="mb-2 block text-[0.92rem] font-semibold">
              Repita o código
            </span>
            <input
              className={field}
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              pattern="[0-9]*"
              value={again}
              onChange={(e) => setAgain(clean(e.target.value))}
              required
            />
          </label>
        )}
      </div>

      {shown && (
        <p
          role="alert"
          className="mt-6 border-l-[3px] border-hibisco bg-blush/60 px-4 py-3 text-[0.98rem] text-ink"
        >
          {shown}
        </p>
      )}

      <div className="mt-8 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
        {resumed ? (
          <button
            type="button"
            onClick={() => setHelp((h) => !h)}
            className="ink-link self-center py-2 text-ink-soft sm:self-auto"
          >
            Não é você?
          </button>
        ) : (
          <button
            type="button"
            onClick={onBack}
            className="ink-link self-center py-2 text-ink-soft sm:self-auto"
          >
            Voltar
          </button>
        )}
        <button type="submit" disabled={busy} className="btn w-full sm:w-auto">
          {busy ? "Conferindo…" : mode === "create" ? "Criar código e abrir convite" : "Abrir meu convite"}
        </button>
      </div>
      {resumed && help && (
        <p className="mt-5 text-[0.95rem] text-ink-soft">
          Este aparelho está ligado a {name}. Para responder por outra pessoa,
          {" "}{name} precisa entrar com o código e tocar em &ldquo;Sair&rdquo;.
          Ou use outro celular. Esqueceu o código? Fale com os noivos.
        </p>
      )}
    </form>
  );
}

function WhoAreYou({
  label,
  people,
  busy,
  error,
  onPick,
}: {
  label: string;
  people: Person[];
  busy: boolean;
  error: string | null;
  onPick: (guestId: string) => void;
}) {
  return (
    <div>
      <p className="kicker text-papaia-deep">{label}</p>
      <h3 className="display-soft mt-2 text-[2.1rem] leading-tight">
        Quem está respondendo?
      </h3>
      <p className="mt-2 text-ink-soft">
        Cada pessoa confirma a própria presença. Toque no seu nome (depois
        você vai criar um código só seu):
      </p>
      <ul className="mt-6 grid gap-2">
        {people.map((g) => (
          <li key={g.id}>
            <button
              type="button"
              disabled={busy}
              onClick={() => onPick(g.id)}
              className="flex min-h-14 w-full items-center justify-between border-[1.5px] border-ink/20 bg-[#fffaf0] px-4 text-left font-display text-[1.2rem] transition-colors hover:border-hibisco"
              style={{ borderRadius: "3px 5px 3px 6px" }}
            >
              {g.name}
              <span aria-hidden className="text-hibisco">→</span>
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p
          role="alert"
          className="mt-6 border-l-[3px] border-hibisco bg-blush/60 px-4 py-3 text-[0.98rem]"
        >
          {error}
        </p>
      )}
    </div>
  );
}

const STATUS_TEXT: Record<PublicInvite["guests"][number]["status"], string> = {
  attending: "Confirmou",
  declined: "Não poderá ir",
  pending: "Ainda não respondeu",
};

function AnswerForm({
  invite,
  created,
  onLogout,
  onDone,
}: {
  invite: PublicInvite;
  created: boolean;
  onLogout: () => void;
  onDone: (invite: PublicInvite, result: RsvpResult) => void;
}) {
  const you = invite.guests.find((g) => g.id === invite.youId)!;
  const editable = invite.guests.filter((g) => g.editable);
  const others = invite.guests.filter(
    (g) => !g.editable && g.id !== you.id && !g.isCompanion,
  );
  const [answers, setAnswers] = useState<Record<string, Answer>>(() =>
    Object.fromEntries(
      editable.map((g) => [
        g.id,
        {
          attending: g.status === "pending" ? null : g.status === "attending",
          name: g.isCompanion ? (g.name ?? "") : "",
        },
      ]),
    ),
  );
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const answered = you.status !== "pending";
  const companionLabel = (i: number) =>
    editable.filter((g) => g.isCompanion).length > 1
      ? `Acompanhante ${i + 1}`
      : "Acompanhante";

  const set = (id: string, patch: Partial<Answer>) =>
    setAnswers((a) => ({ ...a, [id]: { ...a[id], ...patch } }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (answers[you.id].attending === null) {
      setError("Conte pra gente se você vai.");
      return;
    }
    const noName = editable.find(
      (g) =>
        g.isCompanion && answers[g.id].attending && !answers[g.id].name.trim(),
    );
    if (noName) {
      setError("Informe o nome do(a) acompanhante que irá.");
      return;
    }
    setBusy(true);
    const res = await post<{ result: RsvpResult; invite: PublicInvite }>(
      "/api/rsvp/submit",
      {
        answers: editable
          .filter((g) => answers[g.id].attending !== null)
          .map((g) => ({
            guestId: g.id,
            attending: answers[g.id].attending,
            ...(g.isCompanion ? { name: answers[g.id].name.trim() } : {}),
          })),
        message: message.trim() || undefined,
      },
    );
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      if (res.code === "session") setExpired(true);
      return;
    }
    onDone(res.data.invite, res.data.result);
  };

  let companionIndex = 0;

  return (
    <form onSubmit={submit}>
      <p className="kicker text-papaia-deep">{invite.label}</p>
      <h3 className="display-soft mt-2 text-[2.1rem] leading-tight">
        Olá, {firstName(you.name)}!
      </h3>
      <p className="mt-2 text-ink-soft">
        {invite.guests.length === 1
          ? "Seu convite é individual. Conte pra gente se você vai:"
          : "Cada pessoa do convite confirma a própria presença. Conte pra gente se você vai:"}
      </p>

      {created && (
        <p className="mt-4 flex items-center gap-2 bg-folha/10 px-3 py-2 text-[0.92rem] text-ink-soft">
          <Sunburst className="size-3.5 shrink-0" />
          Código criado! Guarde bem: você vai precisar dele para mudar a sua resposta.
        </p>
      )}

      {answered && (
        <p className="mt-4 flex items-center gap-2 bg-manga-soft/70 px-3 py-2 text-[0.92rem] text-ink-soft">
          <Sunburst className="size-3.5 shrink-0" />
          Sua resposta já está registrada.{" "}
          {invite.locked
            ? "O prazo para alterações terminou."
            : `Você pode alterar até ${wedding.rsvpDeadline.label}.`}
        </p>
      )}

      <fieldset disabled={invite.locked || busy} className="mt-7">
        <legend className="sr-only">Sua presença</legend>
        <ul className="divide-y divide-dashed divide-ink/20 border-y border-dashed border-ink/20">
          {editable.map((g) => {
            const a = answers[g.id];
            const isYou = g.id === you.id;
            const label = g.isCompanion ? companionLabel(companionIndex++) : g.name!;
            return (
              <li key={g.id} className="py-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-display text-[1.3rem] leading-tight">
                      {label}
                      {isYou && invite.guests.length > 1 && (
                        <span className="ml-2 align-middle font-sans text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-hibisco-deep">
                          você
                        </span>
                      )}
                    </p>
                    {g.isCompanion && (
                      <p className="text-[0.88rem] text-ink-mute">
                        Vaga de acompanhante liberada pelos noivos
                      </p>
                    )}
                  </div>
                  <div
                    role="radiogroup"
                    aria-label={`Presença de ${label}`}
                    className="grid grid-cols-2 gap-2 sm:w-64"
                  >
                    {[
                      {
                        v: true,
                        t: "Vou",
                        on: "bg-folha text-paper border-folha",
                      },
                      {
                        v: false,
                        t: "Não poderei",
                        on: "bg-ink text-paper border-ink",
                      },
                    ].map((o) => {
                      const checked = a.attending === o.v;
                      return (
                        <label
                          key={o.t}
                          className={`flex min-h-12 cursor-pointer items-center justify-center gap-2 border-[1.5px] px-3 text-center text-[0.95rem] font-semibold transition-colors duration-200 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-hibisco ${
                            checked
                              ? o.on
                              : "border-ink/25 text-ink-soft hover:border-ink/60"
                          }`}
                          style={{ borderRadius: "3px 5px 3px 6px" }}
                        >
                          <input
                            type="radio"
                            name={`g-${g.id}`}
                            className="sr-only"
                            checked={checked}
                            onChange={() => set(g.id, { attending: o.v })}
                          />
                          {checked && o.v && (
                            <svg
                              width="14"
                              height="12"
                              viewBox="0 0 14 12"
                              aria-hidden
                            >
                              <path
                                d="M1.5 6.5 L5 10 L12.5 1.5"
                                stroke="currentColor"
                                strokeWidth="2"
                                fill="none"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          )}
                          {o.t}
                        </label>
                      );
                    })}
                  </div>
                </div>
                {g.isCompanion && a.attending && (
                  <label className="mt-4 block">
                    <span className="mb-2 block text-[0.92rem] font-semibold">
                      Nome do(a) acompanhante
                    </span>
                    <input
                      className="field"
                      value={a.name}
                      maxLength={80}
                      autoCapitalize="words"
                      onChange={(e) => set(g.id, { name: e.target.value })}
                      placeholder="Nome completo"
                      required
                    />
                  </label>
                )}
              </li>
            );
          })}
        </ul>

        {others.length > 0 && (
          <div className="mt-7">
            <p className="text-[0.92rem] font-semibold">
              Também neste convite
            </p>
            <p className="text-[0.88rem] text-ink-mute">
              Cada um confirma pelo próprio nome.
            </p>
            <ul className="mt-3 grid gap-1.5">
              {others.map((g) => (
                <li
                  key={g.id}
                  className="flex items-center justify-between gap-3 bg-ink/[0.04] px-3 py-2 text-[0.95rem]"
                >
                  <span>{g.name}</span>
                  <span
                    className={`text-[0.82rem] font-semibold ${
                      g.status === "attending"
                        ? "text-folha"
                        : g.status === "declined"
                          ? "text-ink-soft"
                          : "text-ink-mute"
                    }`}
                  >
                    {STATUS_TEXT[g.status]}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <label className="mt-7 block">
          <span className="mb-2 block text-[0.92rem] font-semibold">
            Recado para os noivos{" "}
            <span className="font-normal text-ink-mute">(opcional)</span>
          </span>
          <textarea
            className="field min-h-28 resize-y"
            maxLength={500}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Restrição alimentar, um carinho, uma lembrança…"
          />
        </label>
      </fieldset>

      {error && (
        <p
          role="alert"
          className="mt-6 border-l-[3px] border-hibisco bg-blush/60 px-4 py-3 text-[0.98rem]"
        >
          {error}
        </p>
      )}

      <div className="mt-8 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={onLogout}
          className="ink-link self-center py-2 text-ink-soft sm:self-auto"
        >
          {expired ? "Entrar de novo" : "Sair"}
        </button>
        {!invite.locked && (
          <button
            type="submit"
            disabled={busy}
            className="btn w-full sm:w-auto"
          >
            {busy
              ? "Enviando…"
              : answered
                ? "Atualizar minha resposta"
                : "Enviar confirmação"}
          </button>
        )}
      </div>
      {invite.locked && (
        <p className="mt-6 text-ink-soft">
          O prazo para confirmar terminou em {wedding.rsvpDeadline.label}. Para
          qualquer mudança, fale diretamente com os noivos.
        </p>
      )}
    </form>
  );
}

/* -------------------------------------------------------------------------- */

function Success({
  result,
  onEdit,
}: {
  result: RsvpResult;
  onEdit: () => void;
}) {
  const going = result.attending.length > 0;
  const firstNames = result.attending.map(firstName);
  return (
    <div className="relative text-center" role="status" aria-live="polite">
      <div className="relative mx-auto h-28 w-28">
        <Hibiscus className="absolute inset-0 animate-[bloom_1.1s_var(--ease-soft)_both]" />
        <Plumeria className="absolute -right-6 bottom-0 w-12 animate-[bloom_1.1s_.25s_var(--ease-soft)_both]" />
      </div>
      <p className="kicker mt-6 text-papaia-deep">
        {result.firstTime ? "Resposta enviada" : "Resposta atualizada"}
      </p>
      <h3 className="display-soft mt-3 text-[clamp(2rem,7vw,2.8rem)] leading-tight">
        {going ? (
          <>
            Que alegria,{" "}
            <em className="text-hibisco-deep">{joinNames(firstNames)}</em>!
          </>
        ) : (
          <>Vamos sentir sua falta.</>
        )}
      </h3>
      <p className="mx-auto mt-4 max-w-md text-[1.05rem] text-ink-soft">
        {going
          ? `Presença confirmada para ${joinNames(result.attending)}. Esperamos vocês no dia ${wedding.date.long}, às ${wedding.date.time}.`
          : "Obrigado por avisar com carinho. Sua resposta foi registrada."}
        {going &&
          result.declined.length > 0 &&
          ` ${joinNames(result.declined)} não poderá ir — tudo bem.`}
      </p>
      <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
        {going && <CalendarButton className="btn" />}
        <button
          type="button"
          onClick={onEdit}
          className="ink-link py-2 text-ink-soft"
        >
          Alterar resposta
        </button>
      </div>
    </div>
  );
}
