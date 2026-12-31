"use client";

import { adminApi } from "../../app/lib/admin-api";

export type AdminSession = {
  userId: string;
  email: string | null;
  role: "admin" | "reviewer";
  capabilities: string[];
};

export type AdminOverview = {
  pendingApplications: number;
  activeAuthorizations: number;
  totalDatasets: number;
  activeGrants: number;
  failedPreviews: number;
  pendingOrganizations: number;
  visibleDocuments: number;
  auditLogCount: number;
  uploadsPerWeek: { label: string; count: number }[];
  datasetsByTheme: { theme: string; count: number }[];
  accessRequestsByStatus: { status: string; count: number }[];
  activity: { id: number; occurredAt: string; actor: string; description: string }[];
  monitoring: { available: boolean; reason: string };
  oldestPendingRegistration: { full_name: string; submitted_at: string } | null;
  oldestPendingAccessRequest: { requester_organization: string; requested_format: string; created_at: string } | null;
  oldestPaymentNeedsAttention: { amount_kes: number; status: string; created_at: string } | null;
  moneyToday: number;
  moneyThisMonth: number;
  pendingAccessRequests: number;
};

export type AdminUser = {
  user_id: string;
  role: string;
  account_category: string;
  access_status: string;
  is_active: boolean;
  can_upload: boolean;
  can_publish: boolean;
  is_platform_admin: boolean;
  organization_id: string | null;
  org_role: string | null;
  organizations?: { canonical_name: string } | null;
  granted_at: string;
  registration_applications: { email: string; full_name: string; portal: string };
};

export type RegistrationApplication = {
  id: string;
  auth_user_id: string;
  portal: string;
  email: string;
  full_name: string;
  institution: string | null;
  program: string | null;
  student_id: string | null;
  study_year: string | null;
  field_of_study: string | null;
  researcher_id: string | null;
  department: string | null;
  research_topic: string | null;
  organization_name: string | null;
  organization_type: string | null;
  organization_registration_number: string | null;
  occupation: string | null;
  role: string | null;
  phone: string | null;
  hq_county: string | null;
  base_county: string | null;
  reason_for_joining: string | null;
  admin_email: string | null;
  status: string;
  review_notes: string | null;
  submitted_at: string;
  verificationDocumentUrl: string | null;
  verificationDocumentUnavailable: boolean;
};

export type PlatformSetting = {
  id: string;
  key: string;
  value: string;
  description: string | null;
  category: string;
  value_type: "string" | "integer" | "boolean" | "json";
  is_admin_only: boolean;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
};

export type SettingsAuditEntry = {
  id: string;
  setting_key: string;
  old_value: string | null;
  new_value: string;
  changed_by: string;
  changed_at: string;
  change_reason: string | null;
  changer_email: string | null;
};

export const adminKeys = {
  session: ["admin", "session"] as const,
  overview: ["admin", "overview"] as const,
  users: (page: number) => ["admin", "users", page] as const,
  approvals: ["admin", "approvals"] as const,
  settings: () => ["admin", "settings"] as const,
  settingsAudit: () => ["admin", "settings", "audit"] as const,
};

export const loadAdminSession = () => adminApi<AdminSession>("/api/admin/session");
export const loadAdminOverview = () => adminApi<AdminOverview>("/api/admin/overview");
export const loadAdminUsers = (page: number) =>
  adminApi<{ users: AdminUser[]; page: number; pageSize: number; total: number }>(`/api/admin/users?page=${page}`);
export const loadAdminApprovals = () =>
  adminApi<{ applications: RegistrationApplication[] }>("/api/admin/approvals");
export const loadAdminSettings = () =>
  adminApi<{ settings: PlatformSetting[] }>("/api/admin/settings");
export const loadSettingsAuditLog = () =>
  adminApi<{ entries: SettingsAuditEntry[] }>("/api/admin/settings/audit");