import "server-only";
import { z } from "zod";
import { wedding } from "@/config/wedding";
import { fullNameMatches } from "../text";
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

function canEdit(g: GuestRow, youId: string | null, locked: boolean) {
  if (locked || !youId) return false;
  // Cada pessoa responde por si. Vagas de acompanhante (sem nome cadastrado)
  // podem ser respondidas por qualquer pessoa do convite.
  return g.id === youId || g.is_companion;
}

function toPublic(invite: InviteRow, guests: GuestRow[], youId: string | null): PublicInvite {
  const locked = deadlinePassed();
  return {
    label: invite.label,
    guests: guests.map((g) => ({
      id: g.id,
      name: g.name,
      isCompanion: g.is_companion,
      status: g.status,
      editable: canEdit(g, youId, locked),
    })),
    youId,
    lastResponseAt: invite.last_response_at?.toISOString() ?? null,
    deadline: wedding.rsvpDeadline.iso,
    locked,
  };
}

export type NameLookup =
  | { status: "found"; id: string; guestId: string; invite: PublicInvite }
  | { status: "not_found" | "ambiguous" };

/** Encontra a pessoa pelo nome completo e devolve o convite dela. */
export async function findInviteByName(name: string): Promise<NameLookup> {
  if (name.trim().length < 2) return { status: "not_found" };
  const rows = await query<{ id: string; invite_id: string; name: string }>(
    `select id, invite_id, name from guests where name is not null and not is_companion`,
  );
  const matches = rows.filter((g) => fullNameMatches(name, g.name));
  if (matches.length === 0) return { status: "not_found" };
  if (matches.length > 1) return { status: "ambiguous" };
  const { id: guestId, invite_id } = matches[0];
  const invite = await getPublicInvite(invite_id, guestId);
  return invite ? { status: "found", id: invite_id, guestId, invite } : { status: "not_found" };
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

export async function getPublicInvite(inviteId: string, youId: string | null) {
  const [invite] = await query<InviteRow>(
    `select id, label, guest_message, first_response_at, last_response_at from invites where id = $1`,
    [inviteId],
  );
  if (!invite) return null;
  return toPublic(invite, await loadGuests(inviteId), youId);
}

/* ----------------------------- Código pessoal ----------------------------- */

export const PIN_RULE = /^[0-9]{4,8}$/;

export type GuestIdentity = { guestId: string; inviteId: string; name: string; hasPin: boolean };

export async function getIdentity(guestId: string): Promise<GuestIdentity | null> {
  const [g] = await query<{ id: string; invite_id: string; name: string | null; is_companion: boolean; pin_hash: string | null }>(
    `select id, invite_id, name, is_companion, pin_hash from guests where id = $1`,
    [guestId],
  );
  if (!g || g.is_companion || !g.name) return null;
  return { guestId: g.id, inviteId: g.invite_id, name: g.name, hasPin: !!g.pin_hash };
}

/**
 * Cria o código (se a pessoa ainda não tem) ou confere o código existente.
 * "created" | "ok" | "wrong" | "invalid"
 */
export async function createOrCheckPin(guestId: string, pin: string): Promise<"created" | "ok" | "wrong" | "invalid"> {
  if (!PIN_RULE.test(pin)) return "invalid";
  const [row] = await query<{ pin_hash: string | null }>(`select pin_hash from guests where id = $1`, [guestId]);
  if (!row) return "wrong";
  if (!row.pin_hash) {
    const hash = await hashPassword(pin);
    const set = await query(
      `update guests set pin_hash = $2, pin_set_at = now(), updated_at = now() where id = $1 and pin_hash is null returning id`,
      [guestId, hash],
    );
    if (set.length === 1) return "created";
    const [again] = await query<{ pin_hash: string }>(`select pin_hash from guests where id = $1`, [guestId]);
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
 * Registra a resposta de UMA pessoa (e, se houver, das vagas de acompanhante).
 * Regras aplicadas no servidor:
 *  - quem responde é a pessoa identificada na sessão (youId);
 *  - ela só pode alterar a própria presença e as vagas de acompanhante;
 *    nunca a de outra pessoa do convite;
 *  - acompanhantes só podem ter o nome preenchido, nunca criados;
 *  - após o prazo, alterações são bloqueadas.
 */
export async function submitRsvp(
  inviteId: string,
  youId: string,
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
    const you = byId.get(youId);
    if (!you || you.is_companion) throw new RsvpError("Convite não encontrado.", 404, "not_found");

    const seen = new Set<string>();
    for (const a of answers) {
      const g = byId.get(a.guestId);
      if (!g) throw new RsvpError("Este convite não inclui essa pessoa.", 400, "foreign_guest");
      if (!canEdit(g, youId, false)) {
        throw new RsvpError("Você só pode confirmar a sua própria presença.", 403, "not_yours");
      }
      if (seen.has(a.guestId)) throw new RsvpError("Resposta duplicada.", 400, "duplicate");
      seen.add(a.guestId);
    }
    if (!seen.has(youId)) {
      throw new RsvpError("Responda se você vai ou não.", 400, "incomplete");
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
      [inviteId, note ? `${you.name}: ${note}`.slice(0, 600) : null],
      tx,
    );
    await query(
      `insert into rsvp_events (invite_id, source, summary) values ($1, 'guest', $2)`,
      [inviteId, JSON.stringify({ by: you.name, attending, declined, message: note || undefined })],
      tx,
    );

    return { label: invite.label, attending, declined, firstTime: you.status === "pending" };
  });
}
