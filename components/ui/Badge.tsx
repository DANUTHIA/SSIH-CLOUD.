"use client";

import { type ReactNode } from "react";

interface BadgeProps {
  children: ReactNode;
  variant?: "default" | "success" | "warning" | "danger" | "info";
  size?: "sm" | "md";
  className?: string;
}

const variantStyles = {
  default: "border-[#1E7A55]/30 bg-[#F7F4EC] text-[#0D3C25]/70",
  success: "border-[#62F8B3]/40 bg-[#62F8B3]/10 text-[#1E7A55]",
  warning: "border-[#FBBF24]/40 bg-[#FBBF24]/10 text-[#92400E]",
  danger: "border-[#FCA5A5]/40 bg-[#FCA5A5]/10 text-[#991B1B]",
  info: "border-[#62F8B3]/40 bg-[#62F8B3]/10 text-[#0D3C25]",
};

const sizeStyles = {
  sm: "px-2 py-0.5 text-[9px]",
  md: "px-2.5 py-1 text-[10px]",
};

export function Badge({ children, variant = "default", size = "md", className = "" }: BadgeProps) {
  return (
    <span className={`inline-flex items-center rounded-full border font-bold uppercase ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}>
      {children}
    </span>
  );
}

interface TagProps {
  children: ReactNode;
  variant?: "default" | "outlined" | "filled";
  className?: string;
}

const tagStyles = {
  default: "border-[#1E7A55]/30 bg-[#F7F4EC] text-[#0D3C25]/70",
  outlined: "border-[#1E7A55]/40 bg-transparent text-[#1E7A55]",
  filled: "border-transparent bg-[#0D3C25] text-[#F7F4EC]",
};

export function Tag({ children, variant = "default", className = "" }: TagProps) {
  return (
    <span className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-semibold ${tagStyles[variant]} ${className}`}>
      {children}
    </span>
  );
}