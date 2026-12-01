import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requestSignupOtp, OtpError } from "@/lib/otp";

const sendOtpSchema = z.object({
  email: z.string().email("Invalid email address"),
  purpose: z.literal("signup").optional().default("signup"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = sendOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    await requestSignupOtp(parsed.data.email);
    return NextResponse.json({ success: true, message: "Verification code sent" });
  } catch (err: any) {
    if (err instanceof OtpError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Send OTP error:", err);
    return NextResponse.json({ error: "Could not send the verification code" }, { status: 500 });
  }
}
