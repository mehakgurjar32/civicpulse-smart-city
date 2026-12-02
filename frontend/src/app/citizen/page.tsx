"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  Megaphone,
  PlusCircle,
  Wrench
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { api, ApiError } from "@/lib/api";
import type { AnnouncementDto, ComplaintSummaryDto, PublicMapIssueDto } from "@/lib/types";
import { EmptyState, ErrorBanner, PriorityBadge, SkeletonCard, StatusBadge } from "@/components/UiStates";

export default function CitizenDashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [complaints, setComplaints] = useState<ComplaintSummaryDto[]>([]);
  const [nearby, setNearby] = useState<PublicMapIssueDto[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    Promise.all([
      api.listComplaints({ limit: 50 }),
      api.listPublicMapIssues({ neighborhood: user.neighborhood || undefined, days: 30 }),
      api.listAnnouncements()
    ])
      .then(([mine, pub, anns]) => {
        if (!active) return;
        setComplaints(mine);
        setNearby(pub.slice(0, 5));
        setAnnouncements(anns);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : "Failed to load citizen portal.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  if (authLoading || !user) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <SkeletonCard className="h-28" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      </div>
    );
  }

  const total = complaints.length;
  const pending = complaints.filter((c) => c.status === "Pending" || c.status === "Under Review").length;
  const inProg = complaints.filter((c) => c.status === "Assigned" || c.status === "In Progress").length;
  const resolved = complaints.filter((c) => c.status === "Resolved").length;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Welcome Banner */}
      <div
        className="aurora-card flex flex-col justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-8"
        style={{
          background: "linear-gradient(135deg, var(--tint-sky) 0%, var(--tint-lavender) 60%, var(--tint-mint) 100%)"
        }}
      >
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-aurora-primary">
            Citizen Portal
          </p>
          <h1 className="mt-1 text-2xl font-bold text-aurora-text sm:text-3xl">
            Welcome back, {user.fullName}
          </h1>
          <p className="mt-1 text-sm text-aurora-text/80">
            Neighborhood: <span className="font-semibold">{user.neighborhood || "Citywide"}</span> ·
            Track your active submissions and neighborhood updates.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/citizen/report"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm"
            style={{ backgroundColor: "var(--accent-primary)" }}
          >
            <PlusCircle className="h-4 w-4" />
            Report an Issue
          </Link>
          <Link
            href="/citizen/complaints"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border px-5 py-2.5 text-sm font-semibold text-aurora-text"
            style={{ backgroundColor: "var(--bg-card)" }}
          >
            Track All Complaints
          </Link>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}

      {/* 4 Coordinated Pastel KPI Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total Complaints" value={total} tint="var(--tint-sky)" icon={FileText} />
        <KpiCard label="Pending Review" value={pending} tint="var(--tint-butter)" icon={Clock} />
        <KpiCard label="In Progress" value={inProg} tint="var(--tint-peach)" icon={Wrench} />
        <KpiCard label="Resolved" value={resolved} tint="var(--tint-mint)" icon={CheckCircle2} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Recent Activity */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-aurora-text">Your Recent Complaints</h2>
            <Link href="/citizen/complaints" className="text-xs font-semibold text-aurora-primary hover:underline">
              View all →
            </Link>
          </div>

          {loading ? (
            <SkeletonCard className="h-64" />
          ) : complaints.length === 0 ? (
            <EmptyState
              title="No complaints submitted yet"
              description="Spot a pothole, broken streetlight, or water leak? Submit your first report in seconds."
              action={
                <Link
                  href="/citizen/report"
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white"
                  style={{ backgroundColor: "var(--accent-primary)" }}
                >
                  <PlusCircle className="h-4 w-4" />
                  Report an Issue
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {complaints.slice(0, 6).map((c) => (
                <Link
                  key={c.id}
                  href={`/citizen/complaints/${c.id}`}
                  className="aurora-card aurora-card-hover block p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-aurora-primary">{c.trackingCode}</span>
                    <div className="flex items-center gap-2">
                      <PriorityBadge priority={c.priority} />
                      <StatusBadge status={c.status} />
                    </div>
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold text-aurora-text">{c.title}</h3>
                  <p className="mt-1 line-clamp-1 text-xs text-aurora-muted">
                    {c.category} · {c.addressText}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Nearby & Civic Announcements */}
        <div className="space-y-6 lg:col-span-5">
          <div className="aurora-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-aurora-text">
                <MapPin className="h-4 w-4 text-aurora-primary" />
                Nearby Civic Issues
              </h2>
              <Link href="/map" className="text-xs font-semibold text-aurora-primary hover:underline">
                Open Map
              </Link>
            </div>
            {nearby.length === 0 ? (
              <p className="text-xs text-aurora-muted">No recent nearby reports.</p>
            ) : (
              <ul className="space-y-2.5">
                {nearby.map((n) => (
                  <li
                    key={n.id}
                    className="flex items-start justify-between gap-2 rounded-xl border p-3"
                    style={{ backgroundColor: "var(--bg-main)" }}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-aurora-text">{n.title}</p>
                      <p className="text-[11px] text-aurora-muted">{n.category} · {n.neighborhood}</p>
                    </div>
                    <StatusBadge status={n.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="aurora-card p-5" style={{ backgroundColor: "var(--tint-lavender)" }}>
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-aurora-text">
              <Megaphone className="h-4 w-4 text-aurora-primary" />
              Civic Announcements
            </h2>
            <div className="space-y-3">
              {announcements.map((a) => (
                <div
                  key={a.id}
                  className="rounded-xl border p-3.5"
                  style={{ backgroundColor: "var(--bg-card)" }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-aurora-primary">{a.severity}</span>
                    {a.neighborhood && (
                      <span className="text-[11px] text-aurora-muted">{a.neighborhood}</span>
                    )}
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-aurora-text">{a.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-aurora-muted">{a.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  tint,
  icon: Icon
}: {
  label: string;
  value: number;
  tint: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="aurora-card aurora-card-hover p-5" style={{ backgroundColor: tint }}>
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-aurora-text/80">{label}</p>
        <span
          className="flex h-9 w-9 items-center justify-center rounded-xl"
          style={{ backgroundColor: "var(--bg-card)" }}
        >
          <Icon className="h-4 w-4 text-aurora-primary" />
        </span>
      </div>
      <p className="mt-3 text-3xl font-extrabold text-aurora-text">{value}</p>
    </div>
  );
}
