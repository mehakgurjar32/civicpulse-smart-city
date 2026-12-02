"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Filter, MapPin, PlusCircle } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { CATEGORIES, NEIGHBORHOODS, STATUSES, type PublicMapIssueDto } from "@/lib/types";
import { LeafletMap } from "@/components/LeafletMap";
import { DemoDataBanner, EmptyState, ErrorBanner, PriorityBadge, SkeletonCard, StatusBadge } from "@/components/UiStates";

export default function CommunityMapPage() {
  const [issues, setIssues] = useState<PublicMapIssueDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [days, setDays] = useState("90");

  const loadIssues = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.listPublicMapIssues({
        category: category || undefined,
        status: status || undefined,
        neighborhood: neighborhood || undefined,
        days: days ? Number(days) : undefined
      });
      setIssues(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load community map issues.");
    } finally {
      setLoading(false);
    }
  }, [category, status, neighborhood, days]);

  useEffect(() => {
    loadIssues();
  }, [loadIssues]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-aurora-primary"
            style={{ backgroundColor: "var(--tint-sky)" }}
          >
            <MapPin className="h-3.5 w-3.5" />
            Gurugram Live Issue Tracker
          </span>
          <h1 className="mt-2 text-2xl font-bold text-aurora-text sm:text-3xl">
            Community Civic Issue Map
          </h1>
          <p className="mt-1 text-sm text-aurora-muted">
            Explore active and resolved civic reports across Gurugram sectors in real time.
          </p>
        </div>

        <Link
          href="/citizen/report"
          className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-2xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm"
          style={{ backgroundColor: "var(--accent-primary)" }}
        >
          <PlusCircle className="h-4 w-4" />
          Report an Issue
        </Link>
      </div>

      {issues.some((i) => i.isDemoData) && (
        <DemoDataBanner label="Map markers include synthetic DEMO DATA alongside newly submitted citizen complaints." />
      )}

      {/* Filters */}
      <div className="aurora-card p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-aurora-primary">
          <Filter className="h-3.5 w-3.5" />
          Filter Issues
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border px-3.5 py-2.5 text-sm text-aurora-text"
            style={{ backgroundColor: "var(--bg-card)" }}
          >
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border px-3.5 py-2.5 text-sm text-aurora-text"
            style={{ backgroundColor: "var(--bg-card)" }}
          >
            <option value="">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            aria-label="Filter by neighborhood"
            value={neighborhood}
            onChange={(e) => setNeighborhood(e.target.value)}
            className="rounded-xl border px-3.5 py-2.5 text-sm text-aurora-text"
            style={{ backgroundColor: "var(--bg-card)" }}
          >
            <option value="">All Neighborhoods</option>
            {NEIGHBORHOODS.map((nb) => (
              <option key={nb} value={nb}>{nb}</option>
            ))}
          </select>

          <select
            aria-label="Filter by time period"
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className="rounded-xl border px-3.5 py-2.5 text-sm text-aurora-text"
            style={{ backgroundColor: "var(--bg-card)" }}
          >
            <option value="7">Last 7 Days</option>
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
            <option value="180">Last 6 Months</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadIssues} />}

      {loading ? (
        <SkeletonCard className="h-[460px]" />
      ) : issues.length === 0 ? (
        <EmptyState
          title="No civic issues match your filters"
          description="Try clearing the category or status filter, or expand the date window."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="aurora-card p-3 lg:col-span-8">
            <LeafletMap markers={issues} heightClass="h-[480px]" />
            <div className="mt-3 flex flex-wrap items-center gap-4 px-2 text-xs text-aurora-muted">
              <span className="font-semibold text-aurora-text">Legend:</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#D4A017]" /> Pending</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#8B83C9]" /> Under Review</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#4169A1]" /> Assigned</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#D97B48]" /> In Progress</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#3B9B78]" /> Resolved</span>
            </div>
          </div>

          <div className="space-y-3 lg:col-span-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-bold uppercase tracking-wider text-aurora-text">
                Recent Reports ({issues.length})
              </h2>
            </div>
            <div className="max-h-[500px] space-y-3 overflow-y-auto pr-1">
              {issues.slice(0, 25).map((item) => (
                <div key={item.id} className="aurora-card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-aurora-primary">{item.trackingCode}</span>
                    <StatusBadge status={item.status} />
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-aurora-text">{item.title}</h3>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-aurora-muted">
                    <span>{item.category}</span>
                    <span>·</span>
                    <span>{item.neighborhood || "Urban Area"}</span>
                    <PriorityBadge priority={item.priority} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
