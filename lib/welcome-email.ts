import { contact, RELEASE_LABEL } from "@/lib/content";

/**
 * Welcome email sent through Brevo (https://www.brevo.com) as soon as someone joins
 * the waitlist. Needs BREVO_API_KEY; without it nothing is sent and signups still work.
 * Sender: MAIL_FROM (default admin@misantiagency.com), which must be on a domain you
 * have authenticated in Brevo.
 */

const API_URL = "https://api.brevo.com/v3/smtp/email";

export function welcomeEmailEnabled() {
  return Boolean(process.env.BREVO_API_KEY);
}

export async function sendWelcomeEmail(firstName: string, email: string) {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    console.warn("[waitlist] welcome email skipped: BREVO_API_KEY is not set");
    return;
  }

  const fromEmail = process.env.MAIL_FROM || contact.email;
  const fromName = process.env.MAIL_FROM_NAME || "Blessing from Misanti";
  const { subject, html, text } = buildWelcomeEmail(firstName);

  const res = await fetch(API_URL, {
    method: "POST",
    headers: { "api-key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { name: fromName, email: fromEmail },
      to: [{ email, name: firstName || undefined }],
      replyTo: { email: fromEmail, name: fromName },
      subject,
      htmlContent: html,
      textContent: text,
      tags: ["waitlist-welcome"],
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    throw new Error(`Brevo responded ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const { messageId } = (await res.json().catch(() => ({}))) as { messageId?: string };
  console.log(`[waitlist] welcome email accepted by Brevo (messageId ${messageId ?? "unknown"})`);
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Shown after the subject in most inboxes. */
const PREVIEW_TEXT = "Before the 18th.";

/**
 * Blessing's welcome note. Kept deliberately plain (no colours, images or buttons):
 * it reads like a personal email and is less likely to be filtered as marketing.
 * Each string is one paragraph.
 */
export function buildWelcomeEmail(firstName: string) {
  const name = firstName.trim();
  const subject = name ? `A note from me, ${name}` : "A note from me";

  const paragraphs = [
    `Hi ${name || "there"},`,
    "It's Blessing, founder of Misanti Agency. I wanted to say hello properly.",
    `I can imagine you're somewhere between bridal fittings, guest lists, and a family group chat with opinions. Somewhere on that list is "find a photographer," which sounds like one task and turns into three weeks of DMs.`,
    `I built this list because I've watched that search go wrong up close. In four years of working in wedding media, I've seen couples fall for a vendor's work, wait days for a reply, and then hear "we're booked" or "that's above your budget." Then they start again. I've seen couples settle for an option because they couldn't find better ones within their budget.`,
    `On ${RELEASE_LABEL}, you'll get the fix: seven vendors under 1 million naira, with their prices and free dates already in it, so you can check your date before you message anyone.`,
    "Nothing is charged today.",
    "One favour. Reply to this email and tell me your wedding month, and what worries you most about finding your photo and video team.",
    "I read every reply, and it shapes what I build next.",
    "Blessing Saiki\nCEO",
    `P.S. Save my WhatsApp number, ${localWhatsApp()}, as "Misanti Agency," so my message on the 18th easily gets to you.`,
  ];

  const text = paragraphs.join("\n\n");

  const html =
    `<!doctype html><html><body style="margin:0;padding:0;">` +
    // Hidden preview text, padded so the inbox doesn't pull body text in after it.
    `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(PREVIEW_TEXT)}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>` +
    `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#222;max-width:600px;padding:16px;">` +
    paragraphs.map((p) => `<p style="margin:0 0 16px;">${esc(p).replace(/\n/g, "<br>")}</p>`).join("") +
    `</div></body></html>`;

  return { subject, html, text };
}

/** 2349135355926 → 09135355926 */
function localWhatsApp() {
  return contact.whatsapp.startsWith("234") ? `0${contact.whatsapp.slice(3)}` : contact.whatsapp;
}
