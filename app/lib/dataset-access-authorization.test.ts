import { describe, expect, it } from "vitest";
import {
  canManageDatasetAccess,
  canViewOrganizationDatasetAccess,
  type UserOrganizationAuthorization,
} from "./dataset-access-authorization";

const dataset = { owner_id: "owner-user", owner_organization_id: "org-a" };

function authorization(overrides: Partial<UserOrganizationAuthorization> = {}): UserOrganizationAuthorization {
  return {
    organization_id: "org-a",
    org_role: "admin",
    access_status: "approved",
    is_active: true,
    is_platform_admin: false,
    ...overrides,
  };
}

describe("dataset access decision authorization", () => {
  it("allows the dataset owner directly", () => {
    expect(canManageDatasetAccess("owner-user", dataset, null)).toBe(true);
  });

  it("allows an active admin or uploader from the exact owner organization", () => {
    expect(canManageDatasetAccess("admin-user", dataset, authorization())).toBe(true);
    expect(canManageDatasetAccess("uploader-user", dataset, authorization({ org_role: "uploader" }))).toBe(true);
  });

  it("rejects other organizations, inactive users, members, and admin previews", () => {
    expect(canManageDatasetAccess("other-user", dataset, authorization({ organization_id: "org-b" }))).toBe(false);
    expect(canManageDatasetAccess("inactive-user", dataset, authorization({ is_active: false }))).toBe(false);
    expect(canManageDatasetAccess("member-user", dataset, authorization({ org_role: "member" }))).toBe(false);
    expect(canManageDatasetAccess("preview-admin", dataset, authorization({ is_platform_admin: true }))).toBe(false);
  });

  it("does not expose organization grants to other organizations or admin previews", () => {
    expect(canViewOrganizationDatasetAccess("org-a", authorization({ org_role: "member" }))).toBe(true);
    expect(canViewOrganizationDatasetAccess("org-b", authorization())).toBe(false);
    expect(canViewOrganizationDatasetAccess("org-a", authorization({ is_platform_admin: true }))).toBe(false);
  });
});
