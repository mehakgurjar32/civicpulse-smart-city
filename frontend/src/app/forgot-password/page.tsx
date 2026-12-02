"use client";

import React, { useState } from "react";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { ErrorBanner, SuccessBanner } from "@/components/UiStates";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [demoToken, setDemoToken] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setDemoToken(null);
    setLoading(true);
    try {
      const res = await api.forgotPassword(email.trim());
      setMessage(res.message);
      if (res.demoResetToken) setDemoToken(res.demoResetToken);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to submit password reset request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[72vh] max-w-lg items-center justify-center px-4 py-12">
      <div className="aurora-card w-full p-7 sm:p-9">
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-aurora-primary"
          style={{ backgroundColor: "var(--tint-peach)" }}
        >
          <KeyRound className="h-3.5 w-3.5" />
          Account Recovery
        </span>
        <h1 className="mt-3 text-2xl font-bold text-aurora-text">Forgot Password</h1>
        <p className="mt-1 text-sm text-aurora-muted">
          Enter your email address to generate a time-limited reset token (30 minute expiry).
        </p>

        {error && <div className="mt-4"><ErrorBanner message={error} /></div>}
        {message && <div className="mt-4"><SuccessBanner message={message} /></div>}

        {demoToken && (
          <div className="mt-4 rounded-2xl border p-4 text-xs" style={{ backgroundColor: "var(--tint-butter)" }}>
            <p className="font-semibold text-aurora-text">DEMO MODE Reset Token:</p>
            <code className="mt-1 block break-all rounded bg-white/70 p-2 text-slate-800">{demoToken}</code>
            <Link
              href={`/reset-password?token=${encodeURIComponent(demoToken)}`}
              className="mt-2 inline-block font-semibold text-aurora-primary underline"
            >
              Proceed to Reset Password →
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="fp-email" className="mb-1.5 block text-sm font-medium text-aurora-text">
              Email Address
            </label>
            <input
              id="fp-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="citizen@civicpulse.demo"
              className="w-full rounded-xl border bg-transparent px-4 py-2.5 text-sm text-aurora-text outline-none focus:ring-2 focus:ring-aurora-primary"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="min-h-[44px] w-full rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
            style={{ backgroundColor: "var(--accent-primary)" }}
          >
            {loading ? "Requesting..." : "Send Reset Instructions"}
          </button>
        </form>

        <div className="mt-5 flex justify-between text-xs text-aurora-muted">
          <Link href="/login" className="hover:text-aurora-primary">← Back to Sign In</Link>
          <Link href="/reset-password" className="hover:text-aurora-primary">Have a token?</Link>
        </div>
      </div>
    </div>
  );
}
