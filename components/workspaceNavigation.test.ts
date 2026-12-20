import { describe, expect, it } from "vitest";
import { getWorkspaceNavigation } from "./workspaceNavigation";

describe("getWorkspaceNavigation", () => {
  it.each(["student", "researcher"])("%s cannot see publishing or upgrade links", (category) => {
    const navigation = getWorkspaceNavigation(category);
    const labels = navigation.map((item) => item.label.toLowerCase());

    expect(labels.some((label) => label.includes("upload"))).toBe(false);
    expect(labels.some((label) => label.includes("upgrade"))).toBe(false);
    expect(navigation.some((item) => item.href === "/search")).toBe(true);
  });

  it("shows publishing and approvals for professionals", () => {
    expect(getWorkspaceNavigation("professional").map((item) => item.label)).toContain(
      "Upload & Access approvals",
    );
  });

  it.each(["organization", "ngo"])("%s receives organization modules", (category) => {
    const hrefs = getWorkspaceNavigation(category).map((item) => item.href);

    expect(hrefs).toContain("/org-dashboard/datasets");
    expect(hrefs).toContain("/org-dashboard/upload");
    expect(hrefs).toContain("/org-dashboard/access-requests");
    expect(hrefs).toContain("/org-dashboard/activity");
    expect(hrefs).toContain("/org-dashboard/analytics");
    expect(hrefs).toContain("/org-dashboard/members");
  });

  it("does not infer a portal from a missing category", () => {
    expect(getWorkspaceNavigation(null)).toEqual([]);
    expect(getWorkspaceNavigation("unknown")).toEqual([]);
  });
});
