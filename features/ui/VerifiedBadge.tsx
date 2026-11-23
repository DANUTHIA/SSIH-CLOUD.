"use client";

import { useEffect, useState } from "react";

type VerifiedBadgeProps = {
  organizationId: string | null;
  className?: string;
};

export default function VerifiedBadge({ organizationId, className = "" }: VerifiedBadgeProps) {
  const [status, setStatus] = useState<"verified" | "pending" | "suspended" | "revoked" | null>(null);
  const [badgeUrl, setBadgeUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!organizationId) {
      setStatus(null);
      return;
    }
    
    const fetchStatus = async () => {
      try {
        const response = await fetch(`/api/admin/organizations/${organizationId}/badge`);
        if (response.ok) {
          const data = await response.json();
          setStatus(data.verification_status);
          setBadgeUrl(data.badge_asset_url);
        }
      } catch {
        setStatus(null);
      }
    };
    
    fetchStatus();
  }, [organizationId]);

  if (!status || status !== "verified") return null;

  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      {badgeUrl && (
        <img src={badgeUrl} alt="Verified" className="h-4 w-4" />
      )}
      {!badgeUrl && <span className="text-emerald-600 text-sm">🏷️</span>}
      <span className="text-[10px] font-bold uppercase text-emerald-700">Verified</span>
    </span>
  );
}