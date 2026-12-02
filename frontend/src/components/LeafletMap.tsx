"use client";

import React, { useEffect, useRef } from "react";
import type L from "leaflet";

export interface MapMarkerItem {
  id: string;
  title: string;
  category: string;
  status: string;
  priority: string;
  trackingCode?: string;
  neighborhood?: string | null;
  latitude: number;
  longitude: number;
}

export interface MapHotspotItem {
  region: string;
  category: string;
  latitude: number;
  longitude: number;
  complaintCount: number;
  baselineWeeklyAvg: number;
  zScore: number;
  isAnomaly: boolean;
}

interface LeafletMapProps {
  center?: [number, number];
  zoom?: number;
  markers?: MapMarkerItem[];
  hotspots?: MapHotspotItem[];
  selectable?: boolean;
  selectedPosition?: [number, number] | null;
  onSelectPosition?: (lat: number, lng: number) => void;
  heightClass?: string;
}

const STATUS_COLORS: Record<string, string> = {
  Pending: "#D4A017",
  "Under Review": "#8B83C9",
  Assigned: "#4169A1",
  "In Progress": "#D97B48",
  Resolved: "#3B9B78"
};

export function LeafletMap({
  center = [28.4595, 77.0266],
  zoom = 11,
  markers = [],
  hotspots = [],
  selectable = false,
  selectedPosition = null,
  onSelectPosition,
  heightClass = "h-[420px]"
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const selectedMarkerRef = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    let cancelled = false;
    let mapInstance: L.Map | null = null;

    async function initMap() {
      if (!containerRef.current || mapRef.current) return;
      const leaflet = (await import("leaflet")).default;
      if (cancelled || !containerRef.current) return;

      mapInstance = leaflet.map(containerRef.current, {
        center,
        zoom,
        scrollWheelZoom: true
      });

      leaflet
        .tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
          maxZoom: 19
        })
        .addTo(mapInstance);

      const group = leaflet.layerGroup().addTo(mapInstance);
      mapRef.current = mapInstance;
      layerGroupRef.current = group;

      if (selectable && onSelectPosition) {
        mapInstance.on("click", (e: L.LeafletMouseEvent) => {
          onSelectPosition(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
        });
      }
    }

    initMap();

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
        selectedMarkerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let active = true;
    async function renderLayers() {
      if (!mapRef.current || !layerGroupRef.current) return;
      const leaflet = (await import("leaflet")).default;
      if (!active || !layerGroupRef.current) return;

      const group = layerGroupRef.current;
      group.clearLayers();

      markers.forEach((m) => {
        const color = STATUS_COLORS[m.status] || "#4169A1";
        const circle = leaflet.circleMarker([m.latitude, m.longitude], {
          radius: 8,
          color: "#FFFFFF",
          weight: 2,
          fillColor: color,
          fillOpacity: 0.9
        });
        const safeTitle = escapeHtml(m.title);
        const safeCat = escapeHtml(m.category);
        const safeStatus = escapeHtml(m.status);
        const safeNb = escapeHtml(m.neighborhood || "Urban Area");
        const safeCode = escapeHtml(m.trackingCode || "");
        circle.bindPopup(
          `<div style="min-width:190px;font-size:12px;line-height:1.45">
            ${safeCode ? `<div style="font-weight:700;color:#4169A1;margin-bottom:2px">${safeCode}</div>` : ""}
            <div style="font-weight:600;margin-bottom:4px">${safeTitle}</div>
            <div><strong>Category:</strong> ${safeCat}</div>
            <div><strong>Status:</strong> ${safeStatus}</div>
            <div><strong>Area:</strong> ${safeNb}</div>
          </div>`
        );
        circle.addTo(group);
      });

      hotspots.forEach((h) => {
        const radiusMeters = Math.min(1100, Math.max(240, h.complaintCount * 28));
        const color = h.isAnomaly ? "#E11D48" : "#4169A1";
        const fillColor = h.isAnomaly ? "#F5D8E8" : "#C6DFFF";
        const ring = leaflet.circle([h.latitude, h.longitude], {
          radius: radiusMeters,
          color,
          weight: h.isAnomaly ? 2.5 : 1.5,
          fillColor: h.isAnomaly ? "#FB7185" : fillColor,
          fillOpacity: h.isAnomaly ? 0.35 : 0.25
        });
        ring.bindPopup(
          `<div style="min-width:200px;font-size:12px;line-height:1.5">
            <div style="font-weight:700;color:${h.isAnomaly ? "#E11D48" : "#4169A1"}">${
              h.isAnomaly ? "Emerging Anomaly Hotspot" : "Civic Hotspot Cluster"
            }</div>
            <div><strong>Region:</strong> ${escapeHtml(h.region)}</div>
            <div><strong>Category:</strong> ${escapeHtml(h.category)}</div>
            <div><strong>7-Day Volume:</strong> ${h.complaintCount} (Baseline: ${h.baselineWeeklyAvg}/wk)</div>
            <div><strong>Z-Score:</strong> ${h.zScore}</div>
          </div>`
        );
        ring.addTo(group);
      });

      if (selectedPosition) {
        const pin = leaflet.circleMarker(selectedPosition, {
          radius: 10,
          color: "#FFFFFF",
          weight: 3,
          fillColor: "#4169A1",
          fillOpacity: 1
        });
        pin.bindPopup("Selected complaint location");
        pin.addTo(group);
        selectedMarkerRef.current = pin;
        mapRef.current?.panTo(selectedPosition);
      }
    }

    renderLayers();
    return () => {
      active = false;
    };
  }, [markers, hotspots, selectedPosition]);

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded-2xl border ${heightClass}`}
      style={{ borderColor: "var(--border-subtle)" }}
    />
  );
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
