"use client";

import { Suspense } from "react";
import Dashboard from "../../features/dashboard/DashboardPage";

export default function DashboardPage() {
  return (
    <Suspense fallback={null}>
      <Dashboard />
    </Suspense>
  );
}
