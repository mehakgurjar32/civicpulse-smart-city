"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, User } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { NEIGHBORHOODS } from "@/lib/types";
import { ErrorBanner, SkeletonCard, SuccessBanner } from "@/components/UiStates";

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: authLoading, refreshUser } = useAuth();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone || "");
      setNeighborhood(user.neighborhood || NEIGHBORHOODS[0]);
    }
  }, [authLoading, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      await api.updateProfile({
        fullName: fullName.trim(),
        phone: phone.trim() || undefined,
        neighborhood: neighborhood || undefined
      });
      await refreshUser();
      setSuccess("Profile updated successfully.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to update profile.");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || !user) {
    return <div className="mx-auto max-w-2xl px-4 py-10"><SkeletonCard className="h-72" /></div>;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-8 sm:px-6">
      <div className="aurora-card p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span
            className="flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{ backgroundColor: "var(--tint-lavender)" }}
          >
            <User className="h-6 w-6 text-aurora-primary" />
          </span>
          <div>
            <h1 className="text-2xl font-bold text-aurora-text">Account Profile</h1>
            <p className="text-xs text-aurora-muted">
              {user.email} · Role: <strong className="uppercase">{user.role}</strong>
              {user.departmentName && <> · {user.departmentName}</>}
            </p>
          </div>
        </div>

        {error && <div className="mt-4"><ErrorBanner message={error} /></div>}
        {success && <div className="mt-4"><SuccessBanner message={success} /></div>}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="prof-name" className="mb-1.5 block text-sm font-medium text-aurora-text">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border bg-transparent px-4 py-2.5 text-sm text-aurora-text outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-phone" className="mb-1.5 block text-sm font-medium text-aurora-text">
                Phone
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border bg-transparent px-4 py-2.5 text-sm text-aurora-text outline-none"
              />
            </div>
            <div>
              <label htmlFor="prof-nb" className="mb-1.5 block text-sm font-medium text-aurora-text">
                Neighborhood
              </label>
              <select
                id="prof-nb"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm text-aurora-text"
                style={{ backgroundColor: "var(--bg-card)" }}
              >
                {NEIGHBORHOODS.map((nb) => <option key={nb} value={nb}>{nb}</option>)}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] rounded-xl px-6 py-2.5 text-sm font-semibold text-white"
            style={{ backgroundColor: "var(--accent-primary)" }}
          >
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>

        <div className="mt-6 flex items-center gap-2 rounded-xl border p-3.5 text-xs text-aurora-muted" style={{ backgroundColor: "var(--bg-main)" }}>
          <ShieldCheck className="h-4 w-4 text-aurora-primary" />
          Your account credentials and contact details are encrypted and securely protected.
        </div>
      </div>
    </div>
  );
}
