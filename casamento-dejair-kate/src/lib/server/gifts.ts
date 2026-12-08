import "server-only";
import { wedding } from "@/config/wedding";
import { firstName, formatBRL } from "@/lib/text";
import type { AdminGiftNotice } from "@/lib/types";
import { query } from "./db";
import { emailConfig, emailLayout, escapeHtml, sendMail } from "./email";
import { createCheckout, getLegacyNotification, getOrder, type CardOrder } from "./pagbank";

export type GiftNoticeInput = { giftId: string; name: string; email: string; message: string | null };

type Row = {
  id: string;
  gift_id: string;
  gift_name: string;
  amount: string;
  method: "pix" | "card";
  status: "declared" | "pending" | "approved" | "rejected";
  giver_name: string;
  giver_email: string;
  message: string | null;
  created_at: Date;
  giver_mailed_at: Date | null;
  couple_mailed_at: Date | null;
};

/** Mensagem de agradecimento: a mesma da tela e do e-mail de quem presenteou. */
export function thanksMessage(name: string, giftName: string) {
  return wedding.gifts.thanks.replaceAll("{nome}", firstName(name)).replaceAll("{presente}", giftName);
}

const findGift = (id: string) => wedding.gifts.items.find((g) => g.id === id) ?? null;

async function insertNotice(input: GiftNoticeInput, method: "pix" | "card") {
  const gift = findGift(input.giftId);
  if (!gift) return null;
  const [row] = await query<Row>(
    `insert into gift_notices (gift_id, gift_name, amount, method, status, giver_name, giver_email, message)
     values ($1, $2, $3, $4, $5, $6, $7, $8) returning *`,
    [gift.id, gift.name, gift.price, method, method === "pix" ? "declared" : "pending", input.name, input.email, input.message],
  );
  return row;
}

/** Envia os dois e-mails uma única vez por presente (seguro contra avisos repetidos). */
async function mailOnce(row: Row): Promise<boolean> {
  const cfg = emailConfig();
  if (!cfg.ready) return false;
  const value = formatBRL(Number(row.amount));
  const thanks = thanksMessage(row.giver_name, row.gift_name);
  const card = row.method === "card";

  let giverOk = false;
  const claimGiver = await query(
    `update gift_notices set giver_mailed_at = now() where id = $1 and giver_mailed_at is null returning id`,
    [row.id],
  );
  if (claimGiver.length) {
    giverOk = await sendMail({
      to: row.giver_email,
      toName: row.giver_name,
      subject: `Obrigado pelo presente, ${firstName(row.giver_name)}!`,
      text: `${thanks}\n\nPresente: ${row.gift_name} (${value})`,
      html: emailLayout(`Obrigado, ${escapeHtml(firstName(row.giver_name))}!`, [
        escapeHtml(thanks),
        `<strong>Presente:</strong> ${escapeHtml(row.gift_name)} · ${escapeHtml(value)}`,
      ]),
    });
    if (!giverOk) await query(`update gift_notices set giver_mailed_at = null where id = $1`, [row.id]);
  }

  if (cfg.coupleEmail) {
    const claimCouple = await query(
      `update gift_notices set couple_mailed_at = now() where id = $1 and couple_mailed_at is null returning id`,
      [row.id],
    );
    if (claimCouple.length) {
      const headline = card
        ? `<strong>${escapeHtml(row.giver_name)}</strong> pagou <strong>${escapeHtml(value)}</strong> no cartão (aprovado pelo PagBank).`
        : `<strong>${escapeHtml(row.giver_name)}</strong> avisou que enviou um Pix de <strong>${escapeHtml(value)}</strong>.`;
      const note = card
        ? "O valor entra na conta do PagBank, já com a taxa do cartão descontada."
        : "Confira a entrada no extrato do banco: o site registra o aviso, mas não enxerga a conta.";
      const ok = await sendMail({
        to: cfg.coupleEmail,
        replyTo: row.giver_email,
        subject: `Presente de ${row.giver_name}: ${row.gift_name} (${value})`,
        text: [
          card
            ? `${row.giver_name} pagou ${value} no cartão (aprovado pelo PagBank). Presente: ${row.gift_name}.`
            : `${row.giver_name} avisou que enviou um Pix de ${value}. Presente: ${row.gift_name}.`,
          `E-mail: ${row.giver_email}`,
          row.message ? `Recado: ${row.message}` : "",
          note,
        ]
          .filter(Boolean)
          .join("\n"),
        html: emailLayout("Vocês ganharam um presente", [
          headline,
          `<strong>Presente:</strong> ${escapeHtml(row.gift_name)}`,
          `<strong>E-mail:</strong> ${escapeHtml(row.giver_email)}`,
          ...(row.message ? [`<strong>Recado:</strong> “${escapeHtml(row.message)}”`] : []),
          `<span style="font-size:14px;color:#7a6870">${note}</span>`,
        ]),
      });
      if (!ok) await query(`update gift_notices set couple_mailed_at = null where id = $1`, [row.id]);
    }
  }
  return giverOk;
}

