import type { AdminInvite, AdminStats, GuestStatus } from "@/lib/types";

export type InvitesResponse = { invites: AdminInvite[]; stats: AdminStats; siteUrl: string; admin: string };

export type GuestDraft = { id?: string; name: string; isCompanion: boolean; status: GuestStatus };
export type InviteDraft = {
  label: string;
  category: string;
  phone: string;
  notes: string;
  guests: GuestDraft[];
};

export class UnauthorizedError extends Error {}

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    credentials: "same-origin",
    headers: init?.body && typeof init.body === "string" ? { "Content-Type": "application/json", ...init.headers } : init?.headers,
  });
  if (res.status === 401) {
    window.location.replace("/admin/login");
    throw new UnauthorizedError();
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Algo deu errado. Tente novamente.");
  return data as T;
}

export function toPayload(d: InviteDraft) {
  return {
    label: d.label,
    category: d.category || null,
    phone: d.phone || null,
    notes: d.notes || null,
    guests: d.guests.map((g) => ({
      ...(g.id ? { id: g.id } : {}),
      name: g.name.trim() || null,
      isCompanion: g.isCompanion,
      status: g.status,
    })),
  };
}

export const statusText: Record<GuestStatus, string> = {
  attending: "Confirmado",
  declined: "Não irá",
  pending: "Pendente",
};

export const statusStyle: Record<GuestStatus, string> = {
  attending: "bg-folha text-paper",
  declined: "bg-ink/80 text-paper",
  pending: "bg-manga-soft text-ink",
};

export function inviteLink(siteUrl: string, token: string) {
  return `${siteUrl}/#convite=${token}`;
}

export function whatsappLink(phone: string | null, text: string) {
  const digits = (phone ?? "").replace(/\D/g, "");
  const to = digits ? (digits.length <= 11 ? `55${digits}` : digits) : "";
  return `https://wa.me/${to}?text=${encodeURIComponent(text)}`;
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
}
