"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, LogIn, Mail, Sparkles } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/components/AuthProvider";
import { ErrorBanner } from "@/components/UiStates";

export default function LoginPage() {
  const router = useRouter();
  const { loginWithResponse } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const resp = await api.login({ email: email.trim(), password });
      loginWithResponse(resp.user, resp.token);
      if (resp.user.role === "officer" || resp.user.role === "admin") {
        router.push("/admin");
      } else {
        router.push("/citizen");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to sign in right now.");
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail: string, demoPw: string) => {
    setEmail(demoEmail);
    setPassword(demoPw);
    setError(null);
  };

  return (
    <div className="mx-auto flex min-h-[78vh] max-w-5xl items-center justify-center px-4 py-12 sm:px-6">
      <div className="grid w-full grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="aurora-card p-7 sm:p-9 lg:col-span-7">
          <div className="mb-6">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-aurora-primary"
              style={{ backgroundColor: "var(--tint-sky)" }}
            >
              <LogIn className="h-3.5 w-3.5" />
              Secure Account Access
            </span>
            <h1 className="mt-3 text-2xl font-bold text-aurora-text sm:text-3xl">
              Welcome back to CivicPulse
            </h1>
            <p className="mt-1 text-sm text-aurora-muted">
              Sign in to report civic issues, track resolutions, or manage municipal operations.
            </p>
          </div>

          {error && (
            <div className="mb-5">
              <ErrorBanner message={error} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-aurora-text">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-aurora-muted" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border bg-transparent py-2.5 pl-10 pr-4 text-sm text-aurora-text outline-none focus:ring-2 focus:ring-aurora-primary"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="login-password" className="block text-sm font-medium text-aurora-text">
                  Password
                </label>
                <Link href="/forgot-password" className="text-xs font-semibold text-aurora-primary hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-aurora-muted" />
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border bg-transparent py-2.5 pl-10 pr-4 text-sm text-aurora-text outline-none focus:ring-2 focus:ring-aurora-primary"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
              style={{ backgroundColor: "var(--accent-primary)" }}
            >
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-aurora-muted">
            New resident?{" "}
            <Link href="/register" className="font-semibold text-aurora-primary hover:underline">
              Create a Citizen Account
            </Link>
          </p>
        </div>

        {/* Demo Quick-Fill Panel */}
        <div
          className="aurora-card flex flex-col justify-between p-7 lg:col-span-5"
          style={{ backgroundColor: "var(--tint-lavender)" }}
        >
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-aurora-primary" style={{ backgroundColor: "var(--bg-card)" }}>
              <Sparkles className="h-3.5 w-3.5" />
              DEMO DATA Credentials
            </div>
            <h2 className="mt-3 text-lg font-bold text-aurora-text">
              Explore Role Experiences
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-aurora-text/80">
              Select a demonstration account below to explore resident reporting, field officer
              triage, or municipal operations in Gurugram.
            </p>

            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={() => fillDemo("citizen@civicpulse.demo", "CitizenDemo!2026")}
                className="w-full rounded-2xl border p-3.5 text-left transition hover:-translate-y-0.5"
                style={{ backgroundColor: "var(--bg-card)" }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-aurora-text">Resident (Ananya Sharma)</span>
                  <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: "var(--tint-mint)" }}>
                    Citizen
                  </span>
                </div>
                <p className="mt-1 text-xs text-aurora-muted">citizen@civicpulse.demo · Sector 14</p>
              </button>

              <button
                type="button"
                onClick={() => fillDemo("officer@civicpulse.demo", "OfficerDemo!2026")}
                className="w-full rounded-2xl border p-3.5 text-left transition hover:-translate-y-0.5"
                style={{ backgroundColor: "var(--bg-card)" }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-aurora-text">Municipal Officer (Neha Verma)</span>
                  <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: "var(--tint-sky)" }}>
                    Officer
                  </span>
                </div>
                <p className="mt-1 text-xs text-aurora-muted">officer@civicpulse.demo · Road Maintenance</p>
              </button>

              <button
                type="button"
                onClick={() => fillDemo("admin@civicpulse.demo", "AdminDemo!2026")}
                className="w-full rounded-2xl border p-3.5 text-left transition hover:-translate-y-0.5"
                style={{ backgroundColor: "var(--bg-card)" }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-aurora-text">Administrator (Meera Nair)</span>
                  <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: "var(--tint-peach)" }}>
                    Admin
                  </span>
                </div>
                <p className="mt-1 text-xs text-aurora-muted">admin@civicpulse.demo · City Operations</p>
              </button>
            </div>
          </div>

          <p className="mt-6 text-[11px] text-aurora-text/75">
            Role permissions are enforced automatically for every account.
          </p>
        </div>
      </div>
    </div>
  );
}
