import "server-only";
import { z } from "zod";
import { wedding } from "@/config/wedding";
import { fullNameMatches } from "../text";
import type { GuestStatus, PublicInvite, RsvpAnswer, RsvpResult } from "../types";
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

function toPublic(invite: InviteRow, guests: GuestRow[]): PublicInvite {
  return {
    label: invite.label,
    guests: guests.map((g) => ({ id: g.id, name: g.name, isCompanion: g.is_companion, status: g.status })),
    message: invite.guest_message,
    lastResponseAt: invite.last_response_at?.toISOString() ?? null,
    deadline: wedding.rsvpDeadline.iso,
    locked: deadlinePassed(),
  };
}

export type NameLookup =
  | { status: "found"; id: string; invite: PublicInvite }
  | { status: "not_found" | "ambiguous" };

/** Encontra o convite pelo nome completo de um dos convidados nomeados. */
export async function findInviteByName(name: string): Promise<NameLookup> {
  if (name.trim().length < 2) return { status: "not_found" };
  const rows = await query<{ invite_id: string; name: string }>(
    `select invite_id, name from guests where name is not null and not is_companion`,
  );
  const ids = [...new Set(rows.filter((g) => fullNameMatches(name, g.name)).map((g) => g.invite_id))];
  if (ids.length === 0) return { status: "not_found" };
  if (ids.length > 1) return { status: "ambiguous" };
  const invite = await getPublicInvite(ids[0]);
  return invite ? { status: "found", id: ids[0], invite } : { status: "not_found" };
}

export async function findInviteByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{22,64}$/.test(token)) return null;
  const [invite] = await query<InviteRow>(
    `select id, label, guest_message, first_response_at, last_response_at from invites where link_token = $1`,
    [token],
  );
  if (!invite) return null;
  return { id: invite.id, invite: toPublic(invite, await loadGuests(invite.id)) };
}

export async function getPublicInvite(inviteId: string) {
  const [invite] = await query<InviteRow>(
    `select id, label, guest_message, first_response_at, last_response_at from invites where id = $1`,
    [inviteId],
  );
  if (!invite) return null;
  return toPublic(invite, await loadGuests(inviteId));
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
 * Registra a resposta de um convite. Regras aplicadas no servidor:
 *  - só pessoas que pertencem ao convite podem ser respondidas;
 *  - todas as pessoas do convite precisam de resposta (sem duplicidade);
 *  - acompanhantes só podem ter o nome preenchido, nunca criados;
 *  - após o prazo, alterações são bloqueadas.
 */
export async function submitRsvp(
  inviteId: string,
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
    const seen = new Set<string>();

    for (const a of answers) {
      if (!byId.has(a.guestId)) {
        throw new RsvpError("Este convite não inclui essa pessoa.", 400, "foreign_guest");
      }
      if (seen.has(a.guestId)) throw new RsvpError("Resposta duplicada.", 400, "duplicate");
      seen.add(a.guestId);
    }
    if (seen.size !== guests.length) {
      throw new RsvpError("Responda por todas as pessoas do convite.", 400, "incomplete");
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
        name = a.attending ? typed : g.name;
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

    await query(
      `update invites set guest_message = $2,
              first_response_at = coalesce(first_response_at, now()),
              last_response_at = now(), updated_at = now()
       where id = $1`,
      [inviteId, message?.trim() || null],
      tx,
    );
    await query(
      `insert into rsvp_events (invite_id, source, summary) values ($1, 'guest', $2)`,
      [inviteId, JSON.stringify({ attending, declined })],
      tx,
    );

    return { label: invite.label, attending, declined, firstTime: !invite.first_response_at };
  });
}
