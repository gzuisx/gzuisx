import "server-only";
import Papa from "papaparse";
import { z } from "zod";
import { formatCode, normalizeName } from "../text";
import type { AdminInvite, AdminStats, GuestStatus } from "../types";
import { generateInviteCode, generateLinkToken } from "./crypto";
import { query, transaction, type Queryable } from "./db";

type InviteRow = {
  id: string;
  label: string;
  category: string | null;
  code: string;
  link_token: string;
  phone: string | null;
  notes: string | null;
  guest_message: string | null;
  first_response_at: Date | null;
  last_response_at: Date | null;
  created_at: Date;
};
type GuestRow = {
  id: string;
  invite_id: string;
  name: string | null;
  is_companion: boolean;
  status: GuestStatus;
  responded_at: Date | null;
  has_pin?: boolean;
};

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export async function listInvites(client?: Queryable): Promise<AdminInvite[]> {
  const invites = await query<InviteRow>(`select * from invites order by label`, [], client);
  const guests = await query<GuestRow>(
    `select id, invite_id, name, is_companion, status, responded_at, pin_hash is not null as has_pin from guests order by position, created_at`,
    [],
    client,
  );
  const byInvite = new Map<string, GuestRow[]>();
  for (const g of guests) byInvite.set(g.invite_id, [...(byInvite.get(g.invite_id) ?? []), g]);
  return invites.map((i) => ({
    id: i.id,
    label: i.label,
    category: i.category,
    code: i.code,
    linkToken: i.link_token,
    phone: i.phone,
    notes: i.notes,
    guestMessage: i.guest_message,
    firstResponseAt: iso(i.first_response_at),
    lastResponseAt: iso(i.last_response_at),
    createdAt: i.created_at.toISOString(),
    guests: (byInvite.get(i.id) ?? []).map((g) => ({
      id: g.id,
      name: g.name,
      isCompanion: g.is_companion,
      status: g.status,
      respondedAt: iso(g.responded_at),
      hasPin: !!g.has_pin,
    })),
  }));
}

export function computeStats(invites: AdminInvite[]): AdminStats {
  const people = invites.flatMap((i) => i.guests);
  return {
    invites: invites.length,
    invitesAnswered: invites.filter((i) => i.lastResponseAt).length,
    people: people.length,
    attending: people.filter((g) => g.status === "attending").length,
    declined: people.filter((g) => g.status === "declined").length,
    pending: people.filter((g) => g.status === "pending").length,
  };
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

export const inviteInputSchema = z.object({
  label: z.string().trim().min(1, "Dê um nome ao convite").max(120),
  category: optionalText(80),
  phone: optionalText(30),
  notes: optionalText(1000),
  guests: z
    .array(
      z.object({
        id: z.string().uuid().optional(),
        name: optionalText(120),
        isCompanion: z.boolean(),
        status: z.enum(["pending", "attending", "declined"]).optional(),
      }),
    )
    .min(1, "Inclua pelo menos uma pessoa")
    .max(30)
    .refine((gs) => gs.every((g) => g.isCompanion || g.name), "Todo convidado precisa de nome"),
});
export type InviteInput = z.infer<typeof inviteInputSchema>;

async function uniqueCodes(client: Queryable) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generateInviteCode();
    const token = generateLinkToken();
    const clash = await query(`select 1 from invites where code = $1 or link_token = $2`, [code, token], client);
    if (clash.length === 0) return { code, token };
  }
  throw new Error("Não foi possível gerar um código único");
}

/** Nomes que já aparecem em outros convites (possível duplicidade). */
export async function duplicateWarnings(names: string[], exceptInviteId: string | null, client?: Queryable) {
  const wanted = new Set(names.filter(Boolean).map((n) => normalizeName(n)));
  if (wanted.size === 0) return [];
  const rows = await query<{ name: string; label: string }>(
    `select g.name, i.label from guests g join invites i on i.id = g.invite_id
     where g.name is not null and ($1::uuid is null or i.id <> $1::uuid)`,
    [exceptInviteId],
    client,
  );
  return rows
    .filter((r) => wanted.has(normalizeName(r.name)))
    .map((r) => `${r.name} também está no convite “${r.label}”.`);
}

