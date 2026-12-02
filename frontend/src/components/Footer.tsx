import React from "react";
import Link from "next/link";
import { Building2, Mail, Phone, ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer
      className="mt-16 border-t"
      style={{
        backgroundColor: "var(--bg-secondary)",
        borderColor: "var(--border-subtle)"
      }}
    >
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="space-y-3 md:col-span-2">
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
                style={{ backgroundColor: "var(--accent-primary)" }}
              >
                <Building2 className="h-5 w-5" />
              </span>
              <span className="text-lg font-bold text-aurora-text">CivicPulse</span>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-aurora-muted">
              Turning everyday civic complaints into intelligent insights for cleaner, safer, and
              more responsive neighborhoods across Gurugram.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium text-aurora-text"
                 style={{ backgroundColor: "var(--tint-butter)" }}>
              <ShieldCheck className="h-3.5 w-3.5 text-aurora-primary" />
              Sample city metrics shown include demonstration data.
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-aurora-text">
              Platform
            </h3>
            <ul className="space-y-2 text-sm text-aurora-muted">
              <li>
                <Link href="/map" className="hover:text-aurora-primary transition">
                  Community Issue Map
                </Link>
              </li>
              <li>
                <Link href="/citizen" className="hover:text-aurora-primary transition">
                  Citizen Portal
                </Link>
              </li>
              <li>
                <Link href="/citizen/report" className="hover:text-aurora-primary transition">
                  Report an Issue
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-aurora-primary transition">
                  Municipal Analytics
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-aurora-text">
              Civic Support
            </h3>
            <ul className="space-y-2.5 text-sm text-aurora-muted">
              <li>
                <a
                  href="mailto:support@civicpulse.in"
                  className="inline-flex items-center gap-2 hover:text-aurora-primary transition"
                >
                  <Mail className="h-4 w-4 text-aurora-primary" />
                  support@civicpulse.in
                </a>
              </li>
              <li>
                <a
                  href="tel:+911242345600"
                  className="inline-flex items-center gap-2 hover:text-aurora-primary transition"
                >
                  <Phone className="h-4 w-4 text-aurora-primary" />
                  +91 124 234 5600
                </a>
              </li>
              <li>
                <Link href="/login" className="hover:text-aurora-primary transition">
                  Officer &amp; Citizen Sign In
                </Link>
              </li>
              <li>
                <Link href="/forgot-password" className="hover:text-aurora-primary transition">
                  Reset Password
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div
          className="mt-10 flex flex-col items-center justify-between gap-3 border-t pt-6 text-xs text-aurora-muted sm:flex-row"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <p>© {new Date().getFullYear()} CivicPulse · Gurugram Smart Civic Services.</p>
          <p>Citizen Reporting · Department Dispatch · Predictive Hotspot Insights</p>
        </div>
      </div>
    </footer>
  );
}
