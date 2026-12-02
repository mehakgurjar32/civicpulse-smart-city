"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { api, ApiError } from "@/lib/api";
import type { NotificationDto } from "@/lib/types";
import { EmptyState, ErrorBanner, SkeletonCard, SuccessBanner } from "@/components/UiStates";

export default function NotificationsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<NotificationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.replace("/login");
  }, [authLoading, user, router]);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      setItems(await api.listNotifications());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load notifications.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id: string) => {
    try {
      await api.markNotificationRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch {
      // ignore
    }
  };

  const markAll = async () => {
    try {
      const res = await api.markAllNotificationsRead();
      setMsg(res.message);
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not mark all notifications as read.");
    }
  };

  if (authLoading || !user) {
    return <div className="mx-auto max-w-4xl px-4 py-10"><SkeletonCard className="h-64" /></div>;
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-aurora-primary"
            style={{ backgroundColor: "var(--tint-butter)" }}
          >
            <Bell className="h-3.5 w-3.5" />
            Activity Feed
          </span>
          <h1 className="mt-2 text-2xl font-bold text-aurora-text sm:text-3xl">Notifications</h1>
        </div>

        {items.some((n) => !n.isRead) && (
          <button
            type="button"
            onClick={markAll}
            className="inline-flex items-center gap-2 self-start rounded-xl border px-4 py-2 text-xs font-semibold text-aurora-primary"
            style={{ backgroundColor: "var(--bg-card)" }}
          >
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </button>
        )}
      </div>

      {msg && <SuccessBanner message={msg} />}
      {error && <ErrorBanner message={error} onRetry={load} />}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} className="h-24" />)}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="You're all caught up"
          description="Notifications for complaint updates, department assignments, and Spark alerts appear here."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className="aurora-card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              style={{
                backgroundColor: n.isRead ? "var(--bg-card)" : "var(--tint-sky)"
              }}
            >
              <div>
                <div className="flex items-center gap-2">
                  {!n.isRead && <span className="h-2 w-2 rounded-full bg-rose-500" />}
                  <h2 className="text-sm font-bold text-aurora-text">{n.title}</h2>
                </div>
                <p className="mt-1 text-xs text-aurora-text/80">{n.message}</p>
                <p className="mt-1 text-[11px] text-aurora-muted">
                  {new Date(n.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {n.complaintId && (
                  <Link
                    href={`/citizen/complaints/${n.complaintId}`}
                    className="rounded-xl px-3 py-1.5 text-xs font-semibold text-white"
                    style={{ backgroundColor: "var(--accent-primary)" }}
                  >
                    View Issue
                  </Link>
                )}
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="rounded-xl border px-3 py-1.5 text-xs font-semibold text-aurora-text"
                    style={{ backgroundColor: "var(--bg-card)" }}
                  >
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
