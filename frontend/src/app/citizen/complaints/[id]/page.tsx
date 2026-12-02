"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Building2, CheckCircle2, Clock, MapPin } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { STATUSES, type ComplaintDetailDto } from "@/lib/types";
import { LeafletMap } from "@/components/LeafletMap";
import { ErrorBanner, PriorityBadge, SkeletonCard, StatusBadge } from "@/components/UiStates";

export default function ComplaintDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [detail, setDetail] = useState<ComplaintDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user || !params?.id) return;
    setLoading(true);
    api
      .getComplaintDetail(params.id)
      .then((d) => setDetail(d))
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Unable to load complaint details.");
      })
      .finally(() => setLoading(false));
  }, [user, params?.id]);

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10">
        <SkeletonCard className="h-40" />
        <SkeletonCard className="h-72" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-10">
        <ErrorBanner message={error || "Complaint not found."} />
        <Link href="/citizen/complaints" className="inline-flex items-center gap-1.5 text-sm font-semibold text-aurora-primary">
          <ArrowLeft className="h-4 w-4" /> Back to My Complaints
        </Link>
      </div>
    );
  }

  const c = detail.complaint;
  const currentIdx = Math.max(0, STATUSES.indexOf(c.status as (typeof STATUSES)[number]));

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href={user?.role === "citizen" ? "/citizen/complaints" : "/admin"}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-aurora-primary hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> Back to list
      </Link>

      {/* Header Card */}
      <div className="aurora-card p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-xl px-3 py-1 text-xs font-bold text-aurora-primary" style={{ backgroundColor: "var(--tint-sky)" }}>
              {c.trackingCode}
            </span>
            <StatusBadge status={c.status} />
            <PriorityBadge priority={c.priority} />
          </div>
          <span className="text-xs text-aurora-muted">
            Submitted {new Date(c.submittedAt).toLocaleString()}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-bold text-aurora-text sm:text-3xl">{c.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-aurora-muted">{c.description}</p>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border p-3" style={{ backgroundColor: "var(--bg-main)" }}>
            <span className="text-[11px] font-semibold uppercase text-aurora-muted">Category</span>
            <p className="mt-0.5 text-sm font-semibold text-aurora-text">{c.category}</p>
          </div>
          <div className="rounded-xl border p-3" style={{ backgroundColor: "var(--bg-main)" }}>
            <span className="text-[11px] font-semibold uppercase text-aurora-muted">Assigned Department</span>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-aurora-text">
              <Building2 className="h-4 w-4 text-aurora-primary" />
              {c.departmentName || "Awaiting Dispatch"}
            </p>
          </div>
          <div className="rounded-xl border p-3" style={{ backgroundColor: "var(--bg-main)" }}>
            <span className="text-[11px] font-semibold uppercase text-aurora-muted">Location</span>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-aurora-text">
              <MapPin className="h-4 w-4 text-aurora-primary" />
              {c.addressText}
            </p>
          </div>
        </div>

        {/* 5-Stage Progress Stepper */}
        <div className="mt-8">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-aurora-muted">
            Resolution Lifecycle
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {STATUSES.map((st, idx) => {
              const reached = idx <= currentIdx;
              return (
                <div
                  key={st}
                  className="flex items-center gap-2 rounded-xl border p-2.5 text-xs font-semibold"
                  style={{
                    backgroundColor: reached ? "var(--tint-mint)" : "var(--bg-main)",
                    opacity: reached ? 1 : 0.6
                  }}
                >
                  <CheckCircle2 className={`h-4 w-4 shrink-0 ${reached ? "text-emerald-600" : "text-aurora-muted"}`} />
                  <span>{st}</span>
                </div>
              );
            })}
          </div>
        </div>

        {c.resolutionNotes && (
          <div className="mt-6 rounded-2xl border p-4" style={{ backgroundColor: "var(--tint-mint)" }}>
            <p className="text-xs font-bold uppercase tracking-wider text-aurora-text">
              Municipal Resolution Notes
            </p>
            <p className="mt-1 text-sm text-aurora-text">{c.resolutionNotes}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Status History */}
        <div className="aurora-card p-6 lg:col-span-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-aurora-text">
            <Clock className="h-4 w-4 text-aurora-primary" />
            Status History &amp; Officer Updates
          </h2>
          <ol className="space-y-4">
            {detail.history.map((h) => (
              <li key={h.id} className="rounded-xl border p-3.5" style={{ backgroundColor: "var(--bg-main)" }}>
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge status={h.newStatus} />
                  <span className="text-[11px] text-aurora-muted">
                    {new Date(h.changedAt).toLocaleString()}
                  </span>
                </div>
                {h.notes && <p className="mt-2 text-xs text-aurora-text">{h.notes}</p>}
                <p className="mt-1 text-[11px] text-aurora-muted">Updated by {h.changedByName}</p>
              </li>
            ))}
          </ol>

          {detail.images.length > 0 && (
            <div className="mt-6">
              <h3 className="mb-2 text-sm font-bold text-aurora-text">Submitted Evidence Photo</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {detail.images.map((img) => (
                  <img
                    key={img.id}
                    src={img.url}
                    alt={`Evidence photo for ${c.trackingCode}`}
                    className="h-48 w-full rounded-2xl border object-cover"
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Location Map */}
        <div className="aurora-card p-5 lg:col-span-6">
          <h2 className="mb-3 text-base font-bold text-aurora-text">Reported Coordinates</h2>
          <LeafletMap
            center={[c.latitude, c.longitude]}
            zoom={15}
            markers={[
              {
                id: c.id,
                trackingCode: c.trackingCode,
                title: c.title,
                category: c.category,
                status: c.status,
                priority: c.priority,
                neighborhood: c.neighborhood,
                latitude: c.latitude,
                longitude: c.longitude
              }
            ]}
            heightClass="h-[340px]"
          />
        </div>
      </div>
    </div>
  );
}