async function writeGuests(inviteId: string, guests: InviteInput["guests"], tx: Queryable) {
  const existing = await query<{ id: string }>(`select id from guests where invite_id = $1`, [inviteId], tx);
  const existingIds = new Set(existing.map((g) => g.id));
  const keep = new Set(guests.filter((g) => g.id && existingIds.has(g.id)).map((g) => g.id!));
  const toRemove = [...existingIds].filter((id) => !keep.has(id));
  if (toRemove.length) await query(`delete from guests where id = any($1::uuid[])`, [toRemove], tx);

  for (const [position, g] of guests.entries()) {
    if (g.id && keep.has(g.id)) {
      await query(
        `update guests set name = $2, is_companion = $3, position = $4,
           status = coalesce($5, status),
           responded_at = case when $5::text is not null and $5::text <> status then
                            (case when $5::text = 'pending' then null else now() end)
                          else responded_at end,
           updated_at = now()
         where id = $1`,
        [g.id, g.name, g.isCompanion, position, g.status ?? null],
        tx,
      );
    } else {
      const status = g.status ?? "pending";
      await query(
        `insert into guests (invite_id, name, is_companion, position, status, responded_at)
         values ($1, $2, $3, $4, $5, case when $5 = 'pending' then null else now() end)`,
        [inviteId, g.name, g.isCompanion, position, status],
        tx,
      );
    }
  }
}

export async function createInvite(input: InviteInput) {
  return transaction(async (tx) => {
    const { code, token } = await uniqueCodes(tx);
    const [row] = await query<{ id: string }>(
      `insert into invites (label, category, code, link_token, phone, notes)
       values ($1, $2, $3, $4, $5, $6) returning id`,
      [input.label, input.category, code, token, input.phone, input.notes],
      tx,
    );
    await writeGuests(row.id, input.guests, tx);
    const warnings = await duplicateWarnings(
      input.guests.map((g) => g.name ?? ""),
      row.id,
      tx,
    );
    return { id: row.id, warnings };
  });
}

export async function updateInvite(id: string, input: InviteInput) {
  return transaction(async (tx) => {
    const updated = await query(
      `update invites set label = $2, category = $3, phone = $4, notes = $5, updated_at = now()
       where id = $1 returning id`,
      [id, input.label, input.category, input.phone, input.notes],
      tx,
    );
    if (updated.length === 0) return null;
    await writeGuests(id, input.guests, tx);
    await query(
      `insert into rsvp_events (invite_id, source, summary) values ($1, 'admin', $2)`,
      [id, JSON.stringify({ edited: true })],
      tx,
    );
    return { id, warnings: await duplicateWarnings(input.guests.map((g) => g.name ?? ""), id, tx) };
  });
}

export async function deleteInvite(id: string) {
  const rows = await query(`delete from invites where id = $1 returning id`, [id]);
  return rows.length > 0;
}

export async function regenerateCodes(id: string) {
  return transaction(async (tx) => {
    const { code, token } = await uniqueCodes(tx);
    const rows = await query(
      `update invites set code = $2, link_token = $3, updated_at = now() where id = $1 returning id`,
      [id, code, token],
      tx,
    );
    return rows.length ? { code, linkToken: token } : null;
  });
}

// ---------------------------------------------------------------------------
//  CSV
// ---------------------------------------------------------------------------

const headerAliases: Record<string, string> = {
  convite: "convite",
  familia: "convite",
  grupo_familiar: "convite",
  categoria: "categoria",
  grupo: "categoria",
  nome: "nome",
  convidado: "nome",
  acompanhante: "acompanhante",
  tipo: "acompanhante",
  telefone: "telefone",
  whatsapp: "telefone",
  celular: "telefone",
  observacoes: "observacoes",
  observacao: "observacoes",
  notas: "observacoes",
};

function canonicalHeader(h: string) {
  const key = normalizeName(h).replace(/\s+/g, "_");
  return headerAliases[key] ?? key;
}

