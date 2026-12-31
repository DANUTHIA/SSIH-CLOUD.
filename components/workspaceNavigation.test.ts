import { describe, expect, it } from "vitest";
import { getWorkspaceNavigation } from "./workspaceNavigation";

describe("getWorkspaceNavigation", () => {
  it("shows students only their student workspace modules", () => {
    const navigation = getWorkspaceNavigation("student");
    const labels = navigation.map((item) => item.label.toLowerCase());

    expect(navigation.map((item) => item.label)).toEqual([
      "Dashboard & Mesh",
      "Browse Datasets",
      "Saved Datasets",
      "Data Wanted",
      "Messages",
      "Notifications",
      "Settings / Account",
      "Raster Digitizer",
    ]);
    expect(labels.some((label) => label.includes("research overview"))).toBe(false);
    expect(labels.some((label) => label.includes("research analytics"))).toBe(false);
    expect(labels.some((label) => label.includes("collaborations"))).toBe(false);
    expect(labels.some((label) => label.toLowerCase().includes("upgrade"))).toBe(false);
  });

  it("keeps research modules for researchers without publishing or upgrade links", () => {
    const navigation = getWorkspaceNavigation("researcher");
    const labels = navigation.map((item) => item.label);

    expect(labels).toContain("Research Overview");
    expect(labels).toContain("Saved Searches");
    expect(labels).toContain("Research Analytics");
    expect(labels).toContain("Collaborations");
    expect(labels.some((label) => label.toLowerCase().includes("upload"))).toBe(false);
    expect(labels.some((label) => label.toLowerCase().includes("upgrade"))).toBe(false);
  });

  it("shows publishing and approvals for professionals", () => {
    const navigation = getWorkspaceNavigation("professional");
    expect(navigation.map((item) => item.label)).toContain("Upload & Access approvals");
    expect(navigation.some((item) => item.href === "/saved-datasets")).toBe(true);
  });

  it.each(["organization", "ngo"])("%s receives organization modules", (category) => {
    const hrefs = getWorkspaceNavigation(category).map((item) => item.href);

    expect(hrefs).toContain("/org-dashboard/datasets");
    expect(hrefs).toContain("/org-dashboard/upload");
    expect(hrefs).toContain("/org-dashboard/access-requests");
    expect(hrefs).toContain("/org-dashboard/activity");
    expect(hrefs).toContain("/org-dashboard/analytics");
    expect(hrefs).toContain("/org-dashboard/members");
    expect(hrefs).toContain("/saved-datasets");
    expect(hrefs).toContain("/data-wanted");
  });

  it("does not infer a portal from a missing category", () => {
    expect(getWorkspaceNavigation(null)).toEqual([]);
    expect(getWorkspaceNavigation("unknown")).toEqual([]);
  });
});