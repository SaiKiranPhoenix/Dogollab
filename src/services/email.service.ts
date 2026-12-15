import nodemailer from "nodemailer";
import type { EmailDeliveryResult, ShareRole } from "@/types/dogollab";

export interface DocumentInviteEmailInput {
  toEmail: string;
  inviterName: string;
  inviterEmail: string;
  documentTitle: string;
  role: ShareRole;
  actionUrl: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildInvitationContent(input: DocumentInviteEmailInput) {
  const roleLabel =
    input.role === "EDITOR"
      ? "Editor (can edit together live)"
      : "Viewer (read-only access)";
  const subject = `${input.inviterName} invited you to "${input.documentTitle}" on Dogollab`;

  const text = [
    `${input.inviterName} (${input.inviterEmail}) shared a document with you on Dogollab.`,
    "",
    `Document: ${input.documentTitle}`,
    `Access: ${roleLabel}`,
    "",
    `Open document: ${input.actionUrl}`,
  ].join("\n");

  const html = `
  <div style="background-color:#F7F8FC;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0E152B;">
    <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E3E6F0;border-radius:16px;padding:32px;">
      <p style="margin:0 0 12px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#625efd;">Dogollab</p>
      <h1 style="margin:0 0 12px;font-size:20px;line-height:1.35;color:#0E152B;">
        ${escapeHtml(input.inviterName)} shared a document with you
      </h1>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#5B6275;">
        <strong style="color:#0E152B;">${escapeHtml(input.inviterName)}</strong> (${escapeHtml(input.inviterEmail)}) invited you to collaborate on
        <strong style="color:#0E152B;">${escapeHtml(input.documentTitle)}</strong>.
      </p>
      <div style="background:#F7F8FC;border:1px solid #E3E6F0;border-radius:12px;padding:14px 16px;margin-bottom:24px;">
        <p style="margin:0;font-size:12px;color:#5B6275;">Permission level</p>
        <p style="margin:4px 0 0;font-size:14px;font-weight:600;color:#0E152B;">${escapeHtml(roleLabel)}</p>
      </div>
      <a href="${escapeHtml(input.actionUrl)}" style="display:inline-block;background:#625efd;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:12px 22px;border-radius:10px;">
        Open in Dogollab
      </a>
      <p style="margin:24px 0 0;font-size:12px;line-height:1.5;color:#5B6275;word-break:break-all;">
        If the button doesn&rsquo;t work, copy this link into your browser:<br/>
        <a href="${escapeHtml(input.actionUrl)}" style="color:#625efd;">${escapeHtml(input.actionUrl)}</a>
      </p>
    </div>
  </div>`;

  return { subject, text, html };
}

async function sendViaResend(
  apiKey: string,
  from: string,
  to: string,
  content: { subject: string; text: string; html: string },
): Promise<EmailDeliveryResult> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      from,
      to: [to],
      subject: content.subject,
      html: content.html,
      text: content.text,
    }),
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      message?: string;
    };
    return {
      status: "failed",
      provider: "resend",
      reason: body.message || `Resend returned HTTP ${response.status}`,
    };
  }

  return { status: "sent", provider: "resend" };
}

async function sendViaSmtp(
  from: string,
  to: string,
  content: { subject: string; text: string; html: string },
): Promise<EmailDeliveryResult> {
  const smtpUrl = process.env.SMTP_URL?.trim();
  const host = process.env.SMTP_HOST?.trim();
  const port = Number.parseInt(process.env.SMTP_PORT || "587", 10);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();

  const transporter = smtpUrl
    ? nodemailer.createTransport(smtpUrl)
    : nodemailer.createTransport({
        host,
        port,
        secure: port === 465 || process.env.SMTP_SECURE === "true",
        auth: user && pass ? { user, pass } : undefined,
      });

  await transporter.sendMail({
    from,
    to,
    subject: content.subject,
    text: content.text,
    html: content.html,
  });

  return { status: "sent", provider: "smtp" };
}

/**
 * Sends a document collaboration invitation email via Resend or SMTP when configured.
 * Gracefully reports `skipped` when no mail transport environment variables are present.
 */
export async function sendDocumentInviteEmail(
  input: DocumentInviteEmailInput,
): Promise<EmailDeliveryResult> {
  const content = buildInvitationContent(input);

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const from =
      process.env.EMAIL_FROM?.trim() || "Dogollab <onboarding@resend.dev>";
    try {
      return await sendViaResend(resendKey, from, input.toEmail, content);
    } catch (error) {
      return {
        status: "failed",
        provider: "resend",
        reason:
          error instanceof Error ? error.message : "Resend request failed",
      };
    }
  }

  const smtpUrl = process.env.SMTP_URL?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  if (smtpUrl || (smtpHost && smtpUser && smtpPass)) {
    const from =
      process.env.EMAIL_FROM?.trim() ||
      smtpUser ||
      "no-reply@dogollab.local";
    try {
      return await sendViaSmtp(from, input.toEmail, content);
    } catch (error) {
      return {
        status: "failed",
        provider: "smtp",
        reason: error instanceof Error ? error.message : "SMTP send failed",
      };
    }
  }

  return {
    status: "skipped",
    reason: smtpHost
      ? "SMTP credentials incomplete — set SMTP_USER and SMTP_PASS (Gmail App Password) in .env."
      : "Email transport is not configured yet (set SMTP_HOST/SMTP_USER/SMTP_PASS or RESEND_API_KEY in .env).",
  };
}
