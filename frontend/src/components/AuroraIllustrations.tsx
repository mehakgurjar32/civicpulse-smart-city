import React from "react";
import { CheckCircle2, MapPin, TrendingUp } from "lucide-react";

export function CityHeroIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-xl select-none">
      {/* Soft decorative floating pastel shapes */}
      <div
        className="animate-float-slow pointer-events-none absolute -left-5 -top-5 h-24 w-24 rounded-full opacity-75 blur-sm"
        style={{ backgroundColor: "var(--pastel-butter)" }}
        aria-hidden="true"
      />
      <div
        className="animate-float-delayed pointer-events-none absolute -bottom-5 -right-3 h-28 w-28 rounded-full opacity-70 blur-sm"
        style={{ backgroundColor: "var(--pastel-mint)" }}
        aria-hidden="true"
      />

      <div
        className="aurora-card relative overflow-hidden p-3 sm:p-4"
        style={{ backgroundColor: "var(--bg-card)" }}
      >
        <div className="relative overflow-hidden rounded-2xl">
          <img
            src="/images/gurugram-cybercity-metro.jpg"
            alt="DLF Cyber City and Rapid Metro corridor in Gurugram"
            className="h-[290px] w-full object-cover sm:h-[340px]"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(21,30,53,0.06) 0%, rgba(21,30,53,0.45) 100%)"
            }}
          />

          {/* Top floating location pill */}
          <div
            className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold shadow-sm"
            style={{
              backgroundColor: "var(--bg-card)",
              color: "var(--text-primary)"
            }}
          >
            <MapPin className="h-3.5 w-3.5 text-aurora-primary" />
            Gurugram Municipal Network
          </div>

          {/* Bottom live status strip */}
          <div className="absolute bottom-3.5 left-3.5 right-3.5 grid grid-cols-2 gap-2.5">
            <div
              className="rounded-xl p-2.5 shadow-sm"
              style={{ backgroundColor: "color-mix(in srgb, var(--bg-card) 94%, transparent)" }}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-aurora-muted">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Active Resolution
              </div>
              <p className="mt-0.5 text-xs font-bold text-aurora-text">
                6 City Departments Linked
              </p>
            </div>
            <div
              className="rounded-xl p-2.5 shadow-sm"
              style={{ backgroundColor: "color-mix(in srgb, var(--bg-card) 94%, transparent)" }}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-aurora-muted">
                <TrendingUp className="h-3.5 w-3.5 text-aurora-primary" />
                Hotspot Intelligence
              </div>
              <p className="mt-0.5 text-xs font-bold text-aurora-text">
                24 Sectors Monitored Live
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
