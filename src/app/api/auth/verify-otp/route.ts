import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifySignupOtp, OtpError } from "@/lib/otp";

const verifyOtpSchema = z.object({
  email: z.string().email("Invalid email address"),
  code: z.string().min(6).max(6),
  purpose: z.literal("signup").optional().default("signup"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }

    await verifySignupOtp(parsed.data.email, parsed.data.code);
    return NextResponse.json({ success: true, message: "Email verified" });
  } catch (err: any) {
    if (err instanceof OtpError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Verify OTP error:", err);
    return NextResponse.json({ error: "Could not verify the code" }, { status: 500 });
  }
}
