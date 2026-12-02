"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, Crosshair, MapPin, Send, UploadCloud } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { api, ApiError } from "@/lib/api";
import { CATEGORIES, NEIGHBORHOODS, PRIORITIES, type ComplaintDetailDto } from "@/lib/types";
import { LeafletMap } from "@/components/LeafletMap";
import { ErrorBanner, SkeletonCard } from "@/components/UiStates";

const NEIGHBORHOOD_COORDS: Record<string, [number, number]> = {
  "Sector 14": [28.4718, 77.0439],
  "Sector 4": [28.4715, 77.0076],
  "Sector 7": [28.4638, 77.0155],
  "Sector 15": [28.4581, 77.0398],
  "Civil Lines & Sadar Bazaar": [28.4602, 77.0266],
  "Rajendra Park": [28.491, 77.004],
  "Palam Vihar": [28.5103, 77.0322],
  "Sector 22 & 23": [28.5042, 77.0545],
  "DLF Phase 1": [28.4727, 77.1014],
  "DLF Phase 2": [28.4872, 77.0865],
  "DLF Phase 3 (CyberHub)": [28.4945, 77.0912],
  "DLF Phase 4": [28.4655, 77.0842],
  "DLF Phase 5 (Golf Course Rd)": [28.4422, 77.1008],
  "Sushant Lok Phase 1": [28.4586, 77.0792],
  "Sector 29 (HUDA City Centre)": [28.4685, 77.063],
  "MG Road (Sikanderpur)": [28.4806, 77.0897],
  "Udyog Vihar (Phase 1-5)": [28.5018, 77.0794],
  "Sector 45 & 46": [28.4425, 77.0665],
  "Sohna Road (Sector 49)": [28.4126, 77.0438],
  "Nirvana Country (Sector 50)": [28.4165, 77.0642],
  "Golf Course Ext (Sec 56-58)": [28.4215, 77.1035],
  "Badshahpur (Sector 66-68)": [28.3895, 77.0535],
  "Dwarka Expy (Sec 102-109)": [28.4965, 76.9825],
  "New Gurugram (Sec 82-84)": [28.3945, 76.956]
};

