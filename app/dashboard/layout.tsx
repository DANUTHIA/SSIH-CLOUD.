import type { ReactNode } from "react";
import ApprovedWorkspace from "../../components/ApprovedWorkspace";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <ApprovedWorkspace>{children}</ApprovedWorkspace>;
}