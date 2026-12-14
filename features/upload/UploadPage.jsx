"use client";

import dynamic from "next/dynamic";
import WorkspaceShell from "../../components/WorkspaceShell";

const UploadWorkspace = dynamic(() => import("./UploadWorkspace"), {
  ssr: false,
  loading: () => <div className="p-8 text-slate-500">Loading upload workspace...</div>,
});

export default function UploadPage() {
  return (
    <WorkspaceShell>
      <main className="min-h-[calc(100vh-4rem)] bg-[#F7F4EC] px-4 py-5 text-[#0D3C25] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1500px]">
        <UploadWorkspace />
      </div>
      </main>
    </WorkspaceShell>
  );
}
