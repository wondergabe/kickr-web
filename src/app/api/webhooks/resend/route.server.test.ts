import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

/**
 * The route's only job is I/O orchestration: verify, fetch, compose, send.
 * Composition itself is tested purely in src/lib/email/inbound.test.ts, so the
 * whole Resend client is mocked here — no network, no API key, no real secret.
 */
const { verify, getReceiving, listAttachments, send } = vi.hoisted(() => ({
  verify: vi.fn(),
  getReceiving: vi.fn(),
  listAttachments: vi.fn(),
  send: vi.fn(),
}));

vi.mock("resend", () => ({
  Resend: class {
    webhooks = { verify };
    emails = {
      send,
      receiving: {
        get: getReceiving,
        attachments: { list: listAttachments },
      },
    };
  },
}));

import { POST } from "./route";

const EMAIL_ID = "56761188-7520-42d8-8898-ff6fc54ce618";

function req(body: unknown = { hello: "world" }, headers: Record<string, string> = {}) {
  return new Request("https://www.getkickr.com/api/webhooks/resend", {
    method: "POST",
    body: typeof body === "string" ? body : JSON.stringify(body),
    headers: {
      "svix-id": "msg_123",
      "svix-timestamp": "1737800000",
      "svix-signature": "v1,deadbeef",
      ...headers,
    },
  });
}

function receivedEvent(from = "Jane <jane@example.com>") {
  return {
    type: "email.received" as const,
    created_at: "2026-07-25T10:00:00.000Z",
    data: {
      email_id: EMAIL_ID,
      created_at: "2026-07-25T10:00:00.000Z",
      from,
      to: ["hello@getkickr.com"],
      cc: [],
      bcc: [],
      received_for: ["hello@getkickr.com"],
      message_id: "<abc@example.com>",
      subject: "Sunday slots?",
      attachments: [],
    },
  };
}

function fullEmail(overrides: Record<string, unknown> = {}) {
  return {
    data: {
      object: "email",
      id: EMAIL_ID,
      from: "Jane <jane@example.com>",
      to: ["hello@getkickr.com"],
      cc: null,
      bcc: null,
      reply_to: null,
      received_for: ["hello@getkickr.com"],
      subject: "Sunday slots?",
      created_at: "2026-07-25T10:00:00.000Z",
      html: "<p>Hi</p>",
      text: "Hi",
      headers: null,
      message_id: "<abc@example.com>",
      attachments: [],
      ...overrides,
    },
    error: null,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env.RESEND_API_KEY = "re_test_key";
  process.env.RESEND_WEBHOOK_SECRET = "whsec_test";
  verify.mockReturnValue(receivedEvent());
  getReceiving.mockResolvedValue(fullEmail());
  listAttachments.mockResolvedValue({ data: { data: [] }, error: null });
  send.mockResolvedValue({ data: { id: "sent_1" }, error: null });
});

afterEach(() => {
  delete process.env.RESEND_API_KEY;
  delete process.env.RESEND_WEBHOOK_SECRET;
});

