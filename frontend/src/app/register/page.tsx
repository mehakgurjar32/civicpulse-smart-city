"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { NEIGHBORHOODS } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { ErrorBanner } from "@/components/UiStates";

export default function RegisterPage() {
  const router = useRouter();
  const { loginWithResponse } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [neighborhood, setNeighborhood] = useState<string>(NEIGHBORHOODS[0]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (fullName.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Password must be at least 8 characters and include uppercase, lowercase, and a number.");
      return;
    }

    setSubmitting(true);
    try {
      const resp = await api.register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
        neighborhood
      });
      loginWithResponse(resp.user, resp.token);
      router.push("/citizen");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not complete registration.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[78vh] max-w-xl items-center justify-center px-4 py-12 sm:px-6">
      <div className="aurora-card w-full p-7 sm:p-9">
        <div className="mb-6">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-aurora-primary"
            style={{ backgroundColor: "var(--tint-mint)" }}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Citizen Registration
          </span>
          <h1 className="mt-3 text-2xl font-bold text-aurora-text sm:text-3xl">
            Join CivicPulse
          </h1>
          <p className="mt-1 text-sm text-aurora-muted">
            Create your resident account to report neighborhood issues and follow progress.
          </p>
        </div>

        {error && (
          <div className="mb-5">
            <ErrorBanner message={error} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="mb-1.5 block text-sm font-medium text-aurora-text">
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              maxLength={120}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Arjun Mehta"
              className="w-full rounded-xl border bg-transparent px-4 py-2.5 text-sm text-aurora-text outline-none focus:ring-2 focus:ring-aurora-primary"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-sm font-medium text-aurora-text">
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="arjun.mehta@example.com"
              className="w-full rounded-xl border bg-transparent px-4 py-2.5 text-sm text-aurora-text outline-none focus:ring-2 focus:ring-aurora-primary"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-phone" className="mb-1.5 block text-sm font-medium text-aurora-text">
                Phone (optional)
              </label>
              <input
                id="reg-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91-98100-00100"
                className="w-full rounded-xl border bg-transparent px-4 py-2.5 text-sm text-aurora-text outline-none focus:ring-2 focus:ring-aurora-primary"
              />
            </div>

            <div>
              <label htmlFor="reg-nb" className="mb-1.5 block text-sm font-medium text-aurora-text">
                Neighborhood
              </label>
              <select
                id="reg-nb"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm text-aurora-text outline-none focus:ring-2 focus:ring-aurora-primary"
                style={{ backgroundColor: "var(--bg-card)" }}
              >
                {NEIGHBORHOODS.map((nb) => (
                  <option key={nb} value={nb}>
                    {nb}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="reg-pw" className="mb-1.5 block text-sm font-medium text-aurora-text">
              Password
            </label>
            <input
              id="reg-pw"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min 8 chars, upper, lower & digit"
              className="w-full rounded-xl border bg-transparent px-4 py-2.5 text-sm text-aurora-text outline-none focus:ring-2 focus:ring-aurora-primary"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[46px] w-full items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
            style={{ backgroundColor: "var(--accent-primary)" }}
          >
            {submitting ? "Creating Account..." : "Create Citizen Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-aurora-muted">
          Already registered?{" "}
          <Link href="/login" className="font-semibold text-aurora-primary hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
