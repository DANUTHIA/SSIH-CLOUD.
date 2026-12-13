"use client";

import { type ReactNode } from "react";
import { Badge } from "./Badge";

export type MetadataLayout = "grid" | "list" | "inline" | "dl";

interface MetadataItem {
  label: string;
  value: ReactNode;
  variant?: "default" | "mono" | "badge" | "link" | "date" | "status";
  badgeVariant?: string;
  href?: string;
  copyable?: boolean;
  tooltip?: string;
  className?: string;
}

interface MetadataListProps {
  items: MetadataItem[];
  layout?: MetadataLayout;
  columns?: 1 | 2 | 3 | 4;
  className?: string;
  divider?: boolean;
  compact?: boolean;
}

const layoutStyles: Record<MetadataLayout, string> = {
  grid: "grid gap-3 sm:gap-4",
  list: "space-y-3",
  inline: "flex flex-wrap gap-2 sm:gap-3",
  dl: "space-y-2",
};

const columnsStyles: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
};

export function MetadataList({ 
  items, 
  layout = "grid", 
  columns = 2, 
  className = "", 
  divider = false,
  compact = false,
}: MetadataListProps) {
  if (layout === "dl") {
    return (
      <dl className={`divide-y divide-[var(--color-border)] ${className}`} role="list">
        {items.map((item, index) => (
          <div 
            key={index} 
            className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3 ${index === 0 ? "pt-0" : ""} ${compact ? "py-2" : ""} ${item.className || ""}`}
          >
            <dt className="text-[10px] font-semibold uppercase text-[var(--color-ink)]/50 shrink-0 min-w-[120px]">
              {item.label}
            </dt>
            <dd className="flex-1 min-w-0 text-sm text-[var(--color-ink)]/70 text-pretty">
              {renderValue(item)}
            </dd>
          </div>
        ))}
      </dl>
    );
  }

  if (layout === "inline") {
    return (
      <div className={`flex flex-wrap items-center gap-2 sm:gap-3 ${className}`} role="list">
        {items.map((item, index) => (
          <div key={index} className="flex items-center gap-1.5" role="listitem">
            <span className="text-[10px] font-semibold uppercase text-[var(--color-ink)]/50">{item.label}</span>
            <span className="text-sm text-[var(--color-ink)]/70">{renderValue(item)}</span>
          </div>
        ))}
      </div>
    );
  }

  if (layout === "list") {
    return (
      <div className={`space-y-3 ${className}`} role="list">
        {items.map((item, index) => (
          <div 
            key={index} 
            className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-3 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] ${divider && index < items.length - 1 ? "border-b" : ""} ${compact ? "p-2" : ""} ${item.className || ""}`}
            role="listitem"
          >
            <dt className="text-[10px] font-semibold uppercase text-[var(--color-ink)]/50 shrink-0 min-w-[120px]">
              {item.label}
            </dt>
            <dd className="flex-1 min-w-0 text-sm text-[var(--color-ink)]/70 text-pretty">
              {renderValue(item)}
            </dd>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div 
      className={`${layoutStyles[layout]} ${columnsStyles[columns]} ${className}`} 
      role="list"
    >
      {items.map((item, index) => (
        <div 
          key={index} 
          className={`p-3 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] ${divider ? "border-b" : ""} ${compact ? "p-2" : ""} ${item.className || ""}`}
          role="listitem"
        >
          <dt className="text-[10px] font-semibold uppercase text-[var(--color-ink)]/50 mb-1">
            {item.label}
          </dt>
          <dd className="text-sm text-[var(--color-ink)]/70 text-pretty">
            {renderValue(item)}
          </dd>
        </div>
      ))}
    </div>
  );
}

function renderValue(item: MetadataItem): ReactNode {
  const { value, variant = "default", badgeVariant, href, copyable, tooltip } = item;
  
  const content = (
    <>
      {variant === "mono" && <span className="font-mono tabular-nums text-[var(--color-pin)]">{value}</span>}
      {variant === "badge" && <Badge variant={badgeVariant as any} size="sm">{value}</Badge>}
      {variant === "link" && href && <a href={href} className="text-[var(--color-pin)] hover:underline underline-offset-2" target="_blank" rel="noopener noreferrer">{value}</a>}
      {variant === "date" && <time className="font-mono tabular-nums" dateTime={typeof value === "string" ? value : ""}>{value}</time>}
      {variant === "status" && <Badge variant={badgeVariant as any} size="sm">{value}</Badge>}
      {variant === "default" && !["mono", "badge", "link", "date", "status"].includes(variant) && value}
    </>
  );

  if (copyable) {
    return (
      <div className="flex items-center gap-2">
        <span className="flex-1 min-w-0">{content}</span>
        <button
          type="button"
          className="p-1.5 rounded text-[var(--color-ink)]/40 hover:text-[var(--color-ink)] hover:bg-[var(--color-muted)] transition-colors"
          aria-label={`Copy ${item.label}`}
          onClick={() => navigator.clipboard.writeText(typeof value === "string" ? value : String(value))}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4 16h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2z" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
    );
  }

  if (tooltip) {
    return (
      <span className="relative inline-flex items-center gap-1">
        {content}
        <span className="relative inline-block" tabIndex={0} role="tooltip" aria-label={tooltip}>
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-3.5 w-3.5 text-[var(--color-ink)]/30" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M12 16v-4M12 8h.01" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </span>
    );
  }

  return content;
}

interface MetadataGroupProps {
  title: string;
  items: MetadataItem[];
  layout?: MetadataLayout;
  columns?: 1 | 2 | 3 | 4;
  className?: string;
}

export function MetadataGroup({ title, items, layout = "grid", columns = 2, className = "" }: MetadataGroupProps) {
  return (
    <section className={className} aria-labelledby={`${title.toLowerCase().replace(/\s+/g, "-")}-heading`}>
      <h3 id={`${title.toLowerCase().replace(/\s+/g, "-")}-heading`} className="text-sm font-bold text-[var(--color-ink)] mb-3">
        {title}
      </h3>
      <MetadataList items={items} layout={layout} columns={columns} />
    </section>
  );
}

export type { MetadataItem, MetadataListProps, MetadataGroupProps };