"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { ErrorBanner, SuccessBanner } from "@/components/UiStates";

function ResetPasswordForm() {
  const params = useSearchParams();
  const [token, setToken] = useState(params.get("token") || "");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const res = await api.resetPassword({ token: token.trim(), newPassword });
      setSuccess(res.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not reset password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="aurora-card w-full p-7 sm:p-9">
      <span
        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-aurora-primary"
        style={{ backgroundColor: "var(--tint-mint)" }}
      >
        <ShieldCheck className="h-3.5 w-3.5" />
        Set New Password
      </span>
      <h1 className="mt-3 text-2xl font-bold text-aurora-text">Reset Password</h1>
      <p className="mt-1 text-sm text-aurora-muted">
        Paste your single-use reset token and choose a strong password.
      </p>

      {error && <div className="mt-4"><ErrorBanner message={error} /></div>}
      {success && (
        <div className="mt-4 space-y-3">
          <SuccessBanner message={success} />
          <Link
            href="/login"
            className="inline-flex rounded-xl px-4 py-2 text-sm font-semibold text-white"
            style={{ backgroundColor: "var(--accent-primary)" }}
          >
            Sign In Now
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="rp-token" className="mb-1.5 block text-sm font-medium text-aurora-text">
            Reset Token
          </label>
          <input
            id="rp-token"
            type="text"
            required
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="Paste reset token"
            className="w-full rounded-xl border bg-transparent px-4 py-2.5 text-sm text-aurora-text outline-none focus:ring-2 focus:ring-aurora-primary"
          />
        </div>
        <div>
          <label htmlFor="rp-pw" className="mb-1.5 block text-sm font-medium text-aurora-text">
            New Password
          </label>
          <input
            id="rp-pw"
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Min 8 chars, upper, lower & number"
            className="w-full rounded-xl border bg-transparent px-4 py-2.5 text-sm text-aurora-text outline-none focus:ring-2 focus:ring-aurora-primary"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="min-h-[44px] w-full rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
          style={{ backgroundColor: "var(--accent-primary)" }}
        >
          {loading ? "Updating..." : "Update Password"}
        </button>
      </form>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="mx-auto flex min-h-[72vh] max-w-lg items-center justify-center px-4 py-12">
      <Suspense fallback={<div className="aurora-card h-72 w-full animate-pulse p-8" />}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
