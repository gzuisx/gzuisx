import "server-only";
import { z } from "zod";
import { wedding } from "@/config/wedding";
import { containsAllWords, firstName, fullNameMatches, searchTokens } from "../text";
import type { GuestStatus, PublicInvite, RsvpAnswer, RsvpResult } from "../types";
import { hashPassword, verifyPassword } from "./crypto";
import { query, transaction, type Queryable } from "./db";

type InviteRow = {
  id: string;
  label: string;
  guest_message: string | null;
  first_response_at: Date | null;
  last_response_at: Date | null;
};
type GuestRow = {
  id: string;
  name: string | null;
  is_companion: boolean;
  status: GuestStatus;
  position: number;
};

export function deadlinePassed(now = new Date()): boolean {
  if (process.env.RSVP_ALLOW_AFTER_DEADLINE === "true") return false;
  return now.getTime() > new Date(wedding.rsvpDeadline.iso).getTime();
}

async function loadGuests(inviteId: string, client?: Queryable): Promise<GuestRow[]> {
  return query<GuestRow>(
    `select id, name, is_companion, status, position from guests where invite_id = $1 order by position, created_at`,
    [inviteId],
    client,
  );
}

// Quem entrou com o código do convite responde por todas as pessoas dele.
function canEdit(_g: GuestRow, session: boolean, locked: boolean) {
  return session && !locked;
}

function toPublic(invite: InviteRow, guests: GuestRow[], youId: string | null, session = false): PublicInvite {
  const locked = deadlinePassed();
  return {
    label: invite.label,
    guests: guests.map((g) => ({
      id: g.id,
      name: g.name,
      isCompanion: g.is_companion,
      status: g.status,
      editable: canEdit(g, session, locked),
    })),
    youId,
    lastResponseAt: invite.last_response_at?.toISOString() ?? null,
    deadline: wedding.rsvpDeadline.iso,
    locked,
  };
}

export type InviteOption = { id: string; label: string; people: string[] };

export type NameLookup =
  | { status: "found"; id: string; guestId: string | null }
  | { status: "choose"; options: InviteOption[] }
  | { status: "not_found" | "too_many" };

const MAX_OPTIONS = 8;

/**
 * Busca do convidado: pelo nome completo de alguém do convite ou pelo nome da
 * família ("Macárias" encontra "Família Macárias", mesmo que nem todos tenham
 * esse sobrenome). Uma família só abre direto; várias viram uma lista.
 */
export async function findInviteByName(name: string): Promise<NameLookup> {
  if (name.trim().length < 2) return { status: "not_found" };
  const [guests, invites] = await Promise.all([
    query<{ id: string; invite_id: string; name: string }>(
      `select id, invite_id, name from guests where name is not null and not is_companion order by position`,
    ),
    query<{ id: string; label: string }>(`select id, label from invites`),
  ]);

  // 1) Nome completo de uma pessoa
  const people = guests.filter((g) => fullNameMatches(name, g.name));
  let inviteIds = [...new Set(people.map((g) => g.invite_id))];
  if (inviteIds.length === 1) {
    return { status: "found", id: inviteIds[0], guestId: people.length === 1 ? people[0].id : null };
  }

  // 2) Nome da família (no nome do convite ou no nome de alguém dele)
  if (inviteIds.length === 0) {
    const words = searchTokens(name);
    if (words.length === 0) return { status: "not_found" };
    const ids = new Set<string>();
    for (const i of invites) if (containsAllWords(words, i.label)) ids.add(i.id);
    for (const g of guests) if (containsAllWords(words, g.name, true)) ids.add(g.invite_id);
    inviteIds = [...ids];
    if (inviteIds.length === 1) return { status: "found", id: inviteIds[0], guestId: null };
  }

  if (inviteIds.length === 0) return { status: "not_found" };
  if (inviteIds.length > MAX_OPTIONS) return { status: "too_many" };
  const byInvite = new Map<string, string[]>();
  for (const g of guests) {
    if (!inviteIds.includes(g.invite_id)) continue;
    byInvite.set(g.invite_id, [...(byInvite.get(g.invite_id) ?? []), firstName(g.name)]);
  }
  const options = invites
    .filter((i) => inviteIds.includes(i.id))
    .map((i) => ({ id: i.id, label: i.label, people: byInvite.get(i.id) ?? [] }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
  return { status: "choose", options };
}

/**
 * Link do convite (#convite=TOKEN). Sem guestId, mostra os nomes para a pessoa
 * dizer quem é; com guestId, confere que a pessoa pertence a esse convite.
 */
export async function findInviteByToken(token: string, guestId?: string) {
  if (!/^[A-Za-z0-9_-]{22,64}$/.test(token)) return null;
  const [invite] = await query<InviteRow>(
    `select id, label, guest_message, first_response_at, last_response_at from invites where link_token = $1`,
    [token],
  );
  if (!invite) return null;
  const guests = await loadGuests(invite.id);
  let youId: string | null = null;
  if (guestId) {
    const g = guests.find((x) => x.id === guestId && !x.is_companion);
    if (!g) return null;
    youId = g.id;
  }
  return { id: invite.id, guestId: youId, invite: toPublic(invite, guests, youId) };
}

export async function getPublicInvite(inviteId: string, youId: string | null, session = true) {
  const [invite] = await query<InviteRow>(
    `select id, label, guest_message, first_response_at, last_response_at from invites where id = $1`,
    [inviteId],
  );
  if (!invite) return null;
  return toPublic(invite, await loadGuests(inviteId), youId, session);
}

/* ----------------------------- Código pessoal ----------------------------- */

export const PIN_RULE = /^[0-9]{4,8}$/;

export type InviteAccess = { inviteId: string; label: string; hasPin: boolean };

export async function getInviteAccess(inviteId: string): Promise<InviteAccess | null> {
  const [i] = await query<{ id: string; label: string; pin_hash: string | null }>(
    `select id, label, pin_hash from invites where id = $1`,
    [inviteId],
  );
  return i ? { inviteId: i.id, label: i.label, hasPin: !!i.pin_hash } : null;
}

export async function guestName(guestId: string): Promise<string | null> {
  const [g] = await query<{ name: string | null }>(`select name from guests where id = $1`, [guestId]);
  return g?.name ?? null;
}

/**
 * Cria o código do convite (se ainda não existe) ou confere o código existente.
 */
export async function createOrCheckPin(inviteId: string, pin: string): Promise<"created" | "ok" | "wrong" | "invalid"> {
  if (!PIN_RULE.test(pin)) return "invalid";
  const [row] = await query<{ pin_hash: string | null }>(`select pin_hash from invites where id = $1`, [inviteId]);
  if (!row) return "wrong";
  if (!row.pin_hash) {
    const hash = await hashPassword(pin);
    const set = await query(
      `update invites set pin_hash = $2, pin_set_at = now(), updated_at = now() where id = $1 and pin_hash is null returning id`,
      [inviteId, hash],
    );
    if (set.length === 1) return "created";
    const [again] = await query<{ pin_hash: string }>(`select pin_hash from invites where id = $1`, [inviteId]);
    return (await verifyPassword(pin, again.pin_hash)) ? "ok" : "wrong";
  }
  return (await verifyPassword(pin, row.pin_hash)) ? "ok" : "wrong";
}

export const rsvpSubmissionSchema = z.object({
  answers: z
    .array(
      z.object({
        guestId: z.string().uuid(),
        attending: z.boolean(),
        name: z.string().trim().max(80).optional(),
      }),
    )
    .min(1)
    .max(30),
  message: z.string().trim().max(500).optional(),
});

export class RsvpError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
  ) {
    super(message);
  }
}

