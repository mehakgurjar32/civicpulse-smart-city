"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Building2,
  CheckCircle2,
  Clock,
  Cpu,
  Flame,
  ListChecks,
  MapPin,
  Search,
  ShieldAlert,
  Users,
  X
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { api, ApiError } from "@/lib/api";
import {
  CATEGORIES,
  NEIGHBORHOODS,
  PRIORITIES,
  STATUSES,
  type AnalyticsOverviewResponse,
  type ComplaintDetailDto,
  type ComplaintSummaryDto,
  type DepartmentDto,
  type HotspotDto,
  type OfficerDto,
  type PredictionDto
} from "@/lib/types";
import { AnalyticsCharts } from "@/components/AnalyticsCharts";
import { LeafletMap } from "@/components/LeafletMap";
import {
  DemoDataBanner,
  EmptyState,
  ErrorBanner,
  PriorityBadge,
  SkeletonCard,
  StatusBadge,
  SuccessBanner
} from "@/components/UiStates";

type AdminTab = "complaints" | "geospatial" | "analytics" | "departments";

export default function AdminDashboardPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [tab, setTab] = useState<AdminTab>("complaints");
  const [complaints, setComplaints] = useState<ComplaintSummaryDto[]>([]);
  const [departments, setDepartments] = useState<DepartmentDto[]>([]);
  const [officers, setOfficers] = useState<OfficerDto[]>([]);
  const [overview, setOverview] = useState<AnalyticsOverviewResponse | null>(null);
  const [hotspots, setHotspots] = useState<HotspotDto[]>([]);
  const [predictions, setPredictions] = useState<PredictionDto[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterPriority, setFilterPriority] = useState("");
  const [analyticsCategory, setAnalyticsCategory] = useState("");
  const [analyticsDays, setAnalyticsDays] = useState<string>("180");

  // Selected complaint modal
  const [selectedDetail, setSelectedDetail] = useState<ComplaintDetailDto | null>(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [assignDeptId, setAssignDeptId] = useState<number>(1);
  const [assignOfficerId, setAssignOfficerId] = useState<string>("");
  const [assignPriority, setAssignPriority] = useState<string>("Medium");
  const [nextStatus, setNextStatus] = useState<string>("Under Review");
  const [statusNotes, setStatusNotes] = useState<string>("");
  const [resolutionNotes, setResolutionNotes] = useState<string>("");
  const [savingComplaint, setSavingComplaint] = useState(false);

  // Spark trigger
  const [runningSpark, setRunningSpark] = useState(false);

  // Admin create department/officer
  const [newDeptCode, setNewDeptCode] = useState("");
  const [newDeptName, setNewDeptName] = useState("");
  const [newDeptDesc, setNewDeptDesc] = useState("");
  const [newDeptSla, setNewDeptSla] = useState(48);

  const [newOffName, setNewOffName] = useState("");
  const [newOffEmail, setNewOffEmail] = useState("");
  const [newOffPw, setNewOffPw] = useState("");
  const [newOffDeptId, setNewOffDeptId] = useState(1);
  const [newOffBadge, setNewOffBadge] = useState("");
  const [newOffTitle, setNewOffTitle] = useState("Field Engineer");

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  const loadAll = useCallback(async () => {
    if (!user || user.role === "citizen") return;
    setLoading(true);
    setError(null);
    try {
      const [compList, deptList, offList, ov, hot, pred] = await Promise.all([
        api.listComplaints({
          search: search.trim() || undefined,
          status: filterStatus || undefined,
          category: filterCategory || undefined,
          priority: filterPriority || undefined,
          limit: 100
        }),
        api.listDepartments(),
        api.listOfficers(),
        api.getAnalyticsOverview({
          category: analyticsCategory || undefined,
          days: analyticsDays ? Number(analyticsDays) : undefined
        }),
        api.getHotspots(analyticsCategory || undefined),
        api.getPredictions(analyticsCategory || undefined)
      ]);
      setComplaints(compList);
      setDepartments(deptList);
      setOfficers(offList);
      setOverview(ov);
      setHotspots(hot);
      setPredictions(pred);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load municipal dashboard.");
    } finally {
      setLoading(false);
    }
  }, [user, search, filterStatus, filterCategory, filterPriority, analyticsCategory, analyticsDays]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openComplaintModal = async (id: string) => {
    setModalLoading(true);
    setActionErr(null);
    setActionMsg(null);
    try {
      const detail = await api.getComplaintDetail(id);
      setSelectedDetail(detail);
      setAssignDeptId(detail.complaint.departmentId || departments[0]?.id || 1);
      setAssignPriority(detail.complaint.priority);
      setNextStatus(detail.complaint.status);
      setResolutionNotes(detail.complaint.resolutionNotes || "");
      setStatusNotes("");
    } catch (err) {
      setActionErr(err instanceof ApiError ? err.message : "Could not load complaint details.");
    } finally {
      setModalLoading(false);
    }
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail) return;
    setSavingComplaint(true);
    setActionErr(null);
    setActionMsg(null);
    try {
      const updated = await api.assignComplaint(selectedDetail.complaint.id, {
        departmentId: assignDeptId,
        officerId: assignOfficerId || undefined,
        priority: assignPriority,
        notes: statusNotes.trim() || undefined
      });
      setSelectedDetail(updated);
      setNextStatus(updated.complaint.status);
      setActionMsg(`Assigned ${updated.complaint.trackingCode} and notified citizen.`);
      loadAll();
    } catch (err) {
      setActionErr(err instanceof ApiError ? err.message : "Failed to assign complaint.");
    } finally {
      setSavingComplaint(false);
    }
  };

  const handleStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail) return;
    setSavingComplaint(true);
    setActionErr(null);
    setActionMsg(null);
    try {
      const updated = await api.updateComplaintStatus(selectedDetail.complaint.id, {
        status: nextStatus,
        notes: statusNotes.trim() || undefined,
        resolutionNotes: resolutionNotes.trim() || undefined
      });
      setSelectedDetail(updated);
      setActionMsg(`Updated ${updated.complaint.trackingCode} to ${updated.complaint.status}.`);
      loadAll();
    } catch (err) {
      setActionErr(err instanceof ApiError ? err.message : "Failed to update status.");
    } finally {
      setSavingComplaint(false);
    }
  };

  const handleTriggerSpark = async () => {
    setRunningSpark(true);
    setActionErr(null);
    setActionMsg(null);
    try {
      const res = await api.runSparkPipeline();
      setActionMsg(res.message);
      await loadAll();
    } catch (err) {
      setActionErr(err instanceof ApiError ? err.message : "Failed to run Apache Spark pipeline.");
    } finally {
      setRunningSpark(false);
    }
  };

  const handleCreateDept = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionErr(null);
    setActionMsg(null);
    try {
      const created = await api.createDepartment({
        code: newDeptCode.trim().toUpperCase(),
        name: newDeptName.trim(),
        description: newDeptDesc.trim(),
        slaHours: Number(newDeptSla)
      });
      setActionMsg(`Department "${created.name}" created.`);
      setNewDeptCode("");
      setNewDeptName("");
      setNewDeptDesc("");
      loadAll();
    } catch (err) {
      setActionErr(err instanceof ApiError ? err.message : "Failed to create department.");
    }
  };

  const handleCreateOfficer = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionErr(null);
    setActionMsg(null);
    try {
      const created = await api.createOfficer({
        fullName: newOffName.trim(),
        email: newOffEmail.trim(),
        password: newOffPw,
        departmentId: Number(newOffDeptId),
        badgeNumber: newOffBadge.trim().toUpperCase(),
        title: newOffTitle.trim()
      });
      setActionMsg(`Officer "${created.fullName}" registered in ${created.departmentName}.`);
      setNewOffName("");
      setNewOffEmail("");
      setNewOffPw("");
      setNewOffBadge("");
      loadAll();
    } catch (err) {
      setActionErr(err instanceof ApiError ? err.message : "Failed to register officer.");
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 py-10">
        <SkeletonCard className="h-28" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      </div>
    );
  }

  if (!user) return null;

  if (user.role === "citizen") {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="aurora-card p-8" style={{ backgroundColor: "var(--tint-blush)" }}>
          <ShieldAlert className="mx-auto h-12 w-12 text-rose-600" />
          <h1 className="mt-4 text-2xl font-bold text-aurora-text">Permission Denied</h1>
          <p className="mt-2 text-sm text-aurora-text/80">
            The Municipal Administration Dashboard is restricted to authorized Municipal Officers
            and Administrators.
          </p>
          <Link
            href="/citizen"
            className="mt-6 inline-flex rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
            style={{ backgroundColor: "var(--accent-primary)" }}
          >
            Go to Citizen Portal
          </Link>
        </div>
      </div>
    );
  }

  const kpis = overview?.kpis;
  const anomalies = hotspots.filter((h) => h.isAnomaly);
  const nextWeekPredictions = predictions.filter((p) => p.actualVolume === null);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-aurora-primary"
            style={{ backgroundColor: "var(--tint-periwinkle)" }}
          >
            <Cpu className="h-3.5 w-3.5" />
            Gurugram Municipal Operations
          </span>
          <h1 className="mt-2 text-2xl font-bold text-aurora-text sm:text-3xl">
            Municipal Administration Dashboard
          </h1>
          <p className="mt-1 text-sm text-aurora-muted">
            Signed in as <strong>{user.fullName}</strong> ({user.role})
            {kpis?.sparkLastRunAt && (
              <> · Analytics updated {new Date(kpis.sparkLastRunAt).toLocaleString()}</>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={handleTriggerSpark}
          disabled={runningSpark}
          className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-2xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
          style={{ backgroundColor: "var(--accent-primary)" }}
        >
          <Flame className="h-4 w-4" />
          {runningSpark ? "Refreshing Analytics..." : "Refresh Predictive Analytics"}
        </button>
      </div>

      {kpis?.containsDemoData && (
        <DemoDataBanner label="Statistics and Spark outputs include synthetic DEMO DATA alongside newly submitted complaints." />
      )}
      {actionMsg && <SuccessBanner message={actionMsg} />}
      {actionErr && <ErrorBanner message={actionErr} />}
      {error && <ErrorBanner message={error} onRetry={loadAll} />}

      {/* 6 Overview Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <AdminKpiCard label="Total Complaints" value={kpis ? String(kpis.totalComplaints) : "—"} tint="var(--tint-sky)" icon={ListChecks} />
        <AdminKpiCard label="Pending" value={kpis ? String(kpis.pendingComplaints) : "—"} tint="var(--tint-butter)" icon={Clock} />
        <AdminKpiCard label="Resolved" value={kpis ? String(kpis.resolvedComplaints) : "—"} tint="var(--tint-mint)" icon={CheckCircle2} />
        <AdminKpiCard label="Active Open" value={kpis ? String(kpis.activeComplaints) : "—"} tint="var(--tint-lavender)" icon={Activity} />
        <AdminKpiCard label="Avg Resolution" value={kpis ? `${kpis.avgResolutionHours}h` : "—"} tint="var(--tint-peach)" icon={BarChart3} />
        <AdminKpiCard label="High Priority" value={kpis ? String(kpis.highPriorityComplaints) : "—"} tint="var(--tint-blush)" icon={AlertTriangle} />
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
        {(
          [
            { id: "complaints", label: "Complaint Management", icon: ListChecks },
            { id: "geospatial", label: `Geographic Intelligence (${anomalies.length} Alerts)`, icon: MapPin },
            { id: "analytics", label: "Analytics & Predictions", icon: BarChart3 },
            { id: "departments", label: "Departments & Officers", icon: Building2 }
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                active ? "text-white shadow-sm" : "text-aurora-text hover:bg-aurora-secondary"
              }`}
              style={active ? { backgroundColor: "var(--accent-primary)" } : { backgroundColor: "var(--bg-card)" }}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: COMPLAINT MANAGEMENT */}
      {tab === "complaints" && (
        <div className="space-y-4">
          <div className="aurora-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-aurora-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tracking code, title..."
                className="w-full rounded-xl border bg-transparent py-2 pl-9 pr-3 text-sm text-aurora-text outline-none"
              />
            </div>
            <select
              aria-label="Filter status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="rounded-xl border px-3 py-2 text-sm text-aurora-text"
              style={{ backgroundColor: "var(--bg-card)" }}
            >
              <option value="">All Statuses</option>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select
              aria-label="Filter category"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="rounded-xl border px-3 py-2 text-sm text-aurora-text"
              style={{ backgroundColor: "var(--bg-card)" }}
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select
              aria-label="Filter priority"
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="rounded-xl border px-3 py-2 text-sm text-aurora-text"
              style={{ backgroundColor: "var(--bg-card)" }}
            >
              <option value="">All Priorities</option>
              {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>

          {loading ? (
            <SkeletonCard className="h-72" />
          ) : complaints.length === 0 ? (
            <EmptyState
              title="No complaints match these filters"
              description="Clear one or more filters to view all municipal issues."
            />
          ) : (
            <>
              {/* Desktop Table */}
              <div className="aurora-card hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b text-xs uppercase text-aurora-muted" style={{ backgroundColor: "var(--bg-secondary)" }}>
                    <tr>
                      <th className="px-4 py-3.5">ID</th>
                      <th className="px-4 py-3.5">Issue</th>
                      <th className="px-4 py-3.5">Category</th>
                      <th className="px-4 py-3.5">Neighborhood</th>
                      <th className="px-4 py-3.5">Department</th>
                      <th className="px-4 py-3.5">Priority</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {complaints.map((c) => (
                      <tr key={c.id} className="hover:bg-aurora-secondary/40">
                        <td className="px-4 py-3 font-mono text-xs font-bold text-aurora-primary">{c.trackingCode}</td>
                        <td className="max-w-[230px] truncate px-4 py-3 font-medium text-aurora-text">{c.title}</td>
                        <td className="px-4 py-3 text-xs text-aurora-muted">{c.category}</td>
                        <td className="px-4 py-3 text-xs text-aurora-muted">{c.neighborhood || "Urban"}</td>
                        <td className="px-4 py-3 text-xs text-aurora-text">{c.departmentName || "Unassigned"}</td>
                        <td className="px-4 py-3"><PriorityBadge priority={c.priority} /></td>
                        <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openComplaintModal(c.id)}
                            className="rounded-xl px-3 py-1.5 text-xs font-semibold text-white"
                            style={{ backgroundColor: "var(--accent-primary)" }}
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List */}
              <div className="space-y-3 md:hidden">
                {complaints.map((c) => (
                  <div key={c.id} className="aurora-card p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-aurora-primary">{c.trackingCode}</span>
                      <StatusBadge status={c.status} />
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-aurora-text">{c.title}</h3>
                    <p className="mt-1 text-xs text-aurora-muted">
                      {c.category} · {c.neighborhood || "Urban"}
                    </p>
                    <div className="mt-3 flex items-center justify-between">
                      <PriorityBadge priority={c.priority} />
                      <button
                        type="button"
                        onClick={() => openComplaintModal(c.id)}
                        className="rounded-xl px-3.5 py-2 text-xs font-semibold text-white"
                        style={{ backgroundColor: "var(--accent-primary)" }}
                      >
                        Manage Issue
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: GEOSPATIAL INTELLIGENCE */}
      {tab === "geospatial" && (
        <div className="space-y-6">
          {anomalies.length > 0 && (
            <div className="space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-bold text-aurora-text">
                <AlertTriangle className="h-5 w-5 text-rose-500" />
                Spark Emerging Problem Area Alerts
              </h2>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {anomalies.map((a, idx) => (
                  <div
                    key={`${a.region}-${a.category}-${idx}`}
                    className="aurora-card p-5"
                    style={{ backgroundColor: "var(--tint-blush)" }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                        ANOMALY · Z={a.zScore}
                      </span>
                      <span className="text-xs font-bold text-aurora-text">+{a.growthPercent}% vs baseline</span>
                    </div>
                    <h3 className="mt-2 text-base font-bold text-aurora-text">
                      {a.region} — {a.category}
                    </h3>
                    <p className="mt-1 text-xs text-aurora-text/80">
                      Recent 7-day volume: <strong>{a.complaintCount}</strong> complaints vs{" "}
                      <strong>{a.baselineWeeklyAvg}/wk</strong> historical baseline ({a.historicalCount} historical records).
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="aurora-card p-4 lg:col-span-7">
              <h2 className="mb-3 text-base font-bold text-aurora-text">
                Complaint Density &amp; Hotspot Cluster Map
              </h2>
              <LeafletMap hotspots={hotspots} heightClass="h-[430px]" />
            </div>

            <div className="aurora-card p-5 lg:col-span-5">
              <h2 className="mb-3 text-base font-bold text-aurora-text">
                Hotspot Comparison (7-Day vs 12-Week Baseline)
              </h2>
              <div className="max-h-[400px] space-y-2.5 overflow-y-auto pr-1">
                {hotspots.map((h, idx) => (
                  <div
                    key={`${h.region}-${h.category}-${idx}`}
                    className="rounded-xl border p-3"
                    style={{ backgroundColor: h.isAnomaly ? "var(--tint-blush)" : "var(--bg-main)" }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-aurora-text">{h.region}</span>
                      <span className="text-xs font-semibold text-aurora-primary">
                        {h.complaintCount} in 7d
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-aurora-muted">
                      {h.category} · Baseline {h.baselineWeeklyAvg}/wk · Z-score {h.zScore}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ANALYTICS & PREDICTIONS */}
      {tab === "analytics" && (
        <div className="space-y-6">
          <div className="aurora-card flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                aria-label="Filter analytics by category"
                value={analyticsCategory}
                onChange={(e) => setAnalyticsCategory(e.target.value)}
                className="rounded-xl border px-3.5 py-2 text-sm text-aurora-text"
                style={{ backgroundColor: "var(--bg-card)" }}
              >
                <option value="">All Categories</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>

              <select
                aria-label="Filter analytics by date range"
                value={analyticsDays}
                onChange={(e) => setAnalyticsDays(e.target.value)}
                className="rounded-xl border px-3.5 py-2 text-sm text-aurora-text"
                style={{ backgroundColor: "var(--bg-card)" }}
              >
                <option value="30">Last 30 Days</option>
                <option value="90">Last 90 Days</option>
                <option value="180">Last 6 Months</option>
                <option value="365">Last 12 Months</option>
              </select>
            </div>
            <span className="text-xs text-aurora-muted">
              Live Citywide Telemetry &amp; Predictive Forecasting
            </span>
          </div>

          <AnalyticsCharts
            overview={overview}
            hotspots={hotspots}
            predictions={predictions}
            loading={loading}
            error={error}
            onRetry={loadAll}
          />

          {/* Preventive Maintenance Forecast Table */}
          <div className="aurora-card p-6">
            <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-bold text-aurora-text">
                  Preventive Maintenance Predictions (Next-Week Hotspots)
                </h2>
                <p className="text-xs text-aurora-muted">
                  Forecasted weekly sector demand based on historical complaint volume and seasonal trends.
                </p>
              </div>
              {nextWeekPredictions[0] && nextWeekPredictions[0].evalRmse !== null && (
                <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ backgroundColor: "var(--tint-mint)" }}>
                  Test RMSE: {nextWeekPredictions[0].evalRmse} · Fit R²: {nextWeekPredictions[0].evalR2}
                </span>
              )}
            </div>

            {nextWeekPredictions.length === 0 ? (
              <EmptyState
                title="No predictions generated yet"
                description="Click 'Refresh Predictive Analytics' above to evaluate recent trends and generate next-week forecasts."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b text-xs uppercase text-aurora-muted">
                    <tr>
                      <th className="py-2.5 pr-4">Neighborhood</th>
                      <th className="py-2.5 pr-4">Category</th>
                      <th className="py-2.5 pr-4">Forecast Week</th>
                      <th className="py-2.5 pr-4">Predicted Volume</th>
                      <th className="py-2.5 pr-4">Confidence Range</th>
                      <th className="py-2.5">Risk Level</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {nextWeekPredictions.slice(0, 12).map((p, i) => (
                      <tr key={i}>
                        <td className="py-2.5 pr-4 font-semibold text-aurora-text">{p.targetRegion}</td>
                        <td className="py-2.5 pr-4 text-xs text-aurora-muted">{p.targetCategory}</td>
                        <td className="py-2.5 pr-4 text-xs text-aurora-muted">{p.forecastPeriod}</td>
                        <td className="py-2.5 pr-4 font-bold text-aurora-primary">{p.predictedVolume}</td>
                        <td className="py-2.5 pr-4 text-xs text-aurora-muted">
                          {p.confidenceLower ?? 0} – {p.confidenceUpper ?? p.predictedVolume}
                        </td>
                        <td className="py-2.5">
                          <span
                            className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                            style={{
                              backgroundColor:
                                p.riskLevel === "High"
                                  ? "var(--tint-blush)"
                                  : p.riskLevel === "Elevated"
                                  ? "var(--tint-peach)"
                                  : "var(--tint-mint)"
                            }}
                          >
                            {p.riskLevel}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: DEPARTMENTS & OFFICERS */}
      {tab === "departments" && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {departments.map((d) => (
              <div key={d.id} className="aurora-card p-5">
                <div className="flex items-center justify-between">
                  <span className="rounded-lg px-2.5 py-1 text-xs font-bold text-aurora-primary" style={{ backgroundColor: "var(--tint-sky)" }}>
                    {d.code}
                  </span>
                  <span className="text-xs text-aurora-muted">SLA: {d.slaHours}h</span>
                </div>
                <h3 className="mt-3 text-base font-bold text-aurora-text">{d.name}</h3>
                <p className="mt-1 text-xs text-aurora-muted">{d.description}</p>
                <div className="mt-4 flex gap-4 text-xs font-semibold">
                  <span className="text-amber-600 dark:text-amber-300">{d.activeComplaints} Active</span>
                  <span className="text-emerald-600 dark:text-emerald-300">{d.resolvedComplaints} Resolved</span>
                </div>
              </div>
            ))}
          </div>

          <div className="aurora-card p-6">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-aurora-text">
              <Users className="h-5 w-5 text-aurora-primary" />
              Registered Municipal Officers ({officers.length})
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {officers.map((o) => (
                <div key={o.id} className="rounded-xl border p-3.5" style={{ backgroundColor: "var(--bg-main)" }}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-aurora-text">{o.fullName}</span>
                    <span className="text-[11px] font-semibold text-aurora-primary">{o.badgeNumber}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-aurora-muted">{o.title} · {o.departmentName}</p>
                  <p className="mt-0.5 text-[11px] text-aurora-muted">{o.email}</p>
                </div>
              ))}
            </div>
          </div>

          {user.role === "admin" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <form onSubmit={handleCreateDept} className="aurora-card space-y-3 p-6">
                <h3 className="text-base font-bold text-aurora-text">Add Department (Admin Only)</h3>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Code (e.g. PARKS)"
                    value={newDeptCode}
                    onChange={(e) => setNewDeptCode(e.target.value)}
                    className="rounded-xl border bg-transparent px-3 py-2 text-sm text-aurora-text"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    max={720}
                    value={newDeptSla}
                    onChange={(e) => setNewDeptSla(Number(e.target.value))}
                    placeholder="SLA Hours"
                    className="rounded-xl border bg-transparent px-3 py-2 text-sm text-aurora-text"
                  />
                </div>
                <input
                  type="text"
                  required
                  placeholder="Department Name"
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm text-aurora-text"
                />
                <input
                  type="text"
                  required
                  placeholder="Description"
                  value={newDeptDesc}
                  onChange={(e) => setNewDeptDesc(e.target.value)}
                  className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm text-aurora-text"
                />
                <button
                  type="submit"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-white"
                  style={{ backgroundColor: "var(--accent-primary)" }}
                >
                  Create Department
                </button>
              </form>

              <form onSubmit={handleCreateOfficer} className="aurora-card space-y-3 p-6">
                <h3 className="text-base font-bold text-aurora-text">Register Officer (Admin Only)</h3>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={newOffName}
                    onChange={(e) => setNewOffName(e.target.value)}
                    className="rounded-xl border bg-transparent px-3 py-2 text-sm text-aurora-text"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Badge (e.g. CP-OFF-201)"
                    value={newOffBadge}
                    onChange={(e) => setNewOffBadge(e.target.value)}
                    className="rounded-xl border bg-transparent px-3 py-2 text-sm text-aurora-text"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="email"
                    required
                    placeholder="Officer Email"
                    value={newOffEmail}
                    onChange={(e) => setNewOffEmail(e.target.value)}
                    className="rounded-xl border bg-transparent px-3 py-2 text-sm text-aurora-text"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="Initial Password"
                    value={newOffPw}
                    onChange={(e) => setNewOffPw(e.target.value)}
                    className="rounded-xl border bg-transparent px-3 py-2 text-sm text-aurora-text"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={newOffDeptId}
                    onChange={(e) => setNewOffDeptId(Number(e.target.value))}
                    className="rounded-xl border px-3 py-2 text-sm text-aurora-text"
                    style={{ backgroundColor: "var(--bg-card)" }}
                  >
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Role Title"
                    value={newOffTitle}
                    onChange={(e) => setNewOffTitle(e.target.value)}
                    className="rounded-xl border bg-transparent px-3 py-2 text-sm text-aurora-text"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-white"
                  style={{ backgroundColor: "var(--accent-primary)" }}
                >
                  Register Municipal Officer
                </button>
              </form>
            </div>
          )}
        </div>
      )}

      {/* Complaint Management Modal */}
      {(selectedDetail || modalLoading) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="aurora-card max-h-[90vh] w-full max-w-3xl overflow-y-auto p-6"
            style={{ backgroundColor: "var(--bg-card)" }}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-aurora-text">
                {selectedDetail ? `${selectedDetail.complaint.trackingCode} — Manage Issue` : "Loading..."}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                aria-label="Close modal"
                className="flex h-9 w-9 items-center justify-center rounded-xl border"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalLoading || !selectedDetail ? (
              <SkeletonCard className="h-60" />
            ) : (
              <div className="space-y-5">
                <div className="rounded-2xl border p-4" style={{ backgroundColor: "var(--bg-main)" }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={selectedDetail.complaint.status} />
                    <PriorityBadge priority={selectedDetail.complaint.priority} />
                    <span className="text-xs text-aurora-muted">
                      {selectedDetail.complaint.category} · {selectedDetail.complaint.addressText}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-bold text-aurora-text">
                    {selectedDetail.complaint.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-aurora-muted">
                    {selectedDetail.complaint.description}
                  </p>
                </div>

                {selectedDetail.images.length > 0 && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {selectedDetail.images.map((img) => (
                      <img
                        key={img.id}
                        src={img.url}
                        alt={`Evidence for ${selectedDetail.complaint.trackingCode}`}
                        className="h-44 w-full rounded-xl border object-cover"
                      />
                    ))}
                  </div>
                )}

                <LeafletMap
                  center={[selectedDetail.complaint.latitude, selectedDetail.complaint.longitude]}
                  zoom={15}
                  markers={[
                    {
                      id: selectedDetail.complaint.id,
                      trackingCode: selectedDetail.complaint.trackingCode,
                      title: selectedDetail.complaint.title,
                      category: selectedDetail.complaint.category,
                      status: selectedDetail.complaint.status,
                      priority: selectedDetail.complaint.priority,
                      neighborhood: selectedDetail.complaint.neighborhood,
                      latitude: selectedDetail.complaint.latitude,
                      longitude: selectedDetail.complaint.longitude
                    }
                  ]}
                  heightClass="h-[200px]"
                />

                {/* Assign Form */}
                <form onSubmit={handleAssignSubmit} className="space-y-3 rounded-2xl border p-4">
                  <h4 className="text-sm font-bold text-aurora-text">Assign Department &amp; Priority</h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <select
                      aria-label="Department"
                      value={assignDeptId}
                      onChange={(e) => setAssignDeptId(Number(e.target.value))}
                      className="rounded-xl border px-3 py-2 text-sm text-aurora-text"
                      style={{ backgroundColor: "var(--bg-card)" }}
                    >
                      {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                    <select
                      aria-label="Officer"
                      value={assignOfficerId}
                      onChange={(e) => setAssignOfficerId(e.target.value)}
                      className="rounded-xl border px-3 py-2 text-sm text-aurora-text"
                      style={{ backgroundColor: "var(--bg-card)" }}
                    >
                      <option value="">Any Available Officer</option>
                      {officers.map((o) => <option key={o.id} value={o.id}>{o.fullName} ({o.departmentName})</option>)}
                    </select>
                    <select
                      aria-label="Priority"
                      value={assignPriority}
                      onChange={(e) => setAssignPriority(e.target.value)}
                      className="rounded-xl border px-3 py-2 text-sm text-aurora-text"
                      style={{ backgroundColor: "var(--bg-card)" }}
                    >
                      {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={savingComplaint}
                    className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
                    style={{ backgroundColor: "var(--accent-primary)" }}
                  >
                    Assign Department
                  </button>
                </form>

                {/* Status Update Form */}
                <form onSubmit={handleStatusSubmit} className="space-y-3 rounded-2xl border p-4">
                  <h4 className="text-sm font-bold text-aurora-text">Update Status &amp; Resolution Notes</h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <select
                      aria-label="Workflow status"
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value)}
                      className="rounded-xl border px-3 py-2 text-sm text-aurora-text"
                      style={{ backgroundColor: "var(--bg-card)" }}
                    >
                      {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <input
                      type="text"
                      placeholder="Officer update note"
                      value={statusNotes}
                      onChange={(e) => setStatusNotes(e.target.value)}
                      className="rounded-xl border bg-transparent px-3 py-2 text-sm text-aurora-text"
                    />
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Official resolution notes (visible to citizen)"
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm text-aurora-text"
                  />
                  <button
                    type="submit"
                    disabled={savingComplaint}
                    className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
                    style={{ backgroundColor: "var(--accent-primary)" }}
                  >
                    Save Status Update
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function AdminKpiCard({
  label,
  value,
  tint,
  icon: Icon
}: {
  label: string;
  value: string;
  tint: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="aurora-card p-4" style={{ backgroundColor: tint }}>
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wide text-aurora-text/80">{label}</span>
        <span className="flex h-8 w-8 items-center justify-center rounded-xl" style={{ backgroundColor: "var(--bg-card)" }}>
          <Icon className="h-4 w-4 text-aurora-primary" />
        </span>
      </div>
      <p className="mt-2.5 text-2xl font-extrabold text-aurora-text">{value}</p>
    </div>
  );
}
