// Outgoing email for FishMap (OTP mails, etc.).
// Provider is picked from env, in this order:
//   1. Resend  — RESEND_API_KEY set (HTTP API, no SDK needed)
//   2. SMTP    — SMTP_HOST set (nodemailer; GoViralHost mailbox, Gmail, ...)
// If neither is configured, sendEmail throws EmailNotConfigured and the
// caller must answer 503 — never silently pretend the mail went out.

export class EmailNotConfigured extends Error {
  constructor() {
    super("Email service is not configured");
    this.name = "EmailNotConfigured";
  }
}

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html: string;
}

function getFrom(): string {
  return (
    process.env.EMAIL_FROM ||
    process.env.SMTP_FROM ||
    "FishMap <fishmap@bagdeenterprises.in>"
  );
}

async function sendViaResend(input: SendEmailInput): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY!;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: getFrom(),
      to: [input.to],
      subject: input.subject,
      text: input.text,
      html: input.html,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Resend rejected the email (${res.status}): ${detail.slice(0, 200)}`);
  }
}

async function sendViaSmtp(input: SendEmailInput): Promise<void> {
  // Imported lazily so installs without nodemailer still run the Resend path.
  const nodemailer = (await import("nodemailer")).default;
  const port = Number(process.env.SMTP_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE
      ? process.env.SMTP_SECURE === "true"
      : port === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS || "" }
      : undefined,
  });
  await transporter.sendMail({
    from: getFrom(),
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
  });
}

export async function sendEmail(input: SendEmailInput): Promise<void> {
  if (process.env.RESEND_API_KEY) {
    await sendViaResend(input);
    return;
  }
  if (process.env.SMTP_HOST) {
    await sendViaSmtp(input);
    return;
  }
  throw new EmailNotConfigured();
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST);
}
