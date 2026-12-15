"use client";

import dynamic from 'next/dynamic';
import WorkspaceShell from '../../components/WorkspaceShell';

// Dynamically import the map component with server-side rendering strictly disabled
const MapDigitizer = dynamic(() => import('../../components/MapDigitizer'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[calc(100dvh-4rem)] w-full flex-col items-center justify-center bg-[#F7F4EC] text-[#0D3C25]" role="status" aria-live="polite">
      <span className="h-6 w-6 animate-pulse rounded-full bg-[#1E7A55]/20" aria-hidden="true" />
      <p className="mt-3 text-sm font-medium">Loading Spatial Environment...</p>
    </div>
  )
});

export default function DigitizerPage() {
  return (
    <WorkspaceShell compact>
      <div className="h-[calc(100dvh-4rem)] min-h-0 w-full">
        <MapDigitizer inWorkspace />
      </div>
    </WorkspaceShell>
  );
}
