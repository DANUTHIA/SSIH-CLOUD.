import { Suspense } from "react";
import DataWantedPageClient from "./DataWantedPageClient";

export default function DataWantedPage() {
  return (
    <Suspense fallback={<div className="p-8 text-slate-500">Loading Data Wanted board…</div>}>
      <DataWantedPageClient />
    </Suspense>
  );
}