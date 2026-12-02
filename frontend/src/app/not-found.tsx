import React from "react";
import Link from "next/link";
import { Compass, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-3xl flex-col items-center justify-center px-4 py-16 text-center">
      <div
        className="aurora-card w-full max-w-lg p-8 sm:p-10"
        style={{ backgroundColor: "var(--bg-card)" }}
      >
        <div
          className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl"
          style={{ backgroundColor: "var(--tint-lavender)" }}
        >
          <Compass className="h-8 w-8 text-aurora-primary" />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-aurora-primary">
          Error 404
        </p>
        <h1 className="mt-2 text-2xl font-bold text-aurora-text sm:text-3xl">
          Page Not Found
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-aurora-muted">
          The civic page or report link you followed does not exist or may have been moved.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm"
            style={{ backgroundColor: "var(--accent-primary)" }}
          >
            <Home className="h-4 w-4" />
            Back to Home
          </Link>
          <Link
            href="/map"
            className="inline-flex items-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-semibold text-aurora-text"
            style={{ backgroundColor: "var(--bg-secondary)" }}
          >
            Explore Community Map
          </Link>
        </div>
      </div>
    </div>
  );
}
