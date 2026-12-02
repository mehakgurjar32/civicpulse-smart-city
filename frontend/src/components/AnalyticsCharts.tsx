"use client";

import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import type {
  AnalyticsOverviewResponse,
  HotspotDto,
  PredictionDto
} from "@/lib/types";
import { useTheme } from "./ThemeProvider";
import { EmptyState, ErrorBanner, SkeletonCard } from "./UiStates";

interface AnalyticsChartsProps {
  overview: AnalyticsOverviewResponse | null;
  hotspots: HotspotDto[];
  predictions: PredictionDto[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

const LIGHT_PALETTE = [
  "#4169A1",
  "#7B73C6",
  "#4AA688",
  "#E59C68",
  "#D4AD42",
  "#C97A9E",
  "#6B9BD2"
];

const DARK_PALETTE = [
  "#718FC5",
  "#8B83C9",
  "#72BBA3",
  "#D2A9A0",
  "#D4BD7B",
  "#B98AB0",
  "#8DB5E6"
];

export function AnalyticsCharts({
  overview,
  hotspots,
  predictions,
  loading,
  error,
  onRetry
}: AnalyticsChartsProps) {
  const { theme } = useTheme();
  const palette = theme === "dark" ? DARK_PALETTE : LIGHT_PALETTE;
  const gridStroke = theme === "dark" ? "rgba(168,182,206,0.14)" : "rgba(65,105,161,0.12)";
  const axisTick = theme === "dark" ? "#A8B6CE" : "#71829B";
  const tooltipStyle = {
    backgroundColor: theme === "dark" ? "#1D2B45" : "#FFFFFF",
    borderColor: theme === "dark" ? "rgba(168,182,206,0.2)" : "rgba(65,105,161,0.16)",
    borderRadius: "14px",
    color: theme === "dark" ? "#DCE7F5" : "#293B57",
    fontSize: "12px"
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <SkeletonCard key={i} className="h-80" />
        ))}
      </div>
    );
  }

  if (error) {
    return <ErrorBanner message={error} onRetry={onRetry} />;
  }

  if (!overview || overview.kpis.totalComplaints === 0) {
    return (
      <EmptyState
        title="No analytics data for selected filters"
        description="Try widening the date range or selecting All Categories to view trend and resolution charts."
      />
    );
  }

  const predVsActual = predictions.filter((p) => p.actualVolume !== null);
  const nextWeekHotspots = predictions.filter((p) => p.actualVolume === null);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* 1. Complaint Trends — Line Chart */}
      <ChartCard
        title="1. Daily Complaint Trends"
        subtitle="Reported vs resolved volume over recent days"
        accentTint="var(--tint-sky)"
      >
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={overview.dailyTrends}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
            <XAxis dataKey="period" tick={{ fill: axisTick, fontSize: 11 }} minTickGap={20} />
            <YAxis tick={{ fill: axisTick, fontSize: 11 }} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Line
              type="monotone"
              dataKey="count"
              name="Reported"
              stroke={palette[0]}
              strokeWidth={2.5}
              dot={false}
            />
            <Line
              type="monotone"
              dataKey="resolvedCount"
              name="Resolved"
              stroke={palette[2]}
              strokeWidth={2.5}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 2. Category Distribution — Donut Chart */}
      <ChartCard
        title="2. Category Distribution"
        subtitle="Share of civic issues across urban categories"
        accentTint="var(--tint-lavender)"
      >
        <ResponsiveContainer width="100%" height={260}>
          <PieChart>
            <Pie
              data={overview.categoryDistribution}
              dataKey="count"
              nameKey="category"
              cx="50%"
              cy="50%"
              innerRadius={58}
              outerRadius={92}
              paddingAngle={3}
            >
              {overview.categoryDistribution.map((_, idx) => (
                <Cell key={idx} fill={palette[idx % palette.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: "11px" }} />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 3. Complaint Statuses — Bar Chart */}
      <ChartCard
        title="3. Complaint Statuses"
        subtitle="Current workflow stage distribution"
        accentTint="var(--tint-mint)"
      >
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={overview.statusDistribution}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
            <XAxis dataKey="status" tick={{ fill: axisTick, fontSize: 11 }} />
            <YAxis tick={{ fill: axisTick, fontSize: 11 }} />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar dataKey="count" name="Complaints" radius={[10, 10, 0, 0]}>
              {overview.statusDistribution.map((_, idx) => (
                <Cell key={idx} fill={palette[idx % palette.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 4. Department Performance — Horizontal Bar Chart */}
      <ChartCard
        title="4. Department Performance"
        subtitle="Average resolution hours by municipal department"
        accentTint="var(--tint-peach)"
      >
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={overview.departmentPerformance} layout="vertical" margin={{ left: 24 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
            <XAxis type="number" tick={{ fill: axisTick, fontSize: 11 }} unit="h" />
            <YAxis
              type="category"
              dataKey="department"
              width={130}
              tick={{ fill: axisTick, fontSize: 11 }}
            />
            <Tooltip contentStyle={tooltipStyle} />
            <Bar
              dataKey="avgResolutionHours"
              name="Avg Resolution (hrs)"
              fill={palette[3]}
              radius={[0, 10, 10, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 5. Monthly Complaint Volume — Area Chart */}
      <ChartCard
        title="5. Monthly Complaint Volume"
        subtitle="6-month civic volume trajectory"
        accentTint="var(--tint-periwinkle)"
      >
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={overview.monthlyTrends}>
            <defs>
              <linearGradient id="auroraArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={palette[1]} stopOpacity={0.5} />
                <stop offset="95%" stopColor={palette[1]} stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
            <XAxis dataKey="period" tick={{ fill: axisTick, fontSize: 11 }} />
            <YAxis tick={{ fill: axisTick, fontSize: 11 }} />
            <Tooltip contentStyle={tooltipStyle} />
            <Area
              type="monotone"
              dataKey="count"
              name="Monthly Complaints"
              stroke={palette[1]}
              fill="url(#auroraArea)"
              strokeWidth={2.5}
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 6. Resolution Time Trends */}
      <ChartCard
        title="6. Resolution Time Trends"
        subtitle="Average hours to close complaints per month"
        accentTint="var(--tint-butter)"
      >
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={overview.monthlyTrends}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
            <XAxis dataKey="period" tick={{ fill: axisTick, fontSize: 11 }} />
            <YAxis tick={{ fill: axisTick, fontSize: 11 }} unit="h" />
            <Tooltip contentStyle={tooltipStyle} />
            <Line
              type="monotone"
              dataKey="avgResolutionHours"
              name="Avg Resolution Hours"
              stroke={palette[4]}
              strokeWidth={2.8}
              dot={{ r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 7. Predicted vs Actual Volumes */}
      <ChartCard
        title="7. Predicted vs Actual Weekly Volumes"
        subtitle={
          predVsActual.length > 0 && predVsActual[0].evalRmse !== null
            ? `Backtest RMSE: ${predVsActual[0].evalRmse} · Fit R²: ${predVsActual[0].evalR2}`
            : "Weekly forecast accuracy comparison across historical complaints"
        }
        accentTint="var(--tint-sky)"
      >
        {predVsActual.length === 0 ? (
          <div className="flex h-[260px] items-center justify-center text-center text-sm text-aurora-muted">
            Run Predictive Analytics to populate historical validation metrics.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={predVsActual}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="forecastPeriod" tick={{ fill: axisTick, fontSize: 11 }} />
              <YAxis tick={{ fill: axisTick, fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="actualVolume" name="Actual Weekly" fill={palette[0]} radius={[8, 8, 0, 0]} />
              <Line
                type="monotone"
                dataKey="predictedVolume"
                name="Forecasted"
                stroke={palette[5]}
                strokeWidth={2.5}
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}
      </ChartCard>

      {/* 8. Regional Hotspot Intensity & Emerging Spikes */}
      <ChartCard
        title="8. Sector Hotspot Intensity (7-Day vs Baseline)"
        subtitle="Top Gurugram sector-category clusters compared with weekly averages"
        accentTint="var(--tint-blush)"
      >
        {hotspots.length === 0 && nextWeekHotspots.length === 0 ? (
          <div className="flex h-[260px] items-center justify-center text-center text-sm text-aurora-muted">
            No hotspot clusters available for current filter.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={hotspots.slice(0, 7)}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
              <XAxis dataKey="region" tick={{ fill: axisTick, fontSize: 10 }} />
              <YAxis tick={{ fill: axisTick, fontSize: 11 }} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="complaintCount" name="Recent 7d" fill={palette[5]} radius={[8, 8, 0, 0]} />
              <Bar dataKey="baselineWeeklyAvg" name="Weekly Baseline" fill={palette[2]} radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartCard>
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  accentTint,
  children
}: {
  title: string;
  subtitle: string;
  accentTint: string;
  children: React.ReactNode;
}) {
  return (
    <div className="aurora-card p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-aurora-text">{title}</h3>
          <p className="text-xs text-aurora-muted">{subtitle}</p>
        </div>
        <span
          className="h-3 w-8 shrink-0 rounded-full"
          style={{ backgroundColor: accentTint }}
          aria-hidden="true"
        />
      </div>
      {children}
    </div>
  );
}
