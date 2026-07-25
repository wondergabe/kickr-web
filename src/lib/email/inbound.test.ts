import { describe, it, expect } from "vitest";
import type { GetReceivingEmailResponseSuccess } from "resend";
import {
  FORWARD_FROM,
  FORWARD_FROM_ADDRESS,
  FORWARD_TO,
  MAX_ATTACHMENT_BYTES,
  bareAddress,
  isSelfSent,
  isAutoSubmitted,
  inboundTag,
  capAttachments,
  buildForward,
} from "./inbound";

/**
 * Composition is pure: every case below is a literal payload in, a literal
 * message out. No network, no Resend client, no env — the interesting behavior
 * (loop detection, tagging, size capping, escaping) is testable on its own.
 */

function receivedEmail(
  overrides: Partial<GetReceivingEmailResponseSuccess> = {},
): GetReceivingEmailResponseSuccess {
  return {
    object: "email",
    id: "56761188-7520-42d8-8898-ff6fc54ce618",
    from: "Jane Doe <jane@example.com>",
    to: ["hello@getkickr.com"],
    cc: null,
    bcc: null,
    reply_to: null,
    received_for: ["hello@getkickr.com"],
    subject: "Do you have Sunday slots?",
    created_at: "2026-07-25T10:00:00.000Z",
    html: "<p>Hi there</p>",
    text: "Hi there",
    headers: null,
    message_id: "<abc@example.com>",
    attachments: [],
    ...overrides,
  };
}

describe("bareAddress", () => {
  it("strips a display name and lowercases", () => {
    expect(bareAddress("Jane Doe <Jane@Example.COM>")).toBe("jane@example.com");
  });

  it("passes through a plain address", () => {
    expect(bareAddress("jane@example.com")).toBe("jane@example.com");
  });

  it("trims surrounding whitespace", () => {
    expect(bareAddress("  jane@example.com  ")).toBe("jane@example.com");
  });
});

describe("isSelfSent — the mail-loop guard", () => {
  // MX covers the whole domain, so anything we send that lands back on
  // getkickr.com would re-trigger the webhook. Forwards must never re-forward.
  it("detects our own forwarding address regardless of case or display name", () => {
    expect(isSelfSent(`Kickr <${FORWARD_FROM_ADDRESS.toUpperCase()}>`)).toBe(true);
    expect(isSelfSent(FORWARD_FROM_ADDRESS)).toBe(true);
  });

  it("does not treat an ordinary sender as self-sent", () => {
    expect(isSelfSent("jane@example.com")).toBe(false);
  });

  it("does not block the founder emailing in from the destination inbox", () => {
    // Testing the pipeline by mailing hello@ from Gmail must still forward.
    expect(isSelfSent(FORWARD_TO)).toBe(false);
  });
});

describe("isAutoSubmitted — RFC 3834 loop breaker", () => {
  it("flags Auto-Submitted values other than 'no'", () => {
    expect(isAutoSubmitted({ "Auto-Submitted": "auto-replied" })).toBe(true);
    expect(isAutoSubmitted({ "auto-submitted": "auto-generated" })).toBe(true);
  });

  it("allows Auto-Submitted: no", () => {
    expect(isAutoSubmitted({ "Auto-Submitted": "no" })).toBe(false);
  });

  it("flags bulk and auto_reply precedence", () => {
    expect(isAutoSubmitted({ Precedence: "bulk" })).toBe(true);
    expect(isAutoSubmitted({ precedence: "auto_reply" })).toBe(true);
  });

  it("passes ordinary mail with no such headers", () => {
    expect(isAutoSubmitted(null)).toBe(false);
    expect(isAutoSubmitted({ Subject: "hi" })).toBe(false);
  });
});

describe("inboundTag", () => {
  it("uses the local part of the address the mail was delivered for", () => {
    expect(inboundTag(receivedEmail())).toBe("hello@");
  });

  it("falls back to the To header when received_for is empty", () => {
    const email = receivedEmail({ received_for: [], to: ["privacy@getkickr.com"] });
    expect(inboundTag(email)).toBe("privacy@");
  });

  it("returns an empty tag when there is no recipient to name", () => {
    expect(inboundTag(receivedEmail({ received_for: [], to: [] }))).toBe("");
  });
});