/** Pix: o convidado avisa que pagou. O valor vem sempre da lista oficial. */
export async function recordGiftNotice(input: GiftNoticeInput) {
  const row = await insertNotice(input, "pix");
  if (!row) return null;
  const mailed = await mailOnce(row);
  return { id: row.id, thanks: thanksMessage(row.giver_name, row.gift_name), giftName: row.gift_name, amount: Number(row.amount), mailed };
}

/** Cartão: cria o registro pendente e devolve o link do checkout do PagBank. */
export async function startCardGift(input: GiftNoticeInput, siteUrl: string) {
  const row = await insertNotice(input, "card");
  if (!row) return null;
  const url = await createCheckout({
    reference: row.id,
    giftId: row.gift_id,
    title: row.gift_name,
    amount: Number(row.amount),
    siteUrl,
  });
  return { id: row.id, url };
}

/**
 * Consulta o pedido direto no PagBank e atualiza o presente.
 * Chamado pelo webhook; repetir é seguro (e-mails saem uma vez só).
 */
export async function syncCardPayment(orderId: string, preloaded?: CardOrder) {
  const o = preloaded ?? (await getOrder(orderId));
  if (!o.reference || !/^[0-9a-f-]{36}$/i.test(o.reference)) return null;
  const [row] = await query<Row>(`select * from gift_notices where id = $1 and method = 'card'`, [o.reference]);
  if (!row) return null;
  if (o.status === "approved" && o.paid + 0.01 >= Number(row.amount)) {
    const [upd] = await query<Row>(
      `update gift_notices set status = 'approved', mp_payment_id = $2 where id = $1 returning *`,
      [row.id, o.id],
    );
    await mailOnce(upd);
    return upd;
  }
  if (o.status === "rejected" && row.status === "pending") {
    await query(`update gift_notices set status = 'rejected' where id = $1 and status = 'pending'`, [row.id]);
    return { ...row, status: "rejected" as const };
  }
  return row;
}

/** Aviso do checkout clássico do PagSeguro (notificationCode). */
export async function syncLegacyNotification(notificationCode: string) {
  const o = await getLegacyNotification(notificationCode);
  return syncCardPayment(o.id, o);
}

/** Situação de um presente no cartão, para a tela de volta do checkout. */
export async function cardGiftStatus(reference: string) {
  if (!/^[0-9a-f-]{36}$/i.test(reference)) return null;
  const [row] = await query<Row>(`select * from gift_notices where id = $1 and method = 'card'`, [reference]);
  if (!row) return null;
  return {
    status: row.status,
    giftName: row.gift_name,
    thanks: row.status === "approved" ? thanksMessage(row.giver_name, row.gift_name) : null,
    mailed: Boolean(row.giver_mailed_at),
  };
}

export async function listGiftNotices(): Promise<{ items: AdminGiftNotice[]; total: number }> {
  const rows = await query<Row>(
    `select * from gift_notices where status in ('declared', 'approved') order by created_at desc limit 500`,
  );
  const items = rows.map((r) => ({
    id: r.id,
    giftName: r.gift_name,
    amount: Number(r.amount),
    method: r.method,
    giverName: r.giver_name,
    giverEmail: r.giver_email,
    message: r.message,
    createdAt: r.created_at.toISOString(),
  }));
  return { items, total: items.reduce((s, i) => s + i.amount, 0) };
}

export async function deleteGiftNotice(id: string): Promise<boolean> {
  return (await query(`delete from gift_notices where id = $1 returning id`, [id])).length > 0;
}
