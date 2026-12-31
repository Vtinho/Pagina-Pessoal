import { escapeHtml, type ContactPayload } from "./contact-schema";

export interface DeliveryResult {
  delivered: boolean;
}

const RESEND_URL = "https://api.resend.com/emails";
const TIMEOUT_MS = 8_000;

export async function deliverContactMessage(
  payload: ContactPayload,
): Promise<DeliveryResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const to = process.env.CONTACT_TO_EMAIL?.trim();
  const from = process.env.CONTACT_FROM_EMAIL?.trim();

  if (!apiKey || !to || !from) {
    console.error("[contact] envio não configurado");
    return { delivered: false };
  }

  try {
    const response = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      // O e-mail do visitante só vai em reply_to: em `from` quebraria SPF/DKIM
      // do domínio. O assunto é fixo porque vira cabeçalho de e-mail.
      body: JSON.stringify({
        from,
        to,
        reply_to: payload.email,
        subject: "Nova mensagem pelo portfólio",
        html: buildEmailHtml(payload),
        text: buildEmailText(payload),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!response.ok) {
      console.error("[contact] Resend respondeu", response.status);
      return { delivered: false };
    }

    return { delivered: true };
  } catch {
    console.error("[contact] falha de rede no envio");
    return { delivered: false };
  }
}

export function buildEmailHtml(payload: ContactPayload): string {
  const name = escapeHtml(payload.name);
  const email = escapeHtml(payload.email);
  const message = escapeHtml(payload.message).replace(/\n/g, "<br>");

  return [
    "<h2>Nova mensagem pelo portfólio</h2>",
    `<p><strong>Nome:</strong> ${name}</p>`,
    `<p><strong>E-mail:</strong> ${email}</p>`,
    "<hr>",
    `<p>${message}</p>`,
  ].join("\n");
}

export function buildEmailText(payload: ContactPayload): string {
  return [
    "Nova mensagem pelo portfólio",
    "",
    `Nome:   ${payload.name}`,
    `E-mail: ${payload.email}`,
    "",
    payload.message,
  ].join("\n");
}