/**
 * Registra a resposta do convite. Quem entrou com o código do convite responde
 * pela família toda. Regras aplicadas no servidor:
 *  - só pessoas que pertencem ao convite podem ser respondidas;
 *  - acompanhantes só podem ter o nome preenchido, nunca criados;
 *  - após o prazo, alterações são bloqueadas.
 */
export async function submitRsvp(
  inviteId: string,
  youId: string | null,
  answers: RsvpAnswer[],
  message: string | undefined,
): Promise<RsvpResult> {
  if (deadlinePassed()) {
    throw new RsvpError(
      `O prazo para confirmar presença terminou em ${wedding.rsvpDeadline.label}. Fale diretamente com os noivos.`,
      403,
      "deadline",
    );
  }

  return transaction(async (tx) => {
    const [invite] = await query<InviteRow>(
      `select id, label, guest_message, first_response_at, last_response_at from invites where id = $1 for update`,
      [inviteId],
      tx,
    );
    if (!invite) throw new RsvpError("Convite não encontrado.", 404, "not_found");

    const guests = await loadGuests(inviteId, tx);
    const byId = new Map(guests.map((g) => [g.id, g]));
    const you = youId ? byId.get(youId) : undefined;
    if (youId && (!you || you.is_companion)) throw new RsvpError("Convite não encontrado.", 404, "not_found");

    const seen = new Set<string>();
    for (const a of answers) {
      const g = byId.get(a.guestId);
      if (!g) throw new RsvpError("Este convite não inclui essa pessoa.", 400, "foreign_guest");
      if (seen.has(a.guestId)) throw new RsvpError("Resposta duplicada.", 400, "duplicate");
      seen.add(a.guestId);
    }
    if (seen.size === 0) {
      throw new RsvpError("Responda por pelo menos uma pessoa.", 400, "incomplete");
    }

    const attending: string[] = [];
    const declined: string[] = [];

    for (const a of answers) {
      const g = byId.get(a.guestId)!;
      let name = g.name;
      if (g.is_companion) {
        const typed = a.name?.trim() || null;
        if (a.attending && !typed) {
          throw new RsvpError("Informe o nome do(a) acompanhante.", 400, "companion_name");
        }
        name = a.attending ? typed : null;
      } else if (a.name && a.name.trim() !== g.name) {
        // Nomes de convidados só podem ser alterados pelos noivos.
        throw new RsvpError("Não é possível alterar o nome de um convidado.", 400, "rename");
      }
      const status: GuestStatus = a.attending ? "attending" : "declined";
      await query(
        `update guests set status = $2, name = $3, responded_at = now(), updated_at = now() where id = $1`,
        [g.id, status, name],
        tx,
      );
      const display = name ?? "Acompanhante";
      (a.attending ? attending : declined).push(display);
    }

    const note = message?.trim();
    await query(
      `update invites set guest_message = coalesce($2, guest_message),
              first_response_at = coalesce(first_response_at, now()),
              last_response_at = now(), updated_at = now()
       where id = $1`,
      [inviteId, note ? (you?.name ? `${you.name}: ${note}` : note).slice(0, 600) : null],
      tx,
    );
    await query(
      `insert into rsvp_events (invite_id, source, summary) values ($1, 'guest', $2)`,
      [inviteId, JSON.stringify({ by: you?.name ?? "link do convite", attending, declined, message: note || undefined })],
      tx,
    );

    return { label: invite.label, attending, declined, firstTime: !invite.first_response_at };
  });
}
