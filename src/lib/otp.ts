// Email OTP codes for signup verification.
// Codes are 6 digits, stored only as SHA-256 hashes, valid 10 minutes,
// max 5 verification attempts, single-use. A verified code stays valid for
// registration for 15 minutes after verification.

import { createHash, randomInt } from "crypto";
import { query } from "@/lib/db";
import { sendEmail, EmailNotConfigured } from "@/lib/email";

export const OTP_EXPIRY_MINUTES = 10;
export const OTP_VERIFIED_VALID_MINUTES = 15;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;
export const OTP_HOURLY_LIMIT = 5;

export class OtpError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "OtpError";
    this.status = status;
  }
}

function hashCode(code: string): string {
  return createHash("sha256").update(code).digest("hex");
}

function newId(): string {
  return `otp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function otpEmailHtml(code: string): string {
  return `<!DOCTYPE html><html><body style="font-family:Arial,sans-serif;color:#0f172a;max-width:480px;margin:0 auto;padding:24px;">
<h2 style="color:#0f766e;margin:0 0 8px;">Your FishMap verification code</h2>
<p style="font-size:14px;line-height:1.6;">Use this code to verify your email and finish creating your FishMap account:</p>
<p style="font-size:32px;font-weight:800;letter-spacing:8px;color:#0f766e;text-align:center;background:#f1f5f9;border-radius:12px;padding:16px 8px;margin:16px 0;">${code}</p>
<p style="font-size:13px;color:#64748b;line-height:1.6;">This code expires in ${OTP_EXPIRY_MINUTES} minutes. If you did not request it, please ignore this email.</p>
<p style="font-size:13px;color:#64748b;">— Team FishMap<br>FishMap India · Developed by BlockGenius Technology</p>
</body></html>`;
}

export async function requestSignupOtp(rawEmail: string): Promise<void> {
  const email = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new OtpError("Invalid email address", 400);
  }

  // Email already registered? Return success without sending a code, so the
  // response never reveals whether an email has an account. The user should
  // sign in instead (the register page points them to login).
  const existing = await query("SELECT id FROM users WHERE LOWER(email) = LOWER($1)", [email]);
  if (existing.rows.length > 0) {
    return;
  }

  // Resend cooldown: one code per minute per email.
  const recent = await query(
    "SELECT id FROM email_otps WHERE email = $1 AND purpose = 'signup' AND verified_at IS NULL AND expires_at > NOW() AND created_at > NOW() - INTERVAL '60 seconds' ORDER BY created_at DESC LIMIT 1",
    [email]
  );
  if (recent.rows.length > 0) {
    throw new OtpError(`Please wait ${OTP_RESEND_COOLDOWN_SECONDS} seconds before requesting a new code`, 429);
  }

  // Hourly abuse cap.
  const hourly = await query(
    "SELECT COUNT(*) AS n FROM email_otps WHERE email = $1 AND purpose = 'signup' AND created_at > NOW() - INTERVAL '1 hour'",
    [email]
  );
  if (Number(hourly.rows[0]?.n || 0) >= OTP_HOURLY_LIMIT) {
    throw new OtpError("Too many codes requested. Please try again in an hour", 429);
  }

  const code = String(randomInt(100000, 1000000));
  const codeHash = hashCode(code);

  // Invalidate any older pending codes for this email.
  await query(
    "DELETE FROM email_otps WHERE email = $1 AND purpose = 'signup' AND verified_at IS NULL",
    [email]
  );
  await query(
    `INSERT INTO email_otps (id, email, code_hash, purpose, expires_at)
     VALUES ($1, $2, $3, 'signup', NOW() + INTERVAL '${OTP_EXPIRY_MINUTES} minutes')`,
    [newId(), email, codeHash]
  );

  try {
    await sendEmail({
      to: email,
      subject: `Your FishMap verification code is ${code}`,
      text: `Your FishMap verification code is ${code}. It expires in ${OTP_EXPIRY_MINUTES} minutes. If you did not request it, please ignore this email.`,
      html: otpEmailHtml(code),
    });
  } catch (err) {
    // Do not leave a code the user can never receive.
    await query("DELETE FROM email_otps WHERE email = $1 AND purpose = 'signup' AND code_hash = $2", [
      email,
      codeHash,
    ]);
    if (err instanceof EmailNotConfigured) {
      throw new OtpError("Email service is not configured yet. Please contact support", 503);
    }
    throw new OtpError("Could not send the verification email. Please try again", 502);
  }
}

export async function verifySignupOtp(rawEmail: string, code: string): Promise<void> {
  const email = rawEmail.trim().toLowerCase();
  const clean = String(code || "").replace(/\D/g, "");
  if (clean.length !== 6) {
    throw new OtpError("Enter the 6-digit code", 400);
  }

  const found = await query(
    `SELECT id, code_hash, attempts FROM email_otps
     WHERE email = $1 AND purpose = 'signup' AND verified_at IS NULL AND expires_at > NOW()
     ORDER BY created_at DESC LIMIT 1`,
    [email]
  );
  if (found.rows.length === 0) {
    throw new OtpError("Code expired or not found. Please request a new code", 400);
  }

  const row = found.rows[0];
  if (Number(row.attempts) >= OTP_MAX_ATTEMPTS) {
    await query("DELETE FROM email_otps WHERE id = $1", [row.id]);
    throw new OtpError("Too many wrong attempts. Please request a new code", 429);
  }

  if (hashCode(clean) !== row.code_hash) {
    const remaining = OTP_MAX_ATTEMPTS - Number(row.attempts) - 1;
    await query("UPDATE email_otps SET attempts = attempts + 1 WHERE id = $1", [row.id]);
    throw new OtpError(
      remaining > 0
        ? `Wrong code. ${remaining} attempt${remaining === 1 ? "" : "s"} left`
        : "Wrong code. Please request a new code",
      400
    );
  }

  await query("UPDATE email_otps SET verified_at = NOW(), attempts = attempts + 1 WHERE id = $1", [
    row.id,
  ]);
}

// True when this email passed OTP verification recently (for registration).
export async function isEmailVerifiedForSignup(rawEmail: string): Promise<boolean> {
  const email = rawEmail.trim().toLowerCase();
  const found = await query(
    `SELECT id FROM email_otps
     WHERE email = $1 AND purpose = 'signup' AND verified_at IS NOT NULL
       AND verified_at > NOW() - INTERVAL '${OTP_VERIFIED_VALID_MINUTES} minutes'
     ORDER BY verified_at DESC LIMIT 1`,
    [email]
  );
  return found.rows.length > 0;
}

// Consume the verified code after a successful registration (single-use).
export async function consumeVerifiedSignupOtp(rawEmail: string): Promise<void> {
  const email = rawEmail.trim().toLowerCase();
  await query(
    "DELETE FROM email_otps WHERE email = $1 AND purpose = 'signup' AND verified_at IS NOT NULL",
    [email]
  );
}
