import { Resend } from "resend";
import type { AttachmentData, WebhookEventPayload } from "resend";
import {
  buildForward,
  capAttachments,
  isAutoSubmitted,
  isSelfSent,
  type ForwardAttachment,
} from "@/lib/email/inbound";

/**
 * Resend inbound webhook — forwards mail sent to getkickr.com into a real inbox.
 *
 * Authenticated by svix signature, the same way `stripe-webhook` authenticates
 * by Stripe signature: there is no caller JWT because the caller is Resend. The
 * route touches no Supabase client and no user data, so the RLS trust boundary
 * described in CONTRIBUTING §3 is unchanged; what is new is a server-only
 * third-party secret, which lives in Vercel env and never in a NEXT_PUBLIC_ var.
 *
 * The event carries metadata only — the body and attachments must be fetched by
 * `email_id` (Resend's design, so large attachments don't hit serverless request
 * body limits). Composition lives in `@/lib/email/inbound`.
 */

// Buffer (attachment base64) and raw-body reads need the Node runtime.
export const runtime = "nodejs";

const ACK = () => new Response(null, { status: 200 });
const UNAUTHORIZED = () => new Response(null, { status: 401 });
const RETRY = () => new Response(null, { status: 500 });
const PAYLOAD_TOO_LARGE = () => new Response(null, { status: 413 });
const MAX_WEBHOOK_BODY_BYTES = 256 * 1024;
const ATTACHMENT_DOWNLOAD_ORIGIN = "https://files.resend.com";
const ATTACHMENT_DOWNLOAD_TIMEOUT_MS = 10_000;

export async function POST(request: Request): Promise<Response> {
  const apiKey = process.env.RESEND_API_KEY;
  const webhookSecret = process.env.RESEND_WEBHOOK_SECRET;
  // Fail closed: a missing secret must never degrade into accepting unsigned
  // requests, so this is a 401 rather than a 500.
  if (!apiKey || !webhookSecret) {
    console.error("[resend-webhook] missing RESEND_API_KEY or RESEND_WEBHOOK_SECRET");
    return UNAUTHORIZED();
  }

  // Svix signs the exact bytes — parsing and re-serializing breaks verification.
  const payload = await readWebhookPayload(request);
  if (payload === null) return PAYLOAD_TOO_LARGE();
  const resend = new Resend(apiKey);

  let event: WebhookEventPayload;
  try {
    event = resend.webhooks.verify({
      payload,
      headers: {
        id: request.headers.get("svix-id") ?? "",
        timestamp: request.headers.get("svix-timestamp") ?? "",
        signature: request.headers.get("svix-signature") ?? "",
      },
      webhookSecret,
    });
  } catch {
    return UNAUTHORIZED();
  }

  // 200 on events we don't handle — not an error, and retrying won't help.
  if (event.type !== "email.received") return ACK();
  if (isSelfSent(event.data.from)) return ACK();

  const emailId = event.data.email_id;
  const { data: email, error } = await resend.emails.receiving.get(emailId);
  if (error || !email) {
    console.error("[resend-webhook] could not fetch email", emailId, error);
    return RETRY();
  }

  if (isAutoSubmitted(email.headers)) return ACK();

  // Inline images are already embedded in `html` as data URIs (Resend's default
  // html_format), so re-attaching them would duplicate the bytes. Without an
  // html body there is nothing to embed them in, so they're kept.
  const { attachments, droppedFilenames } = await collectAttachments(resend, emailId, {
    skipInline: email.html !== null,
  });

  const { error: sendError } = await resend.emails.send(
    buildForward({ email, attachments, droppedFilenames }),
  );
  if (sendError) {
    console.error("[resend-webhook] forward failed", emailId, sendError);
    return RETRY();
  }

  return ACK();
}

/** Reads the raw signed payload while enforcing a bounded memory budget. */
async function readWebhookPayload(request: Request): Promise<string | null> {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_WEBHOOK_BODY_BYTES) {
    return null;
  }

  if (!request.body) return "";

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytesRead = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    bytesRead += value.byteLength;
    if (bytesRead > MAX_WEBHOOK_BODY_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const body = new Uint8Array(bytesRead);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder().decode(body);
}

function isTrustedAttachmentUrl(downloadUrl: string): boolean {
  try {
    return new URL(downloadUrl).origin === ATTACHMENT_DOWNLOAD_ORIGIN;
  } catch {
    return false;
  }
}

/**
 * Download what fits inside the size budget. An attachment that can't be listed
 * or downloaded is named in the forward rather than failing it — losing a file
 * is recoverable, losing the email is not.
 */
async function collectAttachments(
  resend: Resend,
  emailId: string,
  { skipInline }: { skipInline: boolean },
): Promise<{ attachments: ForwardAttachment[]; droppedFilenames: string[] }> {
  let listed: { data?: AttachmentData[] } | null | undefined;
  try {
    ({ data: listed } = await resend.emails.receiving.attachments.list({ emailId }));
  } catch (cause) {
    console.error("[resend-webhook] attachment listing failed", emailId, cause);
    return { attachments: [], droppedFilenames: [] };
  }
  const listedAttachments: AttachmentData[] = listed?.data ?? [];
  const all = skipInline
    ? listedAttachments.filter((a) => a.content_disposition !== "inline")
    : listedAttachments;
  if (all.length === 0) return { attachments: [], droppedFilenames: [] };

  const { kept, dropped } = capAttachments(all);
  const attachments: ForwardAttachment[] = [];
  const droppedFilenames = dropped.map((a) => a.filename ?? "attachment");

  for (const item of kept) {
    const filename = item.filename ?? "attachment";
    try {
      if (!isTrustedAttachmentUrl(item.download_url)) {
        throw new Error("untrusted attachment download URL");
      }

      const response = await fetch(item.download_url, {
        redirect: "error",
        signal: AbortSignal.timeout(ATTACHMENT_DOWNLOAD_TIMEOUT_MS),
      });
      if (!response.ok) throw new Error(`status ${response.status}`);
      const content = Buffer.from(await response.arrayBuffer()).toString("base64");
      attachments.push({ filename, content });
    } catch (cause) {
      console.error("[resend-webhook] attachment download failed", filename, cause);
      droppedFilenames.push(filename);
    }
  }

  return { attachments, droppedFilenames };
}
