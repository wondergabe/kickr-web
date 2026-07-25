import type { GetReceivingEmailResponseSuccess } from "resend";

/**
 * Composition for inbound mail forwarding — pure, no I/O.
 *
 * Resend receives every address at getkickr.com (MX points at Resend; there is
 * no mailbox behind `hello@`, `privacy@`, or anything else). This module turns
 * one received email into the message we forward to a real inbox. The route
 * handler owns the network calls; everything decided here is a function of its
 * arguments, so the interesting behavior is testable without mocks.
 */

/** Verified sending identity on the domain. Also the loop-guard sentinel. */
export const FORWARD_FROM_ADDRESS = "gabe@getkickr.com";
export const FORWARD_FROM = `Kickr <${FORWARD_FROM_ADDRESS}>`;

/** Where forwarded mail actually lands. */
export const FORWARD_TO = "gabe.ramos097@gmail.com";

/**
 * Resend caps a send at 40MB of attachments. Staying under it matters for
 * availability, not tidiness: an oversized forward fails the send, returns 500,
 * and is retried by Svix forever — one message wedging the whole pipeline.
 */
export const MAX_ATTACHMENT_BYTES = 30 * 1024 * 1024;

export interface ForwardAttachment {
  filename: string;
  content: string;
}

export interface ForwardMessage {
  from: string;
  to: string;
  replyTo: string;
  subject: string;
  html: string;
  text: string;
  attachments?: ForwardAttachment[];
}

/** `Jane Doe <Jane@Example.com>` → `jane@example.com`. */
export function bareAddress(input: string): string {
  const angled = input.match(/<([^>]+)>/);
  return (angled ? angled[1] : input).trim().toLowerCase();
}

/**
 * True when we are looking at mail we ourselves sent. Forwards go out from
 * FORWARD_FROM_ADDRESS, so any that bounces back onto the domain would
 * re-trigger the webhook and forward itself again, without end.
 *
 * Deliberately does NOT match the destination inbox: mailing hello@ from that
 * inbox is how the pipeline gets tested, and must still forward.
 */
export function isSelfSent(from: string): boolean {
  return bareAddress(from) === FORWARD_FROM_ADDRESS;
}

const AUTO_PRECEDENCE = new Set(["bulk", "junk", "auto_reply"]);

/**
 * RFC 3834's loop breaker. An out-of-office reply aimed at our forwarding
 * address lands back on the domain; forwarding it on invites a ping-pong.
 */
export function isAutoSubmitted(
  headers: Record<string, string> | null | undefined,
): boolean {
  if (!headers) return false;
  const lower: Record<string, string> = {};
  for (const [key, value] of Object.entries(headers)) {
    lower[key.toLowerCase()] = value.trim().toLowerCase();
  }
  const autoSubmitted = lower["auto-submitted"];
  if (autoSubmitted && autoSubmitted !== "no") return true;
  return AUTO_PRECEDENCE.has(lower["precedence"] ?? "");
}

type Addressed = Pick<GetReceivingEmailResponseSuccess, "received_for" | "to">;

/**
 * The local part of the address the mail was delivered to (`hello@`), used to
 * tag the subject so `hello@` and `privacy@` are distinguishable in the inbox
 * without opening anything.
 */
export function inboundTag(email: Addressed): string {
  const recipient = email.received_for?.[0] ?? email.to?.[0];
  if (!recipient) return "";
  const local = bareAddress(recipient).split("@")[0];
  return local ? `${local}@` : "";
}

/**
 * Take attachments in order until the budget runs out. Returning the remainder
 * rather than throwing lets the caller forward the email and say what was left
 * behind, instead of dropping the message entirely.
 */
export function capAttachments<T extends { size: number }>(
  items: T[],
  max: number = MAX_ATTACHMENT_BYTES,
): { kept: T[]; dropped: T[] } {
  const kept: T[] = [];
  const dropped: T[] = [];
  let total = 0;
  for (const item of items) {
    if (total + item.size <= max) {
      kept.push(item);
      total += item.size;
    } else {
      dropped.push(item);
    }
  }
  return { kept, dropped };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export interface BuildForwardInput {
  email: GetReceivingEmailResponseSuccess;
  attachments: ForwardAttachment[];
  droppedFilenames: string[];
}

export function buildForward({
  email,
  attachments,
  droppedFilenames,
}: BuildForwardInput): ForwardMessage {
  const tag = inboundTag(email);
  const base = email.subject?.trim() ? email.subject : "(no subject)";

  const recipient = email.received_for?.[0] ?? email.to?.[0] ?? "(unknown)";
  const headerLines = [
    `From: ${email.from}`,
    `To: ${recipient}`,
    `Date: ${email.created_at}`,
  ];

  const notes = droppedFilenames.length
    ? [`Attachments too large to forward: ${droppedFilenames.join(", ")}`]
    : [];

  const originalText = email.text?.trim() || "(no text content)";
  const text = [...headerLines, ...notes, "", "---", "", originalText].join("\n");

  // Header values are attacker-controlled (anyone can set a display name), so
  // they are escaped before being placed into our own markup.
  const headerHtml = headerLines.map((line) => escapeHtml(line)).join("<br>");
  const notesHtml = notes.length
    ? `<p style="color:#b45309">${notes.map(escapeHtml).join("<br>")}</p>`
    : "";
  const originalHtml =
    email.html ?? `<pre>${escapeHtml(email.text ?? "(no text content)")}</pre>`;
  const html = `<div style="color:#666;font-size:13px">${headerHtml}</div>${notesHtml}<hr>${originalHtml}`;

  return {
    from: FORWARD_FROM,
    to: FORWARD_TO,
    replyTo: bareAddress(email.from),
    subject: tag ? `[${tag}] ${base}` : base,
    html,
    text,
    ...(attachments.length ? { attachments } : {}),
  };
}
