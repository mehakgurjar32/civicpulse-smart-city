export type UserRole = "citizen" | "officer" | "admin";

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  phone: string | null;
  neighborhood: string | null;
  departmentId: number | null;
  departmentName: string | null;
  createdAt: string;
}

export interface AuthResponse {
  user: AuthUser;
  token: string;
  expiresInSeconds: number;
}

export interface ComplaintImageDto {
  id: string;
  url: string;
  originalFilename: string;
  mimeType: string;
  fileSizeBytes: number;
}

export interface StatusHistoryDto {
  id: string;
  previousStatus: string | null;
  newStatus: string;
  changedByName: string;
  notes: string | null;
  changedAt: string;
}

export interface ComplaintSummaryDto {
  id: string;
  trackingCode: string;
  title: string;
  description: string;
  category: string;
  status: string;
  priority: string;
  addressText: string;
  neighborhood: string | null;
  latitude: number;
  longitude: number;
  departmentId: number | null;
  departmentName: string | null;
  citizenName: string | null;
  resolutionNotes: string | null;
  isDemoData: boolean;
  submittedAt: string;
  resolvedAt: string | null;
  imageUrls: string[];
}

export interface ComplaintDetailDto {
  complaint: ComplaintSummaryDto;
  images: ComplaintImageDto[];
  history: StatusHistoryDto[];
}

export interface PublicMapIssueDto {
  id: string;
  trackingCode: string;
  title: string;
  category: string;
  status: string;
  priority: string;
  neighborhood: string | null;
  latitude: number;
  longitude: number;
  departmentName: string | null;
  isDemoData: boolean;
  submittedAt: string;
}

export interface DepartmentDto {
  id: number;
  code: string;
  name: string;
  description: string;
  contactEmail: string | null;
  slaHours: number;
  activeComplaints: number;
  resolvedComplaints: number;
}

export interface OfficerDto {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  departmentId: number;
  departmentName: string;
  badgeNumber: string;
  title: string;
  isAvailable: boolean;
}

export interface NotificationDto {
  id: string;
  complaintId: string | null;
  notificationType: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface AnnouncementDto {
  id: string;
  title: string;
  summary: string;
  departmentName: string | null;
  neighborhood: string | null;
  severity: string;
  isDemoData: boolean;
  publishedAt: string;
}

export interface OverviewKpis {
  totalComplaints: number;
  pendingComplaints: number;
  inProgressComplaints: number;
  resolvedComplaints: number;
  activeComplaints: number;
  highPriorityComplaints: number;
  avgResolutionHours: number;
  resolutionRatePercent: number;
  sparkLastRunAt: string | null;
  containsDemoData: boolean;
}

export interface TrendPoint {
  period: string;
  count: number;
  resolvedCount: number;
  avgResolutionHours: number;
}

export interface CategoryBreakdown {
  category: string;
  count: number;
  resolvedCount: number;
  avgResolutionHours: number;
}

export interface StatusBreakdown {
  status: string;
  count: number;
}

export interface DepartmentPerf {
  department: string;
  totalAssigned: number;
  resolved: number;
  avgResolutionHours: number;
  resolutionPercent: number;
}

export interface AnalyticsOverviewResponse {
  kpis: OverviewKpis;
  dailyTrends: TrendPoint[];
  monthlyTrends: TrendPoint[];
  categoryDistribution: CategoryBreakdown[];
  statusDistribution: StatusBreakdown[];
  departmentPerformance: DepartmentPerf[];
}

export interface HotspotDto {
  region: string;
  category: string;
  latitude: number;
  longitude: number;
  complaintCount: number;
  baselineWeeklyAvg: number;
  zScore: number;
  isAnomaly: boolean;
  historicalCount: number;
  growthPercent: number;
}

export interface PredictionDto {
  targetRegion: string;
  targetCategory: string;
  forecastPeriod: string;
  predictedVolume: number;
  actualVolume: number | null;
  confidenceLower: number | null;
  confidenceUpper: number | null;
  riskLevel: string;
  modelName: string;
  evalRmse: number | null;
  evalR2: number | null;
}

export interface UploadResponseDto {
  uploadToken: string;
  storedFilename: string;
  url: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
}

export const CATEGORIES = [
  "Roads and potholes",
  "Garbage and sanitation",
  "Water leakage",
  "Drainage",
  "Streetlights",
  "Public infrastructure",
  "Other"
] as const;

export const STATUSES = [
  "Pending",
  "Under Review",
  "Assigned",
  "In Progress",
  "Resolved"
] as const;

export const PRIORITIES = ["Low", "Medium", "High", "Critical"] as const;

export const NEIGHBORHOODS = [
  "Sector 14",
  "Sector 4",
  "Sector 7",
  "Sector 15",
  "Civil Lines & Sadar Bazaar",
  "Rajendra Park",
  "Palam Vihar",
  "Sector 22 & 23",
  "DLF Phase 1",
  "DLF Phase 2",
  "DLF Phase 3 (CyberHub)",
  "DLF Phase 4",
  "DLF Phase 5 (Golf Course Rd)",
  "Sushant Lok Phase 1",
  "Sector 29 (HUDA City Centre)",
  "MG Road (Sikanderpur)",
  "Udyog Vihar (Phase 1-5)",
  "Sector 45 & 46",
  "Sohna Road (Sector 49)",
  "Nirvana Country (Sector 50)",
  "Golf Course Ext (Sec 56-58)",
  "Badshahpur (Sector 66-68)",
  "Dwarka Expy (Sec 102-109)",
  "New Gurugram (Sec 82-84)"
] as const;