describe("capAttachments", () => {
  const att = (filename: string, size: number) => ({ filename, size });

  it("keeps everything under the budget", () => {
    const items = [att("a.pdf", 1000), att("b.png", 2000)];
    expect(capAttachments(items).kept).toEqual(items);
    expect(capAttachments(items).dropped).toEqual([]);
  });

  it("drops what does not fit rather than failing the send", () => {
    // Without a cap an oversized mail 500s forever on Svix retry.
    const items = [att("small.pdf", 10), att("huge.zip", MAX_ATTACHMENT_BYTES + 1)];
    const { kept, dropped } = capAttachments(items);
    expect(kept).toEqual([att("small.pdf", 10)]);
    expect(dropped).toEqual([att("huge.zip", MAX_ATTACHMENT_BYTES + 1)]);
  });

  it("caps on the running total, not per attachment", () => {
    const half = Math.ceil(MAX_ATTACHMENT_BYTES * 0.6);
    const items = [att("one.bin", half), att("two.bin", half)];
    const { kept, dropped } = capAttachments(items);
    expect(kept.map((a) => a.filename)).toEqual(["one.bin"]);
    expect(dropped.map((a) => a.filename)).toEqual(["two.bin"]);
  });
});

describe("buildForward", () => {
  const build = (
    email = receivedEmail(),
    attachments: { filename: string; content: string }[] = [],
    droppedFilenames: string[] = [],
  ) => buildForward({ email, attachments, droppedFilenames });

  it("sends from the verified domain address to the founder inbox", () => {
    const msg = build();
    expect(msg.from).toBe(FORWARD_FROM);
    expect(msg.to).toBe(FORWARD_TO);
  });

  it("sets Reply-To to the original sender so Reply reaches them", () => {
    // Without this, Reply goes to gabe@getkickr.com — straight back into Resend.
    expect(build().replyTo).toBe("jane@example.com");
  });

  it("tags the subject with the address the mail hit", () => {
    expect(build().subject).toBe("[hello@] Do you have Sunday slots?");
  });

  it("names an empty subject rather than sending a blank one", () => {
    expect(build(receivedEmail({ subject: "" })).subject).toBe("[hello@] (no subject)");
  });

  it("omits the tag entirely when the recipient is unknown", () => {
    const email = receivedEmail({ received_for: [], to: [], subject: "Hi" });
    expect(build(email).subject).toBe("Hi");
  });

  it("prepends the original sender to the html body", () => {
    const html = build().html!;
    expect(html).toContain("jane@example.com");
    expect(html).toContain("hello@getkickr.com");
    expect(html).toContain("<p>Hi there</p>");
  });

  it("prepends the original sender to the text body", () => {
    const text = build().text!;
    expect(text).toContain("From: Jane Doe <jane@example.com>");
    expect(text).toContain("Hi there");
  });

  it("escapes the header block so a crafted sender cannot inject markup", () => {
    const email = receivedEmail({ from: '"<script>alert(1)</script>" <x@e.com>' });
    expect(build(email).html!).not.toContain("<script>");
  });

  it("still produces a body when the mail has neither html nor text", () => {
    const msg = build(receivedEmail({ html: null, text: null }));
    expect(msg.text).toBeTruthy();
    expect(msg.html).toBeTruthy();
  });

  it("passes attachments through", () => {
    const msg = build(receivedEmail(), [{ filename: "roster.pdf", content: "Zm9v" }]);
    expect(msg.attachments).toEqual([{ filename: "roster.pdf", content: "Zm9v" }]);
  });

  it("leaves attachments undefined when there are none", () => {
    expect(build().attachments).toBeUndefined();
  });

  it("names dropped attachments in the body so nothing vanishes silently", () => {
    const msg = build(receivedEmail(), [], ["huge.zip"]);
    expect(msg.text).toContain("huge.zip");
    expect(msg.html).toContain("huge.zip");
  });
});