const truthy = new Set(["sim", "s", "x", "1", "true", "acompanhante", "yes"]);

export type ImportReport = { created: number; people: number; skipped: string[]; errors: string[] };

export async function importCsv(text: string): Promise<ImportReport> {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ""), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: canonicalHeader,
    delimitersToGuess: [";", ",", "\t"],
  });
  const report: ImportReport = { created: 0, people: 0, skipped: [], errors: [] };
  if (!parsed.meta.fields?.includes("convite") || !parsed.meta.fields?.includes("nome")) {
    report.errors.push('O arquivo precisa das colunas "convite" e "nome". Veja o modelo em docs/modelo-convidados.csv.');
    return report;
  }
  if (parsed.data.length > 2000) {
    report.errors.push("Arquivo grande demais (máximo de 2.000 linhas).");
    return report;
  }

  type Draft = InviteInput & { line: number };
  const drafts = new Map<string, Draft>();
  parsed.data.forEach((row, idx) => {
    const line = idx + 2;
    const label = (row.convite ?? "").trim();
    const name = (row.nome ?? "").trim();
    const isCompanion = truthy.has(normalizeName(row.acompanhante ?? ""));
    if (!label) return report.errors.push(`Linha ${line}: coluna "convite" vazia.`);
    if (!name && !isCompanion) return report.errors.push(`Linha ${line}: informe o nome ou marque como acompanhante.`);
    const key = normalizeName(label);
    const draft =
      drafts.get(key) ??
      ({ label, category: null, phone: null, notes: null, guests: [], line } satisfies Draft);
    draft.category ||= (row.categoria ?? "").trim() || null;
    draft.phone ||= (row.telefone ?? "").trim() || null;
    draft.notes ||= (row.observacoes ?? "").trim() || null;
    draft.guests.push({ name: name || null, isCompanion });
    drafts.set(key, draft);
  });

  const existing = await query<{ label: string }>(`select label from invites`);
  const existingLabels = new Set(existing.map((e) => normalizeName(e.label)));

  for (const [key, draft] of drafts) {
    if (existingLabels.has(key)) {
      report.skipped.push(`“${draft.label}” já existe e foi ignorado (edite-o pelo painel).`);
      continue;
    }
    const valid = inviteInputSchema.safeParse(draft);
    if (!valid.success) {
      report.errors.push(`“${draft.label}” (linha ${draft.line}): ${valid.error.issues[0]?.message}`);
      continue;
    }
    await createInvite(valid.data);
    report.created += 1;
    report.people += valid.data.guests.length;
  }
  return report;
}

const statusLabel: Record<GuestStatus, string> = {
  pending: "Pendente",
  attending: "Confirmado",
  declined: "Não irá",
};

function brDate(isoString: string | null) {
  if (!isoString) return "";
  return new Date(isoString).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

/** Neutraliza fórmulas ao abrir no Excel (injeção de CSV). */
function safeCell(v: string) {
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

export function exportCsv(invites: AdminInvite[], siteUrl: string): string {
  const rows = invites.flatMap((i) =>
    i.guests.map((g) => ({
      Convite: i.label,
      Categoria: i.category ?? "",
      Nome: g.name ?? "(acompanhante a definir)",
      Tipo: g.isCompanion ? "Acompanhante" : "Convidado",
      Status: statusLabel[g.status],
      "Respondido em": brDate(g.respondedAt),
      Código: formatCode(i.code),
      Link: `${siteUrl}/#convite=${i.linkToken}`,
      Telefone: i.phone ?? "",
      "Recado do convidado": i.guestMessage ?? "",
      Observações: i.notes ?? "",
    })),
  );
  const safe = rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, safeCell(String(v))])));
  return "﻿" + Papa.unparse(safe, { delimiter: ";" });
}

/** Zera o código pessoal de um convidado (ex.: esqueceu, ou alguém "pegou" o nome dele). */
export async function resetGuestPin(guestId: string): Promise<boolean> {
  const rows = await query(
    `update guests set pin_hash = null, pin_set_at = null, updated_at = now() where id = $1 returning id`,
    [guestId],
  );
  return rows.length === 1;
}
