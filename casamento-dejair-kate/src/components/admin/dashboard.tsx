"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { wedding } from "@/config/wedding";
import { normalizeName } from "@/lib/text";
import type { AdminInvite, GuestStatus } from "@/lib/types";
import { Hibiscus } from "@/components/botanicals/botanicals";
import { api, copyText, inviteLink, statusStyle, statusText, whatsappLink, type InvitesResponse } from "./api";
import { InviteEditor } from "./invite-editor";
import { ImportDialog } from "./import-dialog";

type Filter = "all" | GuestStatus | "unanswered";

const REFRESH_MS = 15_000;

function inviteMessage(i: AdminInvite, siteUrl: string) {
  return [
    `Olá, ${i.label}!`,
    ``,
    `Com muita alegria, convidamos você para celebrar a renovação dos votos de ${wedding.couple.first} & ${wedding.couple.second} — ${wedding.anniversaryYears} anos de casamento.`,
    `${wedding.date.weekday}, ${wedding.date.long}, às ${wedding.date.time}, na ${wedding.venue.name} (${wedding.venue.city} – ${wedding.venue.state}).`,
    ``,
    `Confirme sua presença até ${wedding.rsvpDeadline.label} pelo seu link pessoal:`,
    inviteLink(siteUrl, i.linkToken),
    ``,
    `Ou entre no site e digite seu nome em "Confirmar presença".`,
  ].join("\n");
}

