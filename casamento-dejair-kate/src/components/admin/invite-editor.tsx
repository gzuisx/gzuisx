"use client";

import { useState, type FormEvent } from "react";
import { formatCode } from "@/lib/text";
import type { AdminInvite, GuestStatus } from "@/lib/types";
import { api, copyText, inviteLink, toPayload, type GuestDraft, type InviteDraft } from "./api";
import { Modal } from "./modal";

export function InviteEditor({
  invite,
  siteUrl,
  categories,
  onClose,
  onSaved,
}: {
  invite: AdminInvite | null;
  siteUrl: string;
  categories: string[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [draft, setDraft] = useState<InviteDraft>(() =>
    invite
      ? {
          label: invite.label,
          category: invite.category ?? "",
          phone: invite.phone ?? "",
          notes: invite.notes ?? "",
          guests: invite.guests.map((g) => ({ id: g.id, name: g.name ?? "", isCompanion: g.isCompanion, status: g.status })),
        }
      : { label: "", category: "", phone: "", notes: "", guests: [{ name: "", isCompanion: false, status: "pending" }] },
  );
  const [codes, setCodes] = useState(invite ? { code: invite.code, linkToken: invite.linkToken } : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const setGuest = (idx: number, patch: Partial<GuestDraft>) =>
    setDraft((d) => ({ ...d, guests: d.guests.map((g, i) => (i === idx ? { ...g, ...patch } : g)) }));
  const addGuest = (isCompanion: boolean) =>
    setDraft((d) => ({ ...d, guests: [...d.guests, { name: "", isCompanion, status: "pending" }] }));
  const removeGuest = (idx: number) => setDraft((d) => ({ ...d, guests: d.guests.filter((_, i) => i !== idx) }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!draft.label.trim()) return setError("Dê um nome ao convite (ex.: Família Silva).");
    if (draft.guests.length === 0) return setError("Inclua pelo menos uma pessoa.");
    if (draft.guests.some((g) => !g.isCompanion && !g.name.trim())) return setError("Todo convidado precisa de nome.");
    setBusy(true);
    try {
      const out = await api<{ id: string; warnings: string[] }>(invite ? `/api/admin/invites/${invite.id}` : "/api/admin/invites", {
        method: invite ? "PATCH" : "POST",
        body: JSON.stringify(toPayload(draft)),
      });
      const warn = out.warnings.length ? ` Atenção: ${out.warnings.join(" ")}` : "";
      onSaved((invite ? "Convite atualizado." : "Convite criado.") + warn);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
      setBusy(false);
    }
  };

  const regenerate = async () => {
    if (!invite) return;
    if (!window.confirm("Gerar um novo código e link? O link e o código antigos deixarão de funcionar.")) return;
    try {
      const out = await api<{ code: string; linkToken: string }>(`/api/admin/invites/${invite.id}/regenerate`, { method: "POST" });
      setCodes(out);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao gerar código.");
    }
  };

  const named = draft.guests.filter((g) => !g.isCompanion).length;
  const companions = draft.guests.length - named;

  return (
    <Modal title={invite ? "Editar convite" : "Novo convite"} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-[0.9rem] font-semibold">Nome do convite</span>
            <input className="field" value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} placeholder="Ex.: Família Silva" maxLength={120} required />
            <span className="mt-1 block text-[0.82rem] text-ink-mute">É como o convite aparece para os convidados (“Olá, Família Silva!”).</span>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[0.9rem] font-semibold">Grupo (opcional)</span>
            <input className="field" list="categorias" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} placeholder="Ex.: Família da Kate" maxLength={80} />
            <datalist id="categorias">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[0.9rem] font-semibold">WhatsApp (opcional)</span>
            <input className="field" inputMode="tel" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} placeholder="(11) 99999-9999" maxLength={30} />
          </label>
        </div>

        <fieldset>
          <legend className="text-[0.9rem] font-semibold">
            Pessoas deste convite{" "}
            <span className="font-normal text-ink-mute">
              ({named} convidado{named === 1 ? "" : "s"}
              {companions ? `, ${companions} acompanhante${companions === 1 ? "" : "s"}` : ""})
            </span>
          </legend>
          <p className="mt-1 text-[0.85rem] text-ink-mute">
            Só estas pessoas poderão ser confirmadas. Em uma vaga de acompanhante, o convidado informa o nome ao confirmar.
          </p>
          <ul className="mt-3 space-y-3">
            {draft.guests.map((g, idx) => (
              <li key={g.id ?? `new-${idx}`} className="grid gap-2 border border-ink/10 bg-[#fffaf0] p-3 sm:grid-cols-[1fr_9.5rem_auto] sm:items-center">
                <input
                  className="field min-h-11 py-2"
                  value={g.name}
                  onChange={(e) => setGuest(idx, { name: e.target.value })}
                  placeholder={g.isCompanion ? "Acompanhante (nome opcional)" : "Nome completo"}
                  aria-label={`Nome da pessoa ${idx + 1}`}
                  maxLength={120}
                />
                <select
                  className="field min-h-11 py-2"
                  value={g.status}
                  onChange={(e) => setGuest(idx, { status: e.target.value as GuestStatus })}
                  aria-label={`Situação da pessoa ${idx + 1}`}
                >
                  <option value="pending">Pendente</option>
                  <option value="attending">Confirmado</option>
                  <option value="declined">Não irá</option>
                </select>
                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <label className="flex items-center gap-2 text-[0.85rem] text-ink-soft">
                    <input type="checkbox" checked={g.isCompanion} onChange={(e) => setGuest(idx, { isCompanion: e.target.checked })} className="size-4 accent-[var(--color-hibisco-deep)]" />
                    Acompanhante
                  </label>
                  <button type="button" onClick={() => removeGuest(idx)} className="ink-link text-[0.85rem] text-ink-mute" aria-label={`Remover pessoa ${idx + 1}`}>
                    Remover
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-4 text-[0.92rem]">
            <button type="button" onClick={() => addGuest(false)} className="ink-link font-semibold text-hibisco-deep">
              + Adicionar convidado
            </button>
            <button type="button" onClick={() => addGuest(true)} className="ink-link font-semibold text-folha">
              + Liberar vaga de acompanhante
            </button>
          </div>
        </fieldset>

        <label className="block">
          <span className="mb-1.5 block text-[0.9rem] font-semibold">Observações internas (opcional)</span>
          <textarea className="field min-h-20" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} maxLength={1000} placeholder="Só os noivos veem este campo." />
        </label>

        {codes && (
          <div className="border-t border-dashed border-ink/25 pt-5">
            <p className="text-[0.9rem] font-semibold">Acesso do convidado</p>
            <p className="mt-1 text-[0.9rem] text-ink-soft">
              Código: <span className="font-mono tracking-wider text-ink">{formatCode(codes.code)}</span>
            </p>
            <p className="mt-1 break-all text-[0.85rem] text-ink-mute">{inviteLink(siteUrl, codes.linkToken)}</p>
            <div className="mt-2 flex flex-wrap gap-4 text-[0.9rem]">
              <button
                type="button"
                className="ink-link font-semibold text-hibisco-deep"
                onClick={async () => {
                  await copyText(inviteLink(siteUrl, codes.linkToken));
                  setCopied(true);
                }}
              >
                {copied ? "Link copiado!" : "Copiar link"}
              </button>
              <button type="button" className="ink-link text-ink-soft" onClick={regenerate}>
                Gerar novo código e link
              </button>
            </div>
          </div>
        )}
        {!invite && <p className="text-[0.85rem] text-ink-mute">O código e o link individual são gerados automaticamente ao salvar.</p>}

        {error && (
          <p role="alert" className="border-l-[3px] border-hibisco bg-blush/60 px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse gap-3 border-t border-ink/10 pt-5 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="btn btn-ghost text-ink">
            Cancelar
          </button>
          <button type="submit" disabled={busy} className="btn">
            {busy ? "Salvando…" : "Salvar convite"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
