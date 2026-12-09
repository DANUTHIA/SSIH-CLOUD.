"use client";

import { type SVGProps } from "react";

interface C2MarkProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

export function C2Mark({ className = "", size = 36, ...props }: C2MarkProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      fill="none"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="SSIH logo"
      {...props}
    >
      <rect width="100" height="100" rx={size * 0.2} fill="#0D3C25" />
      <path
        d="M25 50 C30 35, 45 35, 50 50 C55 65, 70 65, 75 50"
        stroke="#62F8B3"
        strokeWidth={size * 0.04}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="30" cy="42" r={size * 0.05} fill="#62F8B3" />
      <circle cx="50" cy="50" r={size * 0.05} fill="#62F8B3" />
      <circle cx="70" cy="58" r={size * 0.05} fill="#62F8B3" />
      <circle cx="40" cy="58" r={size * 0.05} fill="#62F8B3" />
      <circle cx="60" cy="42" r={size * 0.05} fill="#62F8B3" />
      <circle cx="50" cy="50" r={size * 0.08} fill="none" stroke="#62F8B3" strokeWidth={size * 0.02} />
    </svg>
  );
}