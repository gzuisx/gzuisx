import "server-only";

/**
 * Envio de e-mail pelo servidor (Brevo, API HTTP). Tudo vem de variáveis de
 * ambiente da Vercel; nada disso chega ao navegador.
 *
 *  BREVO_API_KEY     chave de API do Brevo (plano grátis)
 *  EMAIL_FROM        remetente verificado no Brevo
 *  EMAIL_FROM_NAME   nome que aparece como remetente (opcional)
 *  COUPLE_EMAIL      e-mail da noiva, que recebe o aviso de cada presente
 *
 * Sem configuração, o envio é pulado (o presente continua registrado e
 * aparece no painel).
 */
export type Mail = { to: string; toName?: string; subject: string; html: string; text: string; replyTo?: string };

export function emailConfig() {
  const apiKey = process.env.BREVO_API_KEY;
  const from = process.env.EMAIL_FROM;
  return {
    ready: Boolean(apiKey && from),
    apiKey,
    from,
    fromName: process.env.EMAIL_FROM_NAME || "Dejair & Kate",
    coupleEmail: process.env.COUPLE_EMAIL || null,
  };
}

export async function sendMail(mail: Mail): Promise<boolean> {
  const cfg = emailConfig();
  if (!cfg.ready) return false;
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": cfg.apiKey!, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: cfg.from, name: cfg.fromName },
        to: [{ email: mail.to, name: mail.toName }],
        replyTo: mail.replyTo ? { email: mail.replyTo } : undefined,
        subject: mail.subject,
        htmlContent: mail.html,
        textContent: mail.text,
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) {
      console.error("[email] falhou", res.status, (await res.text()).slice(0, 300));
      return false;
    }
    return true;
  } catch (err) {
    console.error("[email] erro", err);
    return false;
  }
}

export function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Moldura simples, nas cores do site, que funciona em qualquer leitor de e-mail. */
export function emailLayout(title: string, paragraphs: string[]) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:#4a3640">${p}</p>`).join("");
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f6ecdc;padding:24px 12px;font-family:Georgia,'Times New Roman',serif">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:520px;background:#fffaf0;border-top:6px solid #c2185b" cellspacing="0" cellpadding="0"><tr><td style="padding:32px 28px">
<p style="margin:0 0 6px;font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#d2691e">Dejair &amp; Kate · 25 anos</p>
<h1 style="margin:0 0 20px;font-size:26px;line-height:1.2;color:#2a1720;font-weight:normal">${title}</h1>
${body}
</td></tr></table></td></tr></table></body></html>`;
}