function when(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function Dashboard() {
  const [data, setData] = useState<InvitesResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [category, setCategory] = useState("");
  const [editing, setEditing] = useState<AdminInvite | "new" | null>(null);
  const [importing, setImporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const notify = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  };

  const load = useCallback(async () => {
    try {
      const d = await api<InvitesResponse>("/api/admin/invites");
      setData(d);
      setError(null);
      setUpdatedAt(new Date());
    } catch (e) {
      if (e instanceof Error && e.message) setError(e.message);
    }
  }, []);

  // Atualização automática (confirmações aparecem sozinhas)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const id = window.setInterval(() => document.visibilityState === "visible" && load(), REFRESH_MS);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  const categories = useMemo(
    () => [...new Set((data?.invites ?? []).map((i) => i.category).filter(Boolean) as string[])].sort(),
    [data],
  );

  const visible = useMemo(() => {
    if (!data) return [];
    const q = normalizeName(query);
    return data.invites.filter((i) => {
      if (category && i.category !== category) return false;
      if (filter === "unanswered" && i.lastResponseAt) return false;
      if (filter !== "all" && filter !== "unanswered" && !i.guests.some((g) => g.status === filter)) return false;
      if (!q) return true;
      const hay = normalizeName([i.label, i.category ?? "", ...i.guests.map((g) => g.name ?? "")].join(" "));
      return hay.includes(q);
    });
  }, [data, query, filter, category]);

  const logout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.replace("/admin/login");
  };

  const remove = async (i: AdminInvite) => {
    if (!window.confirm(`Excluir o convite “${i.label}” e suas ${i.guests.length} pessoa(s)? Esta ação não pode ser desfeita.`)) return;
    try {
      await api(`/api/admin/invites/${i.id}`, { method: "DELETE" });
      notify("Convite excluído.");
      void load();
    } catch (e) {
      notify(e instanceof Error ? e.message : "Erro ao excluir.");
    }
  };

  const s = data?.stats;
  const pct = s && s.people ? Math.round(((s.attending + s.declined) / s.people) * 100) : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-8">
      {/* Cabeçalho */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-ink/10 pb-5">
        <div className="flex items-center gap-3">
          <Hibiscus className="w-10" />
          <div>
            <p className="kicker text-hibisco-deep">Área do casal</p>
            <h1 className="display-soft text-2xl leading-tight sm:text-3xl">
              {wedding.couple.first} &amp; {wedding.couple.second}
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-4 text-[0.9rem] text-ink-soft">
          <span className="hidden sm:inline">{data?.admin}</span>
          <Link href="/" className="ink-link">Ver site</Link>
          <button type="button" onClick={logout} className="ink-link">Sair</button>
        </div>
      </header>

      {error && (
        <p role="alert" className="mt-6 border-l-[3px] border-hibisco bg-blush/60 px-4 py-3">
          {error}
        </p>
      )}

      {/* Números */}
      <section aria-label="Resumo" className="mt-8">
        <div className="grid grid-cols-2 gap-px overflow-hidden bg-ink/10 sm:grid-cols-4">
          {[
            { label: "Pessoas convidadas", value: s?.people, tone: "text-ink" },
            { label: "Confirmadas", value: s?.attending, tone: "text-folha" },
            { label: "Não irão", value: s?.declined, tone: "text-ink-soft" },
            { label: "Aguardando resposta", value: s?.pending, tone: "text-papaia-deep" },
          ].map((c) => (
            <div key={c.label} className="bg-paper p-5">
              <p className={`font-display tabular text-4xl sm:text-5xl ${c.tone}`}>{c.value ?? "–"}</p>
              <p className="mt-1 text-[0.88rem] text-ink-soft">{c.label}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-[0.88rem] text-ink-soft">
          <div className="flex min-w-56 flex-1 items-center gap-3">
            <div className="h-2 flex-1 overflow-hidden bg-ink/10" aria-hidden>
              <div className="h-full bg-hibisco transition-[width] duration-700" style={{ width: `${pct}%` }} />
            </div>
            <span className="tabular">{pct}% responderam</span>
          </div>
          <span>
            {s?.invitesAnswered ?? 0} de {s?.invites ?? 0} convites respondidos
          </span>
          <span className="flex items-center gap-2">
            <span className="size-2 animate-pulse rounded-full bg-folha-2" aria-hidden />
            Atualiza sozinho{updatedAt && ` · ${updatedAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`}
          </span>
        </div>
      </section>

      {/* Barra de ferramentas */}
      <section aria-label="Ações" className="mt-10 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Buscar</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nome ou convite"
              className="field pl-10"
            />
            <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-mute" width="16" height="16" viewBox="0 0 20 20" aria-hidden>
              <circle cx="8.5" cy="8.5" r="6" stroke="currentColor" strokeWidth="1.8" fill="none" />
              <path d="M13 13 L18 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </label>
          <select value={filter} onChange={(e) => setFilter(e.target.value as Filter)} className="field sm:w-52" aria-label="Filtrar por situação">
            <option value="all">Todas as situações</option>
            <option value="attending">Com confirmados</option>
            <option value="declined">Com quem não irá</option>
            <option value="pending">Com pendentes</option>
            <option value="unanswered">Convites sem resposta</option>
          </select>
          {categories.length > 0 && (
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="field sm:w-48" aria-label="Filtrar por grupo">
              <option value="">Todos os grupos</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setEditing("new")} className="btn min-h-12 px-5">
            + Novo convite
          </button>
          <button type="button" onClick={() => setImporting(true)} className="btn btn-ghost min-h-12 px-4 text-ink">
            Importar CSV
          </button>
          <a href="/api/admin/export" className="btn btn-ghost min-h-12 px-4 text-ink">
            Exportar CSV
          </a>
        </div>
      </section>

      {/* Lista de convites */}
      <section aria-label="Convites" className="mt-6">
        {!data ? (
          <p className="py-16 text-center text-ink-soft">Carregando convidados…</p>
        ) : data.invites.length === 0 ? (
          <div className="border border-dashed border-ink/25 px-6 py-16 text-center">
            <p className="font-display text-2xl">Nenhum convite cadastrado ainda</p>
            <p className="mx-auto mt-2 max-w-md text-ink-soft">
              Comece criando um convite (uma família ou pessoa) ou importe sua planilha de convidados em CSV.
            </p>
          </div>
        ) : visible.length === 0 ? (
          <p className="py-12 text-center text-ink-soft">Nenhum convite encontrado com esses filtros.</p>
        ) : (
          <ul className="divide-y divide-ink/10 border-y border-ink/10">
            {visible.map((i) => (
              <li key={i.id} className="py-5">
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h2 className="font-display text-[1.35rem] leading-tight">{i.label}</h2>
                      {i.category && <span className="kicker text-[0.65rem] text-papaia-deep">{i.category}</span>}
                    </div>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {i.guests.map((g) => (
                        <li key={g.id} className={`inline-flex items-center gap-2 px-2.5 py-1 text-[0.85rem] ${statusStyle[g.status]}`} title={g.respondedAt ? `Respondido em ${when(g.respondedAt)}` : undefined}>
                          <span>{g.name ?? "Acompanhante (a definir)"}</span>
                          {g.isCompanion && g.name && <span className="opacity-70">· acomp.</span>}
                          <span className="sr-only">: {statusText[g.status]}</span>
                          {g.hasPin && (
                            <button
                              type="button"
                              title="Esta pessoa já criou o código pessoal. Clique para zerar (ela cria outro na próxima vez)."
                              aria-label={`Zerar o código de ${g.name}`}
                              className="opacity-70 hover:opacity-100"
                              onClick={async () => {
                                if (!window.confirm(`Zerar o código pessoal de ${g.name}? Na próxima vez, a pessoa cria um novo.`)) return;
                                try {
                                  await api(`/api/admin/guests/${g.id}/reset-pin`, { method: "POST" });
                                  await load();
                                } catch (err) {
                                  window.alert(err instanceof Error ? err.message : "Não foi possível zerar o código.");
                                }
                              }}
                            >
                              🔒
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-[0.85rem] text-ink-mute">
                      {i.lastResponseAt ? `Última resposta: ${when(i.lastResponseAt)}` : "Ainda não respondeu"}
                    </p>
                    {i.guestMessage && (
                      <blockquote className="mt-3 border-l-2 border-hibisco/60 pl-3 text-[0.95rem] italic text-ink-soft">“{i.guestMessage}”</blockquote>
                    )}
                    {i.notes && <p className="mt-2 text-[0.88rem] text-ink-soft">Obs.: {i.notes}</p>}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-2 text-[0.9rem] md:max-w-[17rem] md:justify-end">
                    <button
                      type="button"
                      className="ink-link font-semibold text-hibisco-deep"
                      onClick={async () => {
                        await copyText(inviteLink(data.siteUrl, i.linkToken));
                        notify("Link do convite copiado.");
                      }}
                    >
                      Copiar link
                    </button>
                    <a className="ink-link font-semibold text-folha" href={whatsappLink(i.phone, inviteMessage(i, data.siteUrl))} target="_blank" rel="noopener noreferrer">
                      Enviar no WhatsApp
                    </a>
                    <button type="button" className="ink-link" onClick={() => setEditing(i)}>
                      Editar
                    </button>
                    <button type="button" className="ink-link text-ink-mute" onClick={() => remove(i)}>
                      Excluir
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        {data && data.invites.length > 0 && (
          <p className="mt-4 text-[0.85rem] text-ink-mute">
            Mostrando {visible.length} de {data.invites.length} convites.
          </p>
        )}
      </section>

      {editing && data && (
        <InviteEditor
          invite={editing === "new" ? null : editing}
          siteUrl={data.siteUrl}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={(msg) => {
            setEditing(null);
            notify(msg);
            void load();
          }}
        />
      )}
      {importing && (
        <ImportDialog
          onClose={() => setImporting(false)}
          onImported={() => {
            void load();
          }}
        />
      )}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
        {toast && <p className="bg-ink px-4 py-3 text-[0.95rem] text-paper shadow-lg">{toast}</p>}
      </div>
    </div>
  );
}
