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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "DG";
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function buildInvitationContent(input: DocumentInviteEmailInput) {
  const isEditor = input.role === "EDITOR" || input.role === "ADMIN";
  const roleBadgeMap: Record<ShareRole, string> = {
    ADMIN: "Admin",
    EDITOR: "Editor",
    SUGGESTER: "Suggester",
    COMMENTER: "Commenter",
    VIEWER: "Viewer",
  };
  const roleBadge = roleBadgeMap[input.role];
  const roleSummaryMap: Record<ShareRole, string> = {
    ADMIN: "Admin · Full co-editing & collaborator management",
    EDITOR: "Editor · Live co-editing enabled",
    SUGGESTER: "Suggester · Propose inline track-change edits & comments",
    COMMENTER: "Commenter · Read & leave discussion comments",
    VIEWER: "Viewer · Read-only live access",
  };
  const roleSummary = roleSummaryMap[input.role];
  const capabilities = isEditor
    ? [
        "Co-edit headings, lists, and rich formatting side by side in real time",
        "See live collaborator cursors and automatic conflict-free merging",
        "Keep drafting on the go—offline edits sync automatically when reconnected",
      ]
    : input.role === "SUGGESTER"
      ? [
          "Propose inline insertions and deletions cleanly in Suggesting mode",
          "Leave anchored comments and threaded feedback for the team",
          "Watch edits sync and resolve live as the owner reviews",
        ]
      : input.role === "COMMENTER"
        ? [
            "Read the complete formatted document in a distraction-free sheet",
            "Highlight text to leave anchored comments and threaded replies",
            "Watch updates stream in live as collaborators write",
          ]
        : [
            "Read the complete formatted document in a distraction-free sheet",
            "Watch teammate updates stream in live without refreshing",
            "Revisit anytime from your Shared With Me workspace",
          ];

  const safeInviter = escapeHtml(input.inviterName);
  const safeInviterEmail = escapeHtml(input.inviterEmail);
  const safeRecipientEmail = escapeHtml(input.toEmail);
  const safeTitle = escapeHtml(input.documentTitle);
  const safeUrl = escapeHtml(input.actionUrl);
  const safeInitials = escapeHtml(getInitials(input.inviterName));

  const shortTitle =
    input.documentTitle.length > 34
      ? `${input.documentTitle.slice(0, 31).trim()}...`
      : input.documentTitle;
  const safeShortTitle = escapeHtml(shortTitle);

  const subject = `${input.inviterName} invited you to "${input.documentTitle}" on Dogollab`;

  const text = [
    `DOGOLLAB — COLLABORATIVE INVITATION`,
    `====================================`,
    "",
    `${input.inviterName} (${input.inviterEmail}) invited you to collaborate on "${input.documentTitle}".`,
    `Permission level: ${roleSummary}`,
    "",
    "What you can do:",
    ...capabilities.map((item) => `  - ${item}`),
    "",
    `Open document: ${input.actionUrl}`,
    "",
    `Sign in with your Google account (${input.toEmail}) to access this document.`,
  ].join("\n");

  const badgeColors = isEditor
    ? "background-color:#EFF6FF;color:#0369A1;border:1px solid #BAE6FD;"
    : "background-color:#FFFBEB;color:#B45309;border:1px solid #FDE68A;";

  const capabilityRows = capabilities
    .map(
      (item) => `
      <tr>
        <td valign="top" style="padding:5px 0;width:22px;">
          <span style="display:inline-block;width:16px;height:16px;line-height:16px;text-align:center;border-radius:999px;background-color:#EEF2FF;color:#625efd;font-size:11px;font-weight:700;">&#10003;</span>
        </td>
        <td style="padding:5px 0 5px 8px;font-size:13px;line-height:1.5;color:#475569;">
          ${escapeHtml(item)}
        </td>
      </tr>`,
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F5FB;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0E152B;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
    ${safeInviter} invited you as ${roleBadge} on "${safeTitle}" in Dogollab.
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F4F5FB;padding:36px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#FFFFFF;border:1px solid #E3E6F0;border-radius:20px;overflow:hidden;box-shadow:0 20px 50px -24px rgba(98,94,253,0.22);">

          <!-- Top Hero Banner -->
          <tr>
            <td style="background-color:#625efd;background-image:linear-gradient(135deg,#625efd 0%,#4F46E5 58%,#0284C7 100%);padding:30px 32px 28px;text-align:left;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <span style="display:inline-block;padding:5px 11px;border-radius:999px;background-color:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.28);color:#FFFFFF;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">
                      Dogollab &middot; Workspace Invite
                    </span>
                  </td>
                </tr>
                <tr>
                  <td style="padding-top:16px;">
                    <h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:30px;font-weight:400;line-height:1.18;letter-spacing:-0.02em;color:#FFFFFF;">
                      You&rsquo;re invited to <span style="font-style:italic;">write together.</span>
                    </h1>
                  </td>
                </tr>
                <tr>
                  <td style="padding-top:10px;">
                    <p style="margin:0;font-size:14px;line-height:1.55;color:rgba(255,255,255,0.9);">
                      <strong style="color:#FFFFFF;">${safeInviter}</strong> shared a live document with you.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Card Body -->
          <tr>
            <td style="padding:28px 32px 30px;">

              <!-- Inviter Row -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:20px;">
                <tr>
                  <td valign="middle" style="width:44px;">
                    <div style="width:40px;height:40px;line-height:40px;text-align:center;border-radius:999px;background-color:#EEF2FF;border:1px solid #C7D2FE;color:#625efd;font-size:13px;font-weight:700;">
                      ${safeInitials}
                    </div>
                  </td>
                  <td valign="middle" style="padding-left:10px;">
                    <p style="margin:0;font-size:14px;font-weight:600;color:#0E152B;">
                      ${safeInviter}
                    </p>
                    <p style="margin:2px 0 0;font-size:12px;color:#5B6275;">
                      ${safeInviterEmail}
                    </p>
                  </td>
                  <td valign="middle" align="right">
                    <span style="display:inline-block;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:600;${badgeColors}">
                      ${roleBadge}
                    </span>
                  </td>
                </tr>
              </table>

              <!-- Stylized Mini-Document Preview -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F7F8FC;border:1px solid #E3E6F0;border-radius:14px;padding:16px;margin-bottom:22px;">
                <tr>
                  <td>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#FFFFFF;border:1px solid #E3E6F0;border-radius:10px;padding:16px 18px;">
                      <tr>
                        <td>
                          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                            <tr>
                              <td>
                                <span style="display:inline-block;font-size:10px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#625efd;">
                                  Shared Document
                                </span>
                              </td>
                              <td align="right">
                                <span style="display:inline-block;padding:2px 8px;border-radius:999px;background-color:#ECFDF5;color:#047857;font-size:10px;font-weight:600;">
                                  &bull; Live Sync Ready
                                </span>
                              </td>
                            </tr>
                          </table>
                          <h2 style="margin:8px 0 12px;font-size:18px;font-weight:700;line-height:1.3;color:#0E152B;">
                            ${safeTitle}
                          </h2>
                          <!-- Clean decorative prose bars -->
                          <div style="height:7px;width:78%;background-color:#E5E7EB;border-radius:999px;margin-bottom:7px;"></div>
                          <div style="height:7px;width:54%;background-color:#E0E7FF;border-radius:999px;"></div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Role Capabilities -->
              <p style="margin:0 0 8px;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#5B6275;">
                With ${roleBadge} access you can
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:26px;">
                ${capabilityRows}
              </table>

              <!-- CTA Button -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom:24px;">
                <tr>
                  <td align="left">
                    <a href="${safeUrl}" style="display:inline-block;background-color:#625efd;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:13px 24px;border-radius:11px;box-shadow:0 8px 20px -6px rgba(98,94,253,0.45);">
                      Open &ldquo;${safeShortTitle}&rdquo; &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Link & Account Tip -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #F1F5F9;padding-top:18px;">
                <tr>
                  <td>
                    <p style="margin:0 0 6px;font-size:12px;line-height:1.55;color:#5B6275;">
                      Sign in with <strong style="color:#0E152B;">${safeRecipientEmail}</strong> to jump straight in.
                    </p>
                    <p style="margin:0;font-size:11px;line-height:1.5;color:#64748B;word-break:break-all;">
                      Direct link: <a href="${safeUrl}" style="color:#625efd;text-decoration:underline;">${safeUrl}</a>
                    </p>
                  </td>
                </tr>
              </table>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#F7F8FC;border-top:1px solid #E3E6F0;padding:14px 32px;text-align:center;">
              <p style="margin:0;font-size:11px;color:#5B6275;">
                Sent via <strong style="color:#0E152B;">Dogollab</strong> &middot; Write together, without the noise.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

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
