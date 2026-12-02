import type {
  AnalyticsOverviewResponse,
  AnnouncementDto,
  AuthResponse,
  AuthUser,
  ComplaintDetailDto,
  ComplaintSummaryDto,
  DepartmentDto,
  HotspotDto,
  NotificationDto,
  OfficerDto,
  PredictionDto,
  PublicMapIssueDto,
  UploadResponseDto
} from "./types";

const TOKEN_STORAGE_KEY = "civicpulse_token";

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = "API_ERROR") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers || {});
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      headers,
      credentials: "include"
    });
  } catch {
    throw new ApiError("Network error: unable to reach CivicPulse API server.", 0, "NETWORK_ERROR");
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const errObj = data as { error?: string; code?: string } | null;
    const message = errObj?.error || `Request failed (${res.status})`;
    const code = errObj?.code || "HTTP_ERROR";
    throw new ApiError(message, res.status, code);
  }

  return data as T;
}

export const api = {
  health: () => request<{ status: string; database: string; service: string }>("/api/health"),

  // Auth
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    phone?: string;
    neighborhood?: string;
  }) => request<AuthResponse>("/api/auth/register", { method: "POST", body: JSON.stringify(payload) }),

  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>("/api/auth/login", { method: "POST", body: JSON.stringify(payload) }),

  logout: () => request<{ message: string }>("/api/auth/logout", { method: "POST" }),

  forgotPassword: (email: string) =>
    request<{ message: string; demoResetToken?: string }>("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email })
    }),

  resetPassword: (payload: { token: string; newPassword: string }) =>
    request<{ message: string }>("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(payload)
    }),

  me: () => request<AuthUser>("/api/auth/me"),

  updateProfile: (payload: { fullName: string; phone?: string; neighborhood?: string }) =>
    request<AuthUser>("/api/auth/profile", { method: "PUT", body: JSON.stringify(payload) }),

  // Uploads
  uploadImage: (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    return request<UploadResponseDto>("/api/uploads", { method: "POST", body: fd });
  },

  // Complaints
  listComplaints: (params: Record<string, string | number | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "") qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<ComplaintSummaryDto[]>(`/api/complaints${suffix}`);
  },

  listPublicMapIssues: (params: Record<string, string | number | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== "") qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<PublicMapIssueDto[]>(`/api/complaints/public${suffix}`);
  },

  getComplaintDetail: (id: string) => request<ComplaintDetailDto>(`/api/complaints/${id}`),

  createComplaint: (payload: {
    title: string;
    description: string;
    category: string;
    addressText: string;
    neighborhood?: string;
    latitude: number;
    longitude: number;
    priority?: string;
    uploadToken?: string;
  }) => request<ComplaintDetailDto>("/api/complaints", { method: "POST", body: JSON.stringify(payload) }),

  updateComplaintStatus: (
    id: string,
    payload: { status: string; notes?: string; resolutionNotes?: string }
  ) => request<ComplaintDetailDto>(`/api/complaints/${id}/status`, { method: "PATCH", body: JSON.stringify(payload) }),

  assignComplaint: (
    id: string,
    payload: { departmentId: number; officerId?: string; priority?: string; notes?: string }
  ) => request<ComplaintDetailDto>(`/api/complaints/${id}/assign`, { method: "PATCH", body: JSON.stringify(payload) }),

  // Admin & Notifications
  listDepartments: () => request<DepartmentDto[]>("/api/departments"),
  createDepartment: (payload: {
    code: string;
    name: string;
    description: string;
    contactEmail?: string;
    slaHours: number;
  }) => request<DepartmentDto>("/api/departments", { method: "POST", body: JSON.stringify(payload) }),

  listOfficers: () => request<OfficerDto[]>("/api/officers"),
  createOfficer: (payload: {
    fullName: string;
    email: string;
    password: string;
    departmentId: number;
    badgeNumber: string;
    title: string;
  }) => request<OfficerDto>("/api/officers", { method: "POST", body: JSON.stringify(payload) }),

  listNotifications: () => request<NotificationDto[]>("/api/notifications"),
  markNotificationRead: (id: string) =>
    request<{ message: string }>(`/api/notifications/${id}/read`, { method: "PATCH" }),
  markAllNotificationsRead: () =>
    request<{ message: string }>("/api/notifications/read-all", { method: "POST" }),

  listAnnouncements: () => request<AnnouncementDto[]>("/api/announcements"),

  // Analytics & Spark
  getAnalyticsOverview: (params: { category?: string; days?: number } = {}) => {
    const qs = new URLSearchParams();
    if (params.category) qs.set("category", params.category);
    if (params.days) qs.set("days", String(params.days));
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<AnalyticsOverviewResponse>(`/api/analytics/overview${suffix}`);
  },

  getHotspots: (category?: string) => {
    const suffix = category ? `?category=${encodeURIComponent(category)}` : "";
    return request<HotspotDto[]>(`/api/analytics/hotspots${suffix}`);
  },

  getPredictions: (category?: string) => {
    const suffix = category ? `?category=${encodeURIComponent(category)}` : "";
    return request<PredictionDto[]>(`/api/analytics/predictions${suffix}`);
  },

  runSparkPipeline: () => request<{ message: string }>("/api/analytics/run-spark", { method: "POST" })
};
