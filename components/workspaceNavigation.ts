export type WorkspaceAccountCategory =
  | "student"
  | "researcher"
  | "professional"
  | "organization"
  | "ngo";

export type WorkspaceNavigationItem = {
  label: string;
  href: string;
  section: "workspace" | "tools";
};

const portalItems: WorkspaceNavigationItem[] = [
  { label: "Messages", href: "/messages", section: "workspace" },
  { label: "Notifications", href: "/notifications", section: "workspace" },
  { label: "Settings / Account", href: "/account", section: "workspace" },
];

const spatialTools: WorkspaceNavigationItem[] = [
  { label: "Raster Digitizer", href: "/dashboard/map-viewer?id=4", section: "tools" },
];

const studentNavigation: WorkspaceNavigationItem[] = [
  { label: "Dashboard & Mesh", href: "/dashboard", section: "workspace" },
  { label: "Browse Datasets", href: "/search", section: "workspace" },
  { label: "Saved Datasets", href: "/saved-datasets", section: "workspace" },
  { label: "Data Wanted", href: "/data-wanted", section: "workspace" },
  ...portalItems,
  ...spatialTools,
];

const researcherNavigation: WorkspaceNavigationItem[] = [
  { label: "Dashboard & Mesh", href: "/dashboard", section: "workspace" },
  { label: "Research Overview", href: "/research", section: "workspace" },
  { label: "Browse Datasets", href: "/search", section: "workspace" },
  { label: "Saved Datasets", href: "/saved-datasets", section: "workspace" },
  { label: "Saved Searches", href: "/research/saved-searches", section: "workspace" },
  { label: "Data Wanted", href: "/research/data-wanted", section: "workspace" },
  { label: "Research Analytics", href: "/research/analytics", section: "workspace" },
  { label: "Collaborations", href: "/research/collaborations", section: "workspace" },
  ...portalItems,
  ...spatialTools,
];

const professionalNavigation: WorkspaceNavigationItem[] = [
  { label: "Dashboard & Mesh", href: "/dashboard", section: "workspace" },
  { label: "Saved Datasets", href: "/saved-datasets", section: "workspace" },
  { label: "Browse Datasets", href: "/search", section: "workspace" },
  { label: "Upload & Access approvals", href: "/dashboard/upload", section: "workspace" },
  ...portalItems,
  { label: "Data Wanted", href: "/data-wanted", section: "workspace" },
  ...spatialTools,
];

const organizationNavigation: WorkspaceNavigationItem[] = [
  { label: "Overview", href: "/org-dashboard", section: "workspace" },
  { label: "Saved Datasets", href: "/saved-datasets", section: "workspace" },
  { label: "My Datasets", href: "/org-dashboard/datasets", section: "workspace" },
  { label: "Browse Datasets", href: "/search", section: "workspace" },
  { label: "Upload Data", href: "/org-dashboard/upload", section: "workspace" },
  { label: "Access Requests", href: "/org-dashboard/access-requests", section: "workspace" },
  { label: "Activity", href: "/org-dashboard/activity", section: "workspace" },
  { label: "Analytics", href: "/org-dashboard/analytics", section: "workspace" },
  { label: "Team Members", href: "/org-dashboard/members", section: "workspace" },
  ...portalItems,
  { label: "Data Wanted", href: "/data-wanted", section: "workspace" },
];

export function getWorkspaceNavigation(
  accountCategory: string | null,
): WorkspaceNavigationItem[] {
  switch (accountCategory?.toLowerCase()) {
    case "student":
      return studentNavigation;
    case "researcher":
      return researcherNavigation;
    case "professional":
      return professionalNavigation;
    case "organization":
    case "ngo":
      return organizationNavigation;
    default:
      return [];
  }
}