describe("POST /api/webhooks/resend — authentication", () => {
  it("rejects an oversized raw payload before signature verification", async () => {
    const res = await POST(req("x".repeat(256 * 1024 + 1)));
    expect(res.status).toBe(413);
    expect(verify).not.toHaveBeenCalled();
  });

  it("enforces the payload limit when Content-Length is missing or misleading", async () => {
    const missingLength = req("x".repeat(256 * 1024 + 1));
    missingLength.headers.delete("content-length");
    const missingLengthResponse = await POST(missingLength);

    const misleadingLengthResponse = await POST(
      req("x".repeat(256 * 1024 + 1), { "content-length": "1" }),
    );

    expect(missingLengthResponse.status).toBe(413);
    expect(misleadingLengthResponse.status).toBe(413);
    expect(verify).not.toHaveBeenCalled();
  });

  it("rejects a request whose signature does not verify", async () => {
    verify.mockImplementation(() => {
      throw new Error("invalid signature");
    });
    const res = await POST(req());
    expect(res.status).toBe(401);
    expect(getReceiving).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("fails closed when the webhook secret is not configured", async () => {
    // A missing secret must never degrade into accepting unsigned requests.
    delete process.env.RESEND_WEBHOOK_SECRET;
    const res = await POST(req());
    expect(res.status).toBe(401);
    expect(verify).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("fails closed when the api key is not configured", async () => {
    delete process.env.RESEND_API_KEY;
    const res = await POST(req());
    expect(res.status).toBe(401);
    expect(send).not.toHaveBeenCalled();
  });

  it("verifies against the raw request body, not a re-serialized copy", async () => {
    // Svix signs the exact bytes; re-encoding JSON silently breaks verification.
    const raw = '{"type":"email.received",  "spaced":true}';
    await POST(req(raw));
    expect(verify).toHaveBeenCalledWith(
      expect.objectContaining({
        payload: raw,
        webhookSecret: "whsec_test",
        headers: {
          id: "msg_123",
          timestamp: "1737800000",
          signature: "v1,deadbeef",
        },
      }),
    );
  });
});

describe("POST /api/webhooks/resend — filtering", () => {
  it("acknowledges events it does not handle without forwarding", async () => {
    verify.mockReturnValue({ type: "email.delivered", data: {} });
    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(getReceiving).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("drops mail sent from its own forwarding address", async () => {
    // The loop guard: MX covers the whole domain, so a forward that bounces
    // back would otherwise re-trigger this handler indefinitely.
    verify.mockReturnValue(receivedEvent("Kickr <gabe@getkickr.com>"));
    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(send).not.toHaveBeenCalled();
  });

  it("drops auto-replies", async () => {
    getReceiving.mockResolvedValue(
      fullEmail({ headers: { "Auto-Submitted": "auto-replied" } }),
    );
    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(send).not.toHaveBeenCalled();
  });
});

describe("POST /api/webhooks/resend — forwarding", () => {
  it("fetches the full email by id, since the webhook carries no body", async () => {
    await POST(req());
    expect(getReceiving).toHaveBeenCalledWith(EMAIL_ID);
  });

  it("forwards with the founder inbox as recipient and the sender as Reply-To", async () => {
    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "Kickr <gabe@getkickr.com>",
        to: "gabe.ramos097@gmail.com",
        replyTo: "jane@example.com",
        subject: "[hello@] Sunday slots?",
      }),
    );
  });

  it("skips inline attachments already embedded in the html as data URIs", async () => {
    // html_format defaults to data_uri, so a signature logo is already in the
    // body. Re-attaching it would double the size budget and clutter the inbox.
    listAttachments.mockResolvedValue({
      data: {
        data: [
          {
            id: "att_logo",
            filename: "logo.png",
            size: 4096,
            content_type: "image/png",
            content_disposition: "inline",
            content_id: "img001",
            download_url: "https://files.resend.com/att_logo",
            expires_at: "2026-07-25T11:00:00.000Z",
          },
        ],
      },
      error: null,
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");

    const res = await POST(req());

    expect(res.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(send.mock.calls[0][0].attachments).toBeUndefined();
    // Skipped deliberately — not a loss worth warning about in the body.
    expect(send.mock.calls[0][0].text).not.toContain("logo.png");
    fetchMock.mockRestore();
  });

  it("keeps inline attachments when there is no html body to embed them in", async () => {
    getReceiving.mockResolvedValue(fullEmail({ html: null }));
    listAttachments.mockResolvedValue({
      data: {
        data: [
          {
            id: "att_logo",
            filename: "logo.png",
            size: 4096,
            content_type: "image/png",
            content_disposition: "inline",
            content_id: "img001",
            download_url: "https://files.resend.com/att_logo",
            expires_at: "2026-07-25T11:00:00.000Z",
          },
        ],
      },
      error: null,
    });
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(new Uint8Array([9])));

    await POST(req());

    expect(send.mock.calls[0][0].attachments).toHaveLength(1);
    fetchMock.mockRestore();
  });

  it("downloads attachment content and attaches it to the forward", async () => {
    listAttachments.mockResolvedValue({
      data: {
        data: [
          {
            id: "att_1",
            filename: "roster.pdf",
            size: 12,
            content_type: "application/pdf",
            content_disposition: "attachment",
            download_url: "https://files.resend.com/att_1",
            expires_at: "2026-07-25T11:00:00.000Z",
          },
        ],
      },
      error: null,
    });
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(new Uint8Array([1, 2, 3])));

    await POST(req());

    expect(fetchMock).toHaveBeenCalledWith("https://files.resend.com/att_1", {
      redirect: "error",
      signal: expect.any(AbortSignal),
    });
    const sent = send.mock.calls[0][0];
    expect(sent.attachments).toHaveLength(1);
    expect(sent.attachments[0].filename).toBe("roster.pdf");
    expect(sent.attachments[0].content).toBe(
      Buffer.from(new Uint8Array([1, 2, 3])).toString("base64"),
    );
    fetchMock.mockRestore();
  });

  it("does not download an attachment from an untrusted host", async () => {
    listAttachments.mockResolvedValue({
      data: {
        data: [
          {
            id: "att_evil",
            filename: "evil.pdf",
            size: 12,
            content_type: "application/pdf",
            content_disposition: "attachment",
            download_url: "https://files.resend.com.evil.example/att_evil",
            expires_at: "2026-07-25T11:00:00.000Z",
          },
        ],
      },
      error: null,
    });
    const fetchMock = vi.spyOn(globalThis, "fetch");

    await POST(req());

    expect(fetchMock).not.toHaveBeenCalled();
    expect(send.mock.calls[0][0].attachments).toBeUndefined();
    expect(send.mock.calls[0][0].text).toContain("evil.pdf");
    fetchMock.mockRestore();
  });
});

describe("POST /api/webhooks/resend — failure handling", () => {
  it("returns 500 so the webhook is retried when the email cannot be fetched", async () => {
    getReceiving.mockResolvedValue({ data: null, error: { message: "not found" } });
    const res = await POST(req());
    expect(res.status).toBe(500);
    expect(send).not.toHaveBeenCalled();
  });

  it("returns 500 when the forward itself fails", async () => {
    send.mockResolvedValue({ data: null, error: { message: "rate limited" } });
    const res = await POST(req());
    expect(res.status).toBe(500);
  });

  it("still forwards the message when attachment listing fails", async () => {
    // Losing an attachment is better than losing the email entirely.
    listAttachments.mockResolvedValue({ data: null, error: { message: "boom" } });
    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(send).toHaveBeenCalled();
  });

  it("still forwards the message when attachment listing rejects", async () => {
    listAttachments.mockRejectedValue(new Error("network failure"));
    const res = await POST(req());
    expect(res.status).toBe(200);
    expect(send).toHaveBeenCalled();
  });
});