export default function ReportIssuePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [priority, setPriority] = useState<string>("Medium");
  const [neighborhood, setNeighborhood] = useState<string>(NEIGHBORHOODS[0]);
  const [addressText, setAddressText] = useState("");
  const [coords, setCoords] = useState<[number, number]>([28.4718, 77.0439]);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadToken, setUploadToken] = useState<string | undefined>(undefined);
  const [uploading, setUploading] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<ComplaintDetailDto | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleNeighborhoodChange = (nb: string) => {
    setNeighborhood(nb);
    if (NEIGHBORHOOD_COORDS[nb]) {
      setCoords(NEIGHBORHOOD_COORDS[nb]);
    }
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser. Click the map directly to place a pin.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords([Number(pos.coords.latitude.toFixed(6)), Number(pos.coords.longitude.toFixed(6))]);
        setError(null);
      },
      () => {
        setError("Location permission denied. You can click directly on the OpenStreetMap to set coordinates.");
      }
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Only JPEG, PNG, and WebP images are allowed.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image file size must not exceed 5 MB.");
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));

    setUploading(true);
    try {
      const up = await api.uploadImage(file);
      setUploadToken(up.uploadToken);
    } catch (err) {
      setUploadToken(undefined);
      setError(err instanceof ApiError ? err.message : "Image upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 5) {
      setError("Issue title must be at least 5 characters.");
      return;
    }
    if (description.trim().length < 10) {
      setError("Please describe the issue in at least 10 characters.");
      return;
    }
    if (addressText.trim().length < 4) {
      setError("Please enter a street address or landmark.");
      return;
    }

    setSubmitting(true);
    try {
      const detail = await api.createComplaint({
        title: title.trim(),
        description: description.trim(),
        category,
        addressText: addressText.trim(),
        neighborhood,
        latitude: coords[0],
        longitude: coords[1],
        priority,
        uploadToken
      });
      setCreated(detail);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to submit complaint.");
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10">
        <SkeletonCard className="h-96" />
      </div>
    );
  }

  if (created) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <div className="aurora-card p-8 text-center" style={{ backgroundColor: "var(--tint-mint)" }}>
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-sm">
            <CheckCircle2 className="h-9 w-9 text-emerald-600" />
          </div>
          <p className="text-xs font-bold uppercase tracking-widest text-aurora-primary">
            Complaint Logged
          </p>
          <h1 className="mt-2 text-2xl font-bold text-aurora-text">
            Thank you! Report Submitted
          </h1>
          <p className="mt-2 text-sm text-aurora-text/85">
            Unique Tracking ID:{" "}
            <strong className="rounded-lg bg-white/80 px-2.5 py-1 text-aurora-primary">
              {created.complaint.trackingCode}
            </strong>
          </p>
          <p className="mt-3 text-xs text-aurora-text/75">
            Current Status: <strong>{created.complaint.status}</strong> · Coordinates:{" "}
            {created.complaint.latitude}, {created.complaint.longitude}
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              href={`/citizen/complaints/${created.complaint.id}`}
              className="rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
              style={{ backgroundColor: "var(--accent-primary)" }}
            >
              Track This Complaint
            </Link>
            <button
              type="button"
              onClick={() => {
                setCreated(null);
                setTitle("");
                setDescription("");
                setAddressText("");
                setSelectedFile(null);
                setPreviewUrl(null);
                setUploadToken(undefined);
              }}
              className="rounded-xl border px-5 py-2.5 text-sm font-semibold text-aurora-text"
              style={{ backgroundColor: "var(--bg-card)" }}
            >
              Submit Another Issue
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-aurora-primary"
          style={{ backgroundColor: "var(--tint-peach)" }}
        >
          <Camera className="h-3.5 w-3.5" />
          New Civic Report
        </span>
        <h1 className="mt-2 text-2xl font-bold text-aurora-text sm:text-3xl">
          Report a Civic Issue
        </h1>
        <p className="mt-1 text-sm text-aurora-muted">
          Provide clear details, attach photographic evidence, and pin the exact OpenStreetMap location.
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="aurora-card space-y-4 p-6 lg:col-span-7">
          <div>
            <label htmlFor="rep-title" className="mb-1.5 block text-sm font-medium text-aurora-text">
              Issue Title *
            </label>
            <input
              id="rep-title"
              type="text"
              required
              minLength={5}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Deep pothole near Sector 14 Market crossing"
              className="w-full rounded-xl border bg-transparent px-4 py-2.5 text-sm text-aurora-text outline-none focus:ring-2 focus:ring-aurora-primary"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="rep-cat" className="mb-1.5 block text-sm font-medium text-aurora-text">
                Category *
              </label>
              <select
                id="rep-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm text-aurora-text"
                style={{ backgroundColor: "var(--bg-card)" }}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rep-prio" className="mb-1.5 block text-sm font-medium text-aurora-text">
                Urgency Estimate
              </label>
              <select
                id="rep-prio"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm text-aurora-text"
                style={{ backgroundColor: "var(--bg-card)" }}
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="rep-desc" className="mb-1.5 block text-sm font-medium text-aurora-text">
              Description *
            </label>
            <textarea
              id="rep-desc"
              required
              minLength={10}
              maxLength={2500}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe size, safety hazard, or how long the issue has persisted..."
              className="w-full rounded-xl border bg-transparent px-4 py-2.5 text-sm text-aurora-text outline-none focus:ring-2 focus:ring-aurora-primary"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="rep-nb" className="mb-1.5 block text-sm font-medium text-aurora-text">
                Neighborhood / Ward
              </label>
              <select
                id="rep-nb"
                value={neighborhood}
                onChange={(e) => handleNeighborhoodChange(e.target.value)}
                className="w-full rounded-xl border px-3.5 py-2.5 text-sm text-aurora-text"
                style={{ backgroundColor: "var(--bg-card)" }}
              >
                {NEIGHBORHOODS.map((nb) => (
                  <option key={nb} value={nb}>{nb}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rep-addr" className="mb-1.5 block text-sm font-medium text-aurora-text">
                Street Address / Landmark *
              </label>
              <input
                id="rep-addr"
                type="text"
                required
                minLength={4}
                maxLength={255}
                value={addressText}
                onChange={(e) => setAddressText(e.target.value)}
                placeholder="Plot 42, Old Delhi Road, Sector 14, Gurugram"
                className="w-full rounded-xl border bg-transparent px-4 py-2.5 text-sm text-aurora-text outline-none focus:ring-2 focus:ring-aurora-primary"
              />
            </div>
          </div>

          {/* Photo Upload */}
          <div>
            <label htmlFor="rep-file" className="mb-1.5 block text-sm font-medium text-aurora-text">
              Evidence Photo (JPEG, PNG, WebP · max 5 MB)
            </label>
            <label
              htmlFor="rep-file"
              className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition hover:opacity-90"
              style={{ backgroundColor: "var(--bg-main)" }}
            >
              <UploadCloud className="h-7 w-7 text-aurora-primary" />
              <span className="mt-2 text-xs font-semibold text-aurora-text">
                {uploading
                  ? "Verifying image signature..."
                  : selectedFile
                  ? `${selectedFile.name} (${Math.round(selectedFile.size / 1024)} KB)`
                  : "Click to upload a photo"}
              </span>
              <input
                id="rep-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            {previewUrl && (
              <div className="mt-3 overflow-hidden rounded-2xl border">
                <img
                  src={previewUrl}
                  alt="Preview of uploaded civic issue photo"
                  className="max-h-52 w-full object-cover"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting || uploading}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
            style={{ backgroundColor: "var(--accent-primary)" }}
          >
            <Send className="h-4 w-4" />
            {submitting ? "Submitting Report..." : "Submit Civic Complaint"}
          </button>
        </div>

        {/* Map Picker */}
        <div className="aurora-card flex flex-col justify-between p-5 lg:col-span-5">
          <div>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-aurora-text">
                <MapPin className="h-4 w-4 text-aurora-primary" />
                Pin Exact Location
              </h2>
              <button
                type="button"
                onClick={handleUseGps}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold text-aurora-primary"
                style={{ backgroundColor: "var(--tint-sky)" }}
              >
                <Crosshair className="h-3.5 w-3.5" />
                Use My GPS
              </button>
            </div>
            <p className="mb-3 text-xs text-aurora-muted">
              Click anywhere on the OpenStreetMap below to drop the exact issue pin.
            </p>
            <LeafletMap
              center={coords}
              zoom={14}
              selectable
              selectedPosition={coords}
              onSelectPosition={(lat, lng) => setCoords([lat, lng])}
              heightClass="h-[360px]"
            />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl border p-3" style={{ backgroundColor: "var(--bg-main)" }}>
              <span className="block text-[11px] font-semibold uppercase text-aurora-muted">Latitude</span>
              <input
                type="number"
                step="0.000001"
                value={coords[0]}
                onChange={(e) => setCoords([Number(e.target.value), coords[1]])}
                aria-label="Latitude"
                className="mt-1 w-full bg-transparent text-sm font-bold text-aurora-text outline-none"
              />
            </div>
            <div className="rounded-xl border p-3" style={{ backgroundColor: "var(--bg-main)" }}>
              <span className="block text-[11px] font-semibold uppercase text-aurora-muted">Longitude</span>
              <input
                type="number"
                step="0.000001"
                value={coords[1]}
                onChange={(e) => setCoords([coords[0], Number(e.target.value)])}
                aria-label="Longitude"
                className="mt-1 w-full bg-transparent text-sm font-bold text-aurora-text outline-none"
              />
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
