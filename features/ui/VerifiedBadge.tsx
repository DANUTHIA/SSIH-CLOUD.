"use client";

type VerifiedBadgeProps = {
  organizationId: string | null;
  verificationStatus?: string | null;
  badgeAssetUrl?: string | null;
  className?: string;
};

export default function VerifiedBadge({ organizationId, verificationStatus, badgeAssetUrl, className = "" }: VerifiedBadgeProps) {
  const isVerified = verificationStatus === "verified";

  if (!isVerified) return null;

  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      {badgeAssetUrl && (
        <img src={badgeAssetUrl} alt="Verified" className="h-4 w-4" />
      )}
      {!badgeAssetUrl && <span className="text-emerald-600 text-sm">🏷️</span>}
      <span className="text-[10px] font-bold uppercase text-emerald-700">Verified</span>
    </span>
  );
}