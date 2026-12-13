"use client";

import { type ReactNode } from "react";

export type BadgeVariant = 
  | "default" 
  | "success" 
  | "warning" 
  | "danger" 
  | "info"
  | "access-public" 
  | "access-private" 
  | "access-restricted"
  | "pricing-free" 
  | "pricing-paid" 
  | "pricing-enterprise"
  | "status-draft" 
  | "status-published" 
  | "status-archived" 
  | "status-pending" 
  | "status-processing" 
  | "status-completed" 
  | "status-failed";

export type BadgeSize = "sm" | "md" | "lg";

export interface BadgeProps {
  children: ReactNode;
  variant?: BadgeVariant;
  size?: BadgeSize;
  className?: string;
  icon?: ReactNode;
  iconPosition?: "start" | "end";
}

const variantStyles: Record<BadgeVariant, string> = {
  default: "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)]/70",
  success: "border-[var(--color-success)] bg-[var(--color-success-bg)] text-[var(--color-success)]",
  warning: "border-[var(--color-warning)] bg-[var(--color-warning-bg)] text-[var(--color-warning)]",
  danger: "border-[var(--color-danger)] bg-[var(--color-danger-bg)] text-[var(--color-danger)]",
  info: "border-[var(--color-info)] bg-[var(--color-info-bg)] text-[var(--color-info)]",
  
  "access-public": "border-[var(--color-success)] bg-[var(--color-success-bg)] text-[var(--color-success)]",
  "access-private": "border-[var(--color-warning)] bg-[var(--color-warning-bg)] text-[var(--color-warning)]",
  "access-restricted": "border-[var(--color-danger)] bg-[var(--color-danger-bg)] text-[var(--color-danger)]",
  
  "pricing-free": "border-[var(--color-success)] bg-[var(--color-success-bg)] text-[var(--color-success)]",
  "pricing-paid": "border-[var(--color-pin)] bg-[var(--color-surface-selected)] text-[var(--color-pin)]",
  "pricing-enterprise": "border-[var(--color-ink)] bg-[var(--color-ink)] text-[var(--color-cream)]",
  
  "status-draft": "border-[var(--color-muted)] bg-[var(--color-muted)] text-[var(--color-muted-foreground)]",
  "status-published": "border-[var(--color-success)] bg-[var(--color-success-bg)] text-[var(--color-success)]",
  "status-archived": "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)]/50",
  "status-pending": "border-[var(--color-warning)] bg-[var(--color-warning-bg)] text-[var(--color-warning)]",
  "status-processing": "border-[var(--color-info)] bg-[var(--color-info-bg)] text-[var(--color-info)]",
  "status-completed": "border-[var(--color-success)] bg-[var(--color-success-bg)] text-[var(--color-success)]",
  "status-failed": "border-[var(--color-danger)] bg-[var(--color-danger-bg)] text-[var(--color-danger)]",
};

const sizeStyles: Record<BadgeSize, string> = {
  sm: "px-2 py-0.5 text-[10px] gap-1 min-h-[20px]",
  md: "px-2.5 py-1 text-xs gap-1.5 min-h-[24px]",
  lg: "px-3 py-1.5 text-sm gap-2 min-h-[28px]",
};

const baseStyles = "inline-flex items-center font-semibold uppercase rounded-full border";

export function Badge({ 
  children, 
  variant = "default", 
  size = "md", 
  className = "", 
  icon, 
  iconPosition = "start" 
}: BadgeProps) {
  return (
    <span 
      className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
      role="status"
      aria-label={typeof children === "string" ? children : undefined}
    >
      {iconPosition === "start" && icon && <span aria-hidden="true">{icon}</span>}
      <span>{children}</span>
      {iconPosition === "end" && icon && <span aria-hidden="true">{icon}</span>}
    </span>
  );
}

export interface TagProps {
  children: ReactNode;
  variant?: "default" | "outlined" | "filled";
  size?: BadgeSize;
  className?: string;
  icon?: ReactNode;
  removable?: boolean;
  onRemove?: () => void;
}

const tagVariantStyles = {
  default: "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)]/70",
  outlined: "border-[var(--color-border-strong)] bg-transparent text-[var(--color-pin)]",
  filled: "border-transparent bg-[var(--color-ink)] text-[var(--color-cream)]",
};

export function Tag({ 
  children, 
  variant = "default", 
  size = "md", 
  className = "", 
  icon, 
  removable, 
  onRemove 
}: TagProps) {
  return (
    <span 
      className={`inline-flex items-center font-semibold rounded-lg border ${tagVariantStyles[variant]} ${sizeStyles[size]} ${className}`}
      role={removable ? "button" : "status"}
      tabIndex={removable ? 0 : undefined}
      onClick={removable ? onRemove : undefined}
      onKeyDown={removable ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onRemove?.(); }} : undefined}
      aria-label={removable ? `Remove ${typeof children === "string" ? children : "tag"}` : undefined}
    >
      {icon && <span aria-hidden="true" className="shrink-0">{icon}</span>}
      <span>{children}</span>
      {removable && (
        <button
          type="button"
          className="ml-1 p-0.5 rounded hover:bg-[var(--color-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring-color)] transition-colors"
          aria-label={typeof children === "string" ? `Remove ${children}` : "Remove tag"}
          onClick={(e) => { e.stopPropagation(); onRemove?.(); }}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-3 w-3" stroke="currentColor" strokeWidth="2.5">
            <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
    </span>
  );
}