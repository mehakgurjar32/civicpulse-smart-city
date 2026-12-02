"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BellRing,
  Building2,
  Camera,
  CheckCircle2,
  Clock3,
  Compass,
  MapPin,
  ShieldCheck,
  Sparkles,
  TrendingUp
} from "lucide-react";
import { CityHeroIllustration } from "@/components/AuroraIllustrations";
import { DemoDataBanner } from "@/components/UiStates";
import { api } from "@/lib/api";
import type { OverviewKpis } from "@/lib/types";

export default function LandingPage() {
  const [kpis, setKpis] = useState<OverviewKpis | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .getAnalyticsOverview()
      .then((res) => {
        if (active) setKpis(res.kpis);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingStats(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const steps = [
    {
      num: "01",
      title: "Pin & Report an Issue",
      desc: "Residents upload a photo, choose a category—such as potholes, water leaks, or dark streetlights—and pin the exact sector location.",
      tint: "var(--tint-sky)",
      icon: Camera
    },
    {
      num: "02",
      title: "Smart Department Dispatch",
      desc: "Municipal officers review incoming reports, set urgency levels, and route work orders to Road, Water, Sanitation, or Lighting crews.",
      tint: "var(--tint-lavender)",
      icon: ShieldCheck
    },
    {
      num: "03",
      title: "Hotspot & Spike Detection",
      desc: "CivicPulse automatically spots recurring neighborhood issues and sudden complaint surges so teams intervene early.",
      tint: "var(--tint-mint)",
      icon: Activity
    },
    {
      num: "04",
      title: "Transparent Resolution",
      desc: "Follow every stage from Pending to Resolved with officer notes, completion timelines, and live status notifications.",
      tint: "var(--tint-peach)",
      icon: CheckCircle2
    }
  ];

  const features = [
    {
      title: "Interactive Gurugram Issue Map",
      desc: "Browse live reports across DLF Phases, Sector 14, Sushant Lok, Palam Vihar, and Sohna Road with category and status filters.",
      tint: "var(--tint-sky)",
      icon: MapPin
    },
    {
      title: "5-Stage Complaint Tracking",
      desc: "Every report receives a unique tracking ID and updates transparently across Pending, Under Review, Assigned, In Progress, and Resolved.",
      tint: "var(--tint-lavender)",
      icon: Compass
    },
    {
      title: "Early Warning Spike Alerts",
      desc: "Detects abnormal complaint surges—such as a burst water pipeline cluster—against each sector's weekly baseline.",
      tint: "var(--tint-blush)",
      icon: Activity
    },
    {
      title: "Preventive Maintenance Forecasts",
      desc: "Identifies wards and infrastructure categories likely to experience higher demand next week so crews can prepare ahead.",
      tint: "var(--tint-mint)",
      icon: TrendingUp
    },
    {
      title: "Instant Resident & Officer Alerts",
      desc: "Citizens receive updates as work progresses, while municipal teams get alerted to critical issues and overdue repairs.",
      tint: "var(--tint-butter)",
      icon: BellRing
    },
    {
      title: "Department Accountability",
      desc: "Track response times, active backlogs, and resolution rates across all six essential municipal service departments.",
      tint: "var(--tint-periwinkle)",
      icon: Building2
    }
  ];

  return (
    <div className="overflow-x-hidden">
      {/* HERO SECTION */}
      <section className="aurora-hero-gradient relative border-b" style={{ borderColor: "var(--border-subtle)" }}>
        <div
          className="animate-float-slow pointer-events-none absolute left-10 top-12 h-40 w-40 rounded-full opacity-40 blur-2xl"
          style={{ backgroundColor: "var(--pastel-periwinkle)" }}
          aria-hidden="true"
        />
        <div
          className="animate-float-delayed pointer-events-none absolute bottom-10 right-16 h-52 w-52 rounded-full opacity-35 blur-2xl"
          style={{ backgroundColor: "var(--pastel-peach)" }}
          aria-hidden="true"
        />

        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-20">
          <div className="space-y-6 lg:col-span-6">
            <div
              className="inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold text-aurora-primary shadow-sm"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-subtle)"
              }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              24/7 Civic Issue Reporting &amp; Urban Resolution
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-aurora-text sm:text-5xl lg:text-[3.35rem] lg:leading-[1.12]">
              Smarter Cities.{" "}
              <span className="text-aurora-primary">Better Living.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-aurora-muted sm:text-lg">
              Turning everyday civic complaints into intelligent insights for cleaner, safer and
              more responsive communities.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                href="/citizen/report"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold text-white shadow-aurora transition hover:-translate-y-0.5 hover:opacity-95"
                style={{ backgroundColor: "var(--accent-primary)" }}
              >
                Report an Issue
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/map"
                className="inline-flex min-h-[46px] items-center gap-2 rounded-2xl border px-6 py-3 text-sm font-semibold text-aurora-text shadow-sm transition hover:-translate-y-0.5"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-subtle)"
                }}
              >
                <MapPin className="h-4 w-4 text-aurora-primary" />
                Explore Civic Insights
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2 text-xs font-medium text-aurora-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Pin issues on a live neighborhood map
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-400" />
                Track repairs from submission to closure
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                Identify emerging urban hotspots early
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <CityHeroIllustration />
          </div>
        </div>
      </section>

      {/* CIVIC IMPACT STATS */}
      <section id="insights" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-aurora-primary">
              Gurugram Sector Overview
            </p>
            <h2 className="mt-1 text-2xl font-bold text-aurora-text sm:text-3xl">
              Civic Impact Snapshot
            </h2>
          </div>
          <DemoDataBanner label="Figures below reflect live platform records including synthetic DEMO DATA for Gurugram." />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <ImpactStatCard
            label="Total Issues Logged"
            value={loadingStats ? "—" : String(kpis?.totalComplaints ?? 0)}
            sub="Across 24 Gurugram sectors"
            tint="var(--tint-sky)"
            icon={MapPin}
          />
          <ImpactStatCard
            label="Issues Resolved"
            value={loadingStats ? "—" : String(kpis?.resolvedComplaints ?? 0)}
            sub={kpis ? `${kpis.resolutionRatePercent}% completion rate` : "Verified field closures"}
            tint="var(--tint-mint)"
            icon={CheckCircle2}
          />
          <ImpactStatCard
            label="Avg Resolution Time"
            value={loadingStats ? "—" : `${kpis?.avgResolutionHours ?? 0} hrs`}
            sub="Measured from report to closure"
            tint="var(--tint-lavender)"
            icon={Clock3}
          />
          <ImpactStatCard
            label="Active & Urgent Issues"
            value={loadingStats ? "—" : `${kpis?.activeComplaints ?? 0} (${kpis?.highPriorityComplaints ?? 0} urgent)`}
            sub="Currently routed to city crews"
            tint="var(--tint-peach)"
            icon={TrendingUp}
          />
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-aurora-primary">
            Simple &amp; Transparent Workflow
          </p>
          <h2 className="mt-2 text-2xl font-bold text-aurora-text sm:text-3xl">
            How CivicPulse Works
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-aurora-muted">
            Connecting Gurugram residents directly with municipal departments while turning everyday
            street reports into actionable citywide insights.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <div key={s.num} className="aurora-card aurora-card-hover p-6">
                <div className="mb-4 flex items-center justify-between">
                  <span
                    className="flex h-12 w-12 items-center justify-center rounded-2xl"
                    style={{ backgroundColor: s.tint }}
                  >
                    <Icon className="h-5 w-5 text-aurora-primary" />
                  </span>
                  <span className="text-xs font-bold tracking-widest text-aurora-muted">
                    STEP {s.num}
                  </span>
                </div>
                <h3 className="text-base font-bold text-aurora-text">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-aurora-muted">{s.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* MAIN FEATURES */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-aurora-primary">
              What CivicPulse Delivers
            </p>
            <h2 className="mt-1 text-2xl font-bold text-aurora-text sm:text-3xl">
              Built for Residents &amp; Municipal Teams
            </h2>
          </div>
          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-aurora-primary hover:underline"
          >
            Create a free resident account
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="aurora-card aurora-card-hover p-6">
                <div
                  className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl"
                  style={{ backgroundColor: f.tint }}
                >
                  <Icon className="h-5 w-5 text-aurora-primary" />
                </div>
                <h3 className="text-base font-bold text-aurora-text">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-aurora-muted">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* GURUGRAM CORRIDORS REAL PHOTO SHOWCASE */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-aurora-primary">
              Neighborhood Coverage
            </p>
            <h2 className="mt-1 text-2xl font-bold text-aurora-text sm:text-3xl">
              Gurugram Corridors &amp; Sectors We Serve
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-aurora-muted">
              From Old Gurugram market streets to CyberHub transit hubs and Golf Course Road,
              residents and field engineers track civic maintenance across every zone.
            </p>
          </div>
          <Link
            href="/map"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-aurora-primary hover:underline"
          >
            Inspect live map
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: "DLF CyberHub & Phase 3",
              focus: "Transit pedestrian safety, drainage & lighting",
              img: "/images/gurugram-cyberhub.jpg",
              alt: "DLF CyberHub plaza and commercial promenade in Gurugram",
              tint: "var(--tint-sky)"
            },
            {
              title: "MG Road & Sikanderpur",
              focus: "Streetlights, road resurfacing & footpath upkeep",
              img: "/images/gurugram-mg-road.jpg",
              alt: "MG Road corridor and commercial frontage in Gurugram",
              tint: "var(--tint-lavender)"
            },
            {
              title: "Sector 14 & Old Delhi Rd",
              focus: "Pothole repair, sanitation & market waste clearance",
              img: "/images/gurugram-old-delhi-road.jpg",
              alt: "Old Delhi Road street corridor in Gurugram",
              tint: "var(--tint-mint)"
            },
            {
              title: "Sushant Lok & Sector 29",
              focus: "Water supply pipelines, parks & civic infrastructure",
              img: "/images/gurugram-skyline.jpg",
              alt: "Urban skyline of Gurugram residential and commercial sectors",
              tint: "var(--tint-peach)"
            }
          ].map((area) => (
            <Link
              key={area.title}
              href="/map"
              className="aurora-card aurora-card-hover group overflow-hidden"
            >
              <div className="relative h-44 w-full overflow-hidden">
                <img
                  src={area.img}
                  alt={area.alt}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="p-4" style={{ backgroundColor: area.tint }}>
                <h3 className="text-sm font-bold text-aurora-text">{area.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-aurora-text/80">{area.focus}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* PREDICTIVE ANALYTICS INTRO */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div
          className="aurora-card overflow-hidden p-7 sm:p-10"
          style={{
            background: "linear-gradient(135deg, var(--tint-sky) 0%, var(--tint-lavender) 55%, var(--tint-mint) 100%)"
          }}
        >
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <span
                className="inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-semibold text-aurora-primary"
                style={{ backgroundColor: "var(--bg-card)" }}
              >
                <Activity className="h-3.5 w-3.5" />
                Proactive Urban Maintenance
              </span>
              <h2 className="text-2xl font-bold text-aurora-text sm:text-3xl">
                From Reactive Repairs to Preventive City Care
              </h2>
              <p className="text-sm leading-relaxed text-aurora-text/85 sm:text-base">
                Instead of waiting for minor road fractures, choked drains, or water leaks to turn
                into neighborhood emergencies, CivicPulse analyzes historical patterns across sectors
                to highlight emerging hotspots and guide field crews where they are needed most.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm"
                  style={{ backgroundColor: "var(--accent-primary)" }}
                >
                  Sign In to Get Started
                </Link>
                <Link
                  href="/map"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border px-5 py-2.5 text-sm font-semibold text-aurora-text"
                  style={{ backgroundColor: "var(--bg-card)" }}
                >
                  View Gurugram Issue Map
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 lg:col-span-5">
              <div className="aurora-card p-4">
                <p className="text-xs font-semibold text-aurora-muted">Spike Alerts</p>
                <p className="mt-1 text-lg font-bold text-aurora-text">Real-Time</p>
                <p className="mt-1 text-xs text-aurora-muted">Detects sudden sector surges</p>
              </div>
              <div className="aurora-card p-4">
                <p className="text-xs font-semibold text-aurora-muted">Weekly Forecast</p>
                <p className="mt-1 text-lg font-bold text-aurora-text">Sector Risk</p>
                <p className="mt-1 text-xs text-aurora-muted">Guides preventive dispatch</p>
              </div>
              <div className="aurora-card p-4">
                <p className="text-xs font-semibold text-aurora-muted">Coverage</p>
                <p className="mt-1 text-lg font-bold text-aurora-text">6 Departments</p>
                <p className="mt-1 text-xs text-aurora-muted">Roads, Water, Power &amp; more</p>
              </div>
              <div className="aurora-card p-4">
                <p className="text-xs font-semibold text-aurora-muted">Transparency</p>
                <p className="mt-1 text-lg font-bold text-aurora-text">Full Timeline</p>
                <p className="mt-1 text-xs text-aurora-muted">Live resident status updates</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function ImpactStatCard({
  label,
  value,
  sub,
  tint,
  icon: Icon
}: {
  label: string;
  value: string;
  sub: string;
  tint: string;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="aurora-card aurora-card-hover p-5" style={{ backgroundColor: tint }}>
      <div className="flex items-start justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-aurora-text/80">
          {label}
        </p>
        <span
          className="flex h-9 w-9 items-center justify-center rounded-xl"
          style={{ backgroundColor: "var(--bg-card)" }}
        >
          <Icon className="h-4 w-4 text-aurora-primary" />
        </span>
      </div>
      <p className="mt-3 text-2xl font-extrabold text-aurora-text sm:text-3xl">{value}</p>
      <p className="mt-1 text-xs text-aurora-text/75">{sub}</p>
    </div>
  );
}
