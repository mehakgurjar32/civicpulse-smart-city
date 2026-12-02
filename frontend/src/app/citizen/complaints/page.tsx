"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, PlusCircle, Search } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { CATEGORIES, STATUSES, type ComplaintSummaryDto } from "@/lib/types";
import { EmptyState, ErrorBanner, PriorityBadge, SkeletonCard, StatusBadge } from "@/components/UiStates";

export default function CitizenComplaintsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [complaints, setComplaints] = useState<ComplaintSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [authLoading, user, router]);

  const loadComplaints = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.listComplaints({
        search: search.trim() || undefined,
        status: status || undefined,
        category: category || undefined,
        limit: 80
      });
      setComplaints(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load your complaints.");
    } finally {
      setLoading(false);
    }
  }, [user, search, status, category]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  if (authLoading || !user) {
    return <div className="mx-auto max-w-6xl px-4 py-10"><SkeletonCard className="h-64" /></div>;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-aurora-text sm:text-3xl">My Reported Complaints</h1>
          <p className="mt-1 text-sm text-aurora-muted">
            Follow each submission from Pending through Department Assignment and Resolution.
          </p>
        </div>
        <Link
          href="/citizen/report"
          className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-2xl px-5 py-2.5 text-sm font-semibold text-white"
          style={{ backgroundColor: "var(--accent-primary)" }}
        >
          <PlusCircle className="h-4 w-4" />
          Report New Issue
        </Link>
      </div>

      {/* Filters */}
      <div className="aurora-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-aurora-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, title, street..."
            className="w-full rounded-xl border bg-transparent py-2 pl-9 pr-3 text-sm text-aurora-text outline-none"
          />
        </div>
        <select
          aria-label="Filter by status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border px-3 py-2 text-sm text-aurora-text"
          style={{ backgroundColor: "var(--bg-card)" }}
        >
          <option value="">All Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border px-3 py-2 text-sm text-aurora-text"
          style={{ backgroundColor: "var(--bg-card)" }}
        >
          <option value="">All Categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadComplaints} />}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} className="h-28" />)}
        </div>
      ) : complaints.length === 0 ? (
        <EmptyState
          title="No matching complaints found"
          description="Adjust your search or status filter, or submit a new civic issue report."
        />
      ) : (
        <div className="space-y-3">
          {complaints.map((c) => (
            <Link
              key={c.id}
              href={`/citizen/complaints/${c.id}`}
              className="aurora-card aurora-card-hover flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-aurora-primary">{c.trackingCode}</span>
                  <StatusBadge status={c.status} />
                  <PriorityBadge priority={c.priority} />
                  {c.departmentName && (
                    <span className="rounded-full px-2.5 py-0.5 text-xs font-medium" style={{ backgroundColor: "var(--tint-lavender)" }}>
                      {c.departmentName}
                    </span>
                  )}
                </div>
                <h2 className="text-base font-bold text-aurora-text">{c.title}</h2>
                <p className="text-xs text-aurora-muted">
                  {c.category} · {c.addressText} · Submitted {new Date(c.submittedAt).toLocaleDateString()}
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-aurora-primary">
                View Timeline <ArrowRight className="h-4 w-4" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
