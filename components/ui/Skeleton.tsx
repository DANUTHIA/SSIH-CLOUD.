"use client";

import { type HTMLAttributes } from "react";
import { useReducedMotion } from "./motion";

export type SkeletonVariant = "text" | "circular" | "rectangular" | "rounded";
export type SkeletonSize = "sm" | "md" | "lg" | "xl";

interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  variant?: SkeletonVariant;
  size?: SkeletonSize;
  width?: string | number;
  height?: string | number;
  className?: string;
  animated?: boolean;
  count?: number;
}

const variantStyles: Record<SkeletonVariant, string> = {
  text: "h-4 rounded",
  circular: "rounded-full",
  rectangular: "rounded-lg",
  rounded: "rounded-xl",
};

const sizeStyles: Record<SkeletonSize, string> = {
  sm: "h-3",
  md: "h-4",
  lg: "h-5",
  xl: "h-6",
};

export function Skeleton({ 
  variant = "rectangular", 
  size = "md", 
  width, 
  height, 
  className = "", 
  animated = true,
  count = 1,
  ...props 
}: SkeletonProps) {
  const prefersReduced = useReducedMotion();
  
  const baseStyles = "bg-[var(--color-muted)] animate-shimmer";
  const animationStyles = animated && !prefersReduced ? "" : "animate-none";
  
  const items = Array.from({ length: count }, (_, i) => (
    <div
      key={i}
      className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} ${animationStyles} ${className}`}
      style={{ width, height }}
      aria-hidden="true"
      {...props}
    />
  ));

  if (count > 1) {
    return (
      <div className="space-y-2" role="status" aria-label="Loading content" {...props}>
        {items}
      </div>
    );
  }

  return (
    <div role="status" aria-label="Loading content" {...props}>
      {items[0]}
    </div>
  );
}

interface SkeletonTextProps extends HTMLAttributes<HTMLDivElement> {
  lines?: number;
  className?: string;
  animated?: boolean;
}

export function SkeletonText({ lines = 3, className = "", animated = true, ...props }: SkeletonTextProps) {
  const prefersReduced = useReducedMotion();
  
  const items = Array.from({ length: lines }, (_, i) => (
    <div
      key={i}
      className={`bg-[var(--color-muted)] h-4 rounded ${animated && !prefersReduced ? "animate-shimmer" : "animate-none"} ${i === lines - 1 ? "w-3/4" : "w-full"} ${className}`}
      style={{ marginBottom: i < lines - 1 ? "0.5rem" : 0 }}
      aria-hidden="true"
    />
  ));

  return (
    <div role="status" aria-label="Loading text" {...props}>
      {items}
    </div>
  );
}

interface SkeletonCardProps extends HTMLAttributes<HTMLDivElement> {
  className?: string;
  animated?: boolean;
  showImage?: boolean;
  showHeader?: boolean;
  lines?: number;
}

export function SkeletonCard({ 
  className = "", 
  animated = true, 
  showImage = true, 
  showHeader = true, 
  lines = 3,
  ...props 
}: SkeletonCardProps) {
  return (
    <div className={`border border-[var(--color-border)] bg-[var(--color-surface)] rounded-xl p-4 sm:p-5 ${className}`} {...props}>
      {showImage && (
        <Skeleton variant="rectangular" size="xl" height="160" className="mb-4" animated={animated} />
      )}
      {showHeader && (
        <Skeleton variant="text" size="md" width="60%" className="mb-2" animated={animated} />
      )}
      <SkeletonText lines={lines} animated={animated} />
    </div>
  );
}

interface SkeletonTableProps extends HTMLAttributes<HTMLDivElement> {
  rows?: number;
  columns?: number;
  className?: string;
  animated?: boolean;
  showHeader?: boolean;
}

export function SkeletonTable({ 
  rows = 5, 
  columns = 4, 
  className = "", 
  animated = true, 
  showHeader = true,
  ...props 
}: SkeletonTableProps) {
  return (
    <div className={`overflow-x-auto ${className}`} {...props}>
      <table className="w-full border-collapse" role="table" aria-label="Loading table">
        {showHeader && (
          <thead className="bg-[var(--color-muted)]/50">
            <tr>
              {Array.from({ length: columns }, (_, i) => (
                <th key={i} scope="col" className="px-3 py-2.5 text-left">
                  <Skeleton variant="text" size="sm" width="80%" animated={animated} />
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody className="divide-y divide-[var(--color-border)]">
          {Array.from({ length: rows }, (_, rowIndex) => (
            <tr key={rowIndex}>
              {Array.from({ length: columns }, (_, colIndex) => (
                <td key={colIndex} className="px-3 py-2.5">
                  <Skeleton variant="text" size="sm" width={colIndex === 0 ? "100%" : "60%"} animated={animated} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface SkeletonListProps extends HTMLAttributes<HTMLDivElement> {
  items?: number;
  className?: string;
  animated?: boolean;
  showAvatar?: boolean;
  lines?: number;
}

export function SkeletonList({ 
  items = 5, 
  className = "", 
  animated = true, 
  showAvatar = true, 
  lines = 2,
  ...props 
}: SkeletonListProps) {
  return (
    <div className={`space-y-3 ${className}`} {...props}>
      {Array.from({ length: items }, (_, i) => (
        <div key={i} className="flex gap-3 p-3 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg">
          {showAvatar && (
            <Skeleton variant="circular" size="xl" width="48" height="48" className="shrink-0" animated={animated} />
          )}
          <div className="flex-1 min-w-0">
            <Skeleton variant="text" size="md" width="40%" className="mb-2" animated={animated} />
            <SkeletonText lines={lines} animated={animated} />
          </div>
        </div>
      ))}
    </div>
  );
}

interface SkeletonAvatarProps extends HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
  animated?: boolean;
}

export function SkeletonAvatar({ 
  size = "md", 
  className = "", 
  animated = true,
  ...props 
}: SkeletonAvatarProps) {
  const sizeMap = {
    sm: "w-8 h-8",
    md: "w-10 h-10",
    lg: "w-12 h-12",
    xl: "w-16 h-16",
  };

  return (
    <Skeleton 
      variant="circular" 
      className={`${sizeMap[size]} ${className}`}
      animated={animated}
      {...props}
    />
  );
}

interface SkeletonButtonProps extends HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "md" | "lg";
  className?: string;
  animated?: boolean;
}

export function SkeletonButton({ 
  size = "md", 
  className = "", 
  animated = true,
  ...props 
}: SkeletonButtonProps) {
  const sizeMap = {
    sm: "h-10 px-3",
    md: "h-11 px-4",
    lg: "h-12 px-5",
  };

  return (
    <Skeleton 
      variant="rounded" 
      className={`${sizeMap[size]} inline-flex ${className}`}
      animated={animated}
      {...props}
    />
  );
}

export type { SkeletonProps, SkeletonTextProps, SkeletonCardProps, SkeletonTableProps, SkeletonListProps, SkeletonAvatarProps, SkeletonButtonProps };