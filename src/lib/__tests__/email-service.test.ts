import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendDocumentInviteEmail } from "@/services/email.service";

describe("email.service invitation delivery", () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    delete process.env.RESEND_API_KEY;
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_URL;
    delete process.env.EMAIL_FROM;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("reports skipped gracefully when no mail provider is configured", async () => {
    const result = await sendDocumentInviteEmail({
      toEmail: "bob@company.com",
      inviterName: "Alice",
      inviterEmail: "alice@company.com",
      documentTitle: "Q4 Roadmap",
      role: "EDITOR",
      actionUrl: "http://localhost:3000/share/tok-1",
    });

    expect(result.status).toBe("skipped");
    expect(result.reason).toContain("RESEND_API_KEY");
  });

  it("sends HTML-escaped invitation email via Resend when RESEND_API_KEY is set", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.EMAIL_FROM = "Dogollab <team@dogollab.test>";

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: "email-1" }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await sendDocumentInviteEmail({
      toEmail: "bob@company.com",
      inviterName: "Alice <Admin>",
      inviterEmail: "alice@company.com",
      documentTitle: "<script>alert(1)</script> Spec",
      role: "EDITOR",
      actionUrl: "https://dogollab.app/share/tok-123",
    });

    expect(result).toEqual({ status: "sent", provider: "resend" });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const requestInit = fetchMock.mock.calls[0][1] as RequestInit;
    const body = JSON.parse(String(requestInit.body)) as {
      html: string;
      to: string[];
    };
    expect(body.to).toEqual(["bob@company.com"]);
    expect(body.html).not.toContain("<script>alert(1)</script>");
    expect(body.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(body.html).toContain("Workspace Invite");
    expect(body.html).toContain("Live Sync Ready");
  });

  it("returns failed status gracefully when Resend rejects the request", async () => {
    process.env.RESEND_API_KEY = "re_bad_key";
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ message: "Invalid API key" }),
    }) as unknown as typeof fetch;

    const result = await sendDocumentInviteEmail({
      toEmail: "bob@company.com",
      inviterName: "Alice",
      inviterEmail: "alice@company.com",
      documentTitle: "Notes",
      role: "VIEWER",
      actionUrl: "https://dogollab.app/share/tok-1",
    });

    expect(result).toEqual({
      status: "failed",
      provider: "resend",
      reason: "Invalid API key",
    });
  });
});
