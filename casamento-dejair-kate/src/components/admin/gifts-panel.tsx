"use client";

import { useCallback, useEffect, useState } from "react";
import { formatBRL } from "@/lib/text";
import type { AdminGiftNotice } from "@/lib/types";
import { api } from "./api";

type GiftsResponse = { items: AdminGiftNotice[]; total: number };

function when(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Presentes avisados pelos convidados ("Já fiz o Pix"). */
export function GiftsPanel() {
  const [data, setData] = useState<GiftsResponse | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<GiftsResponse>("/api/admin/gifts"));
    } catch {
      /* o painel principal já mostra erros de sessão */
    }
  }, []);

  const remove = async (g: AdminGiftNotice) => {
    if (!window.confirm(`Excluir o presente de ${g.giverName} (${g.giftName})? Esta ação não pode ser desfeita.`)) return;
    try {
      await api(`/api/admin/gifts/${g.id}`, { method: "DELETE" });
      void load();
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "Erro ao excluir.");
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const id = window.setInterval(() => document.visibilityState === "visible" && load(), 30_000);
    return () => window.clearInterval(id);
  }, [load]);

  return (
    <section aria-labelledby="presentes-painel" className="mt-14">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-ink/10 pb-3">
        <div>
          <h2 id="presentes-painel" className="display-soft text-2xl">Presentes</h2>
          <p className="mt-1 text-[0.88rem] text-ink-soft">
            No Pix, é o aviso de quem disse que pagou: confira no extrato. No cartão, só aparece depois de aprovado pelo Mercado Pago.
          </p>
        </div>
        {data && data.items.length > 0 && (
          <p className="text-right">
            <span className="font-display tabular text-3xl text-folha">{formatBRL(data.total)}</span>
            <span className="block text-[0.85rem] text-ink-soft">{data.items.length} presente(s) avisado(s)</span>
          </p>
        )}
      </div>
      {!data ? (
        <p className="py-8 text-center text-ink-soft">Carregando presentes…</p>
      ) : data.items.length === 0 ? (
        <p className="py-8 text-center text-ink-soft">Nenhum presente avisado ainda.</p>
      ) : (
        <ul className="divide-y divide-ink/10 border-b border-ink/10">
          {data.items.map((g) => (
            <li key={g.id} className="grid gap-1 py-4 sm:grid-cols-[1fr_auto] sm:items-baseline sm:gap-6">
              <div>
                <p className="font-display text-[1.15rem] leading-snug">
                  {g.giverName} <span className="text-ink-soft">·</span> {g.giftName}
                </p>
                <p className="text-[0.88rem] text-ink-soft">
                  <a className="ink-link" href={`mailto:${g.giverEmail}`}>{g.giverEmail}</a> · {when(g.createdAt)}
                  {g.method === "card" ? " · cartão" : " · Pix"}
                </p>
                {g.message && <p className="mt-1 text-[0.95rem] italic text-ink-soft">“{g.message}”</p>}
              </div>
              <div className="flex items-baseline gap-4 sm:justify-end">
                <p className="font-display tabular text-xl text-ink">{formatBRL(g.amount)}</p>
                <button type="button" onClick={() => remove(g)} className="ink-link text-[0.85rem] text-ink-mute hover:text-hibisco-deep">
                  Excluir
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
