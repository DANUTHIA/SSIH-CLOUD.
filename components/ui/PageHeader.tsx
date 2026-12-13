"use client";

import { type ReactNode } from "react";
import { Button } from "./Button";
import { Badge } from "./Badge";

export type PageHeaderVariant = "default" | "compact" | "hero";

interface PageHeaderProps {
  title: string;
  description?: string;
  badge?: ReactNode;
  actions?: ReactNode;
  breadcrumb?: ReactNode;
  variant?: PageHeaderVariant;
  className?: string;
  divider?: boolean;
}

export function PageHeader({ 
  title, 
  description, 
  badge, 
  actions, 
  breadcrumb, 
  variant = "default", 
  className = "",
  divider = true,
}: PageHeaderProps) {
  const variantStyles = {
    default: "py-4 sm:py-6",
    compact: "py-2 sm:py-3",
    hero: "py-8 sm:py-12",
  };

  const titleStyles = {
    default: "text-2xl sm:text-3xl",
    compact: "text-lg sm:text-xl",
    hero: "text-3xl sm:text-4xl lg:text-5xl",
  };

  return (
    <header className={`${variantStyles[variant]} ${className}`}>
      {breadcrumb && (
        <nav className="mb-2 sm:mb-3" aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-[var(--color-ink)]/50" role="list">
            {breadcrumb}
          </ol>
        </nav>
      )}
      
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className={`${titleStyles[variant]} font-bold text-[var(--color-ink)] text-balance truncate`}>
              {title}
            </h1>
            {badge && <div className="shrink-0">{badge}</div>}
          </div>
          {description && (
            <p className={`mt-2 sm:mt-3 text-[var(--color-ink)]/70 ${variant === "hero" ? "text-lg" : "text-sm"} max-w-2xl text-pretty`}>
              {description}
            </p>
          )}
        </div>
        
        {actions && (
          <div className="shrink-0 mt-4 sm:mt-0 flex flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>
      
      {divider && (
        <hr className="mt-4 sm:mt-6 border-[var(--color-border)]" aria-hidden="true" />
      )}
    </header>
  );
}

interface BreadcrumbProps {
  items: Array<{ label: string; href?: string; current?: boolean }>;
  className?: string;
  separator?: ReactNode;
}

export function Breadcrumb({ items, className = "", separator }: BreadcrumbProps) {
  return (
    <ol className={`flex flex-wrap items-center gap-1.5 text-sm ${className}`} role="list" aria-label="Breadcrumb">
      {items.map((item, index) => (
        <li key={item.label} className="flex items-center gap-1.5">
          {index > 0 && (
            <span className="text-[var(--color-ink)]/30" aria-hidden="true">
              {separator || (
                <svg viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5" stroke="currentColor" strokeWidth="2">
                  <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </span>
          )}
          {item.href && !item.current ? (
            <a 
              href={item.href} 
              className="text-[var(--color-ink)]/50 hover:text-[var(--color-ink)] transition-colors"
              aria-current={item.current ? "page" : undefined}
            >
              {item.label}
            </a>
          ) : (
            <span 
              className="text-[var(--color-ink)] font-medium truncate max-w-[150px]"
              aria-current={item.current ? "page" : undefined}
            >
              {item.label}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

interface PageHeaderActionProps {
  children: ReactNode;
  primary?: boolean;
  className?: string;
}

export function PageHeaderAction({ children, primary = false, className = "" }: PageHeaderActionProps) {
  return (
    <Button 
      variant={primary ? "primary" : "secondary"} 
      size="md"
      className={className}
    >
      {children}
    </Button>
  );
}

export type { PageHeaderProps, BreadcrumbProps, PageHeaderActionProps };