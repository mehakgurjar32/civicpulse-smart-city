import React from "react";
import { AlertCircle, CheckCircle2, Info, Sparkles } from "lucide-react";

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, { bg: string; text: string }> = {
    Pending: { bg: "var(--tint-butter)", text: "#8A6518" },
    "Under Review": { bg: "var(--tint-lavender)", text: "#4F468E" },
    Assigned: { bg: "var(--tint-sky)", text: "#2B5187" },
    "In Progress": { bg: "var(--tint-peach)", text: "#914E2D" },
    Resolved: { bg: "var(--tint-mint)", text: "#1F684E" }
  };
  const s = styles[status] || { bg: "var(--bg-secondary)", text: "var(--text-primary)" };

  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold dark:text-aurora-text"
      style={{ backgroundColor: s.bg, color: undefined }}
    >
      <span className="dark:hidden" style={{ color: s.text }}>{status}</span>
      <span className="hidden dark:inline text-aurora-text">{status}</span>
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  const styles: Record<string, { bg: string; text: string }> = {
    Low: { bg: "var(--tint-mint)", text: "#1F684E" },
    Medium: { bg: "var(--tint-sky)", text: "#2B5187" },
    High: { bg: "var(--tint-peach)", text: "#914E2D" },
    Critical: { bg: "var(--tint-blush)", text: "#8A2B55" }
  };
  const s = styles[priority] || { bg: "var(--bg-secondary)", text: "var(--text-primary)" };

  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold"
      style={{ backgroundColor: s.bg }}
    >
      <span className="dark:hidden" style={{ color: s.text }}>{priority}</span>
      <span className="hidden dark:inline text-aurora-text">{priority}</span>
    </span>
  );
}

export function SkeletonCard({ className = "h-32" }: { className?: string }) {
  return (
    <div
      className={`aurora-card animate-pulse p-5 ${className}`}
      style={{ backgroundColor: "var(--bg-card)" }}
    >
      <div className="h-4 w-1/3 rounded-full bg-aurora-secondary" />
      <div className="mt-4 h-7 w-1/2 rounded-lg bg-aurora-secondary" />
      <div className="mt-3 h-3 w-2/3 rounded-full bg-aurora-secondary" />
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      className="aurora-card flex flex-col items-center justify-center px-6 py-12 text-center"
      style={{ backgroundColor: "var(--bg-card)" }}
    >
      <div
        className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
        style={{ backgroundColor: "var(--tint-lavender)" }}
      >
        <Sparkles className="h-6 w-6 text-aurora-primary" />
      </div>
      <h3 className="text-base font-semibold text-aurora-text">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-aurora-muted">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center"
      style={{ backgroundColor: "var(--tint-blush)", borderColor: "var(--border-subtle)" }}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-300" />
        <p className="text-sm font-medium text-aurora-text">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white"
          style={{ backgroundColor: "var(--accent-primary)" }}
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function SuccessBanner({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="flex items-center gap-2.5 rounded-2xl border p-4"
      style={{ backgroundColor: "var(--tint-mint)", borderColor: "var(--border-subtle)" }}
    >
      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-300" />
      <p className="text-sm font-medium text-aurora-text">{message}</p>
    </div>
  );
}

export function DemoDataBanner({ label = "Includes synthetic DEMO DATA seeded for analytics & Spark verification." }: { label?: string }) {
  return (
    <div
      className="flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-xs font-medium text-aurora-text"
      style={{ backgroundColor: "var(--tint-butter)", borderColor: "var(--border-subtle)" }}
    >
      <Info className="h-4 w-4 shrink-0 text-aurora-primary" />
      <span>
        <strong className="font-semibold">DEMO DATA:</strong> {label}
      </span>
    </div>
  );
}
