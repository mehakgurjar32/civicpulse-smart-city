import { describe, expect, it } from "vitest";
import { CATEGORIES, NEIGHBORHOODS, PRIORITIES, STATUSES } from "@/lib/types";
import { ApiError } from "@/lib/api";

describe("CivicPulse Frontend Domain & API Error Contracts", () => {
  it("defines all 7 civic issue categories", () => {
    expect(CATEGORIES).toEqual([
      "Roads and potholes",
      "Garbage and sanitation",
      "Water leakage",
      "Drainage",
      "Streetlights",
      "Public infrastructure",
      "Other"
    ]);
  });

  it("defines the 5-stage complaint workflow statuses in exact order", () => {
    expect(STATUSES).toEqual([
      "Pending",
      "Under Review",
      "Assigned",
      "In Progress",
      "Resolved"
    ]);
  });

  it("defines priorities and neighborhoods", () => {
    expect(PRIORITIES).toContain("Critical");
    expect(NEIGHBORHOODS).toContain("Sushant Lok Phase 1");
  });

  it("preserves HTTP status and safe error code in ApiError", () => {
    const err = new ApiError("Rate limit exceeded", 429, "RATE_LIMITED");
    expect(err.status).toBe(429);
    expect(err.code).toBe("RATE_LIMITED");
    expect(err.message).toBe("Rate limit exceeded");
  });
});
