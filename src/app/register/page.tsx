"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import FishMapLogo from "@/components/FishMapLogo";
import {
  Compass,
  Lock,
  User,
  Mail,
  MapPin,
  ArrowRight,
  Loader2,
  AlertCircle,
  MailCheck,
  RotateCcw,
} from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [location, setLocation] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Email OTP step (signup verification)
  const [step, setStep] = useState<"details" | "otp">("details");
  const [otp, setOtp] = useState("");
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpSending(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not send the verification code");
      }

      setStep("otp");
      setCooldown(60);
    } catch (err: any) {
      setError(err.message || "Could not send the verification code");
    } finally {
      setOtpSending(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0) return;
    setOtpSending(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not resend the code");
      }

      setCooldown(60);
    } catch (err: any) {
      setError(err.message || "Could not resend the code");
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtpAndRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpVerifying(true);
    setError(null);

    try {
      const verifyRes = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code: otp }),
      });

      const verifyData = await verifyRes.json();
      if (!verifyRes.ok) {
        throw new Error(verifyData.error || "Could not verify the code");
      }

      await handleRegister();
    } catch (err: any) {
      setError(err.message || "Could not verify the code");
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleRegister = async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          email: email.trim(),
          fullName: fullName.trim(),
          password,
          location: location.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Registration failed");
      }

      router.push("/");
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Failed to register account");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      <div className="absolute top-1/4 -right-32 w-96 h-96 bg-teal-700/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md bg-white/90 border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-lg relative z-10 flex flex-col gap-6">
        <div className="flex flex-col items-center text-center gap-2">
          <Link href="/" className="inline-block hover:opacity-95 transition-opacity">
            <FishMapLogo size="lg" priority={true} withContainer={false} />
          </Link>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
            Join FishMap India
          </h1>
          <p className="text-xs text-slate-500">
            {step === "details"
              ? "Create your account to start mapping Indian fishing locations and tracking species."
              : `We sent a 6-digit verification code to ${email}. It expires in 10 minutes.`}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step === "details" ? (
          <form onSubmit={handleSendOtp} className="flex flex-col gap-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Full Name *</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Vikram Sen"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-900 placeholder-slate-500 focus:outline-none focus:border-teal-300"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-600 mb-1">Username *</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <span className="text-xs font-bold text-slate-500">@</span>
                </div>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="vikram_angler"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-900 placeholder-slate-500 focus:outline-none focus:border-teal-300"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-600 mb-1">Email Address *</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="angler@example.com"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-900 placeholder-slate-500 focus:outline-none focus:border-teal-300"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-600 mb-1">Password *</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-900 placeholder-slate-500 focus:outline-none focus:border-teal-300"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-600 mb-1">Location (State / City)</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <MapPin className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Balaghat, Madhya Pradesh"
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-900 placeholder-slate-500 focus:outline-none focus:border-teal-300"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={otpSending}
              className="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs shadow-lg flex items-center justify-center gap-1.5 transition-all mt-2"
            >
              {otpSending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <MailCheck className="w-4 h-4" />
                  <span>Send OTP</span>
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtpAndRegister} className="flex flex-col gap-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Verification Code *</label>
              <input
                type="text"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="••••••"
                className="w-full py-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-teal-300 text-center text-2xl font-extrabold tracking-[0.5em]"
              />
            </div>

            <button
              type="submit"
              disabled={otpVerifying || loading || otp.length !== 6}
              className="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs shadow-lg flex items-center justify-center gap-1.5 transition-all mt-2 disabled:opacity-50"
            >
              {otpVerifying || loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <span>Verify &amp; Create Account</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={cooldown > 0 || otpSending}
                className="font-bold text-teal-600 hover:text-teal-700 flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {cooldown > 0 ? `Resend OTP in ${cooldown}s` : "Resend OTP"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep("details");
                  setError(null);
                }}
                className="font-semibold text-slate-500 hover:text-slate-700"
              >
                Change email
              </button>
            </div>
          </form>
        )}

        <div className="text-center text-xs text-slate-500">
          Already registered?{" "}
          <Link
            href="/login"
            className="font-bold text-teal-600 hover:text-teal-700 underline underline-offset-2 ml-1"
          >
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
