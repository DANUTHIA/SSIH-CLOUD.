"use client";

import { type ReactNode } from "react";
import { Button } from "./Button";
import { useReducedMotion } from "./motion";

type EmptyStateVariant = 
  | "default" 
  | "search" 
  | "dataset" 
  | "requests" 
  | "messages" 
  | "alerts" 
  | "reports" 
  | "categories" 
  | "map" 
  | "data-wanted" 
  | "conversion" 
  | "analytics" 
  | "no-access" 
  | "offline";

interface EmptyStateAction {
  label: string;
  onClick: () => void;
  variant?: "primary" | "secondary" | "ghost" | "outline";
  icon?: ReactNode;
}

interface EmptyStateConfig {
  title: string;
  description: string;
  icon: ReactNode;
  illustration?: ReactNode;
  defaultAction?: EmptyStateAction;
}

interface EmptyStateProps {
  variant?: EmptyStateVariant;
  title?: string;
  description?: string;
  icon?: ReactNode;
  illustration?: ReactNode;
  action?: EmptyStateAction;
  secondaryAction?: EmptyStateAction;
  className?: string;
  showRetry?: boolean;
  onRetry?: () => void;
}

const emptyStateConfigs: Record<EmptyStateVariant, EmptyStateConfig> = {
  default: {
    title: "Nothing here yet",
    description: "There's no content to display. Try adjusting your filters or check back later.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  search: {
    title: "No results found",
    description: "Try adjusting your search terms or filters to find what you're looking for.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <circle cx="11" cy="11" r="8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M21 21l-4.35-4.35" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    defaultAction: { label: "Clear filters", variant: "outline", onClick: () => {} },
  },
  dataset: {
    title: "No datasets yet",
    description: "Be the first to upload spatial data to this category.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points="17 8 12 3 7 8" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="12" y1="3" x2="12" y2="15" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    defaultAction: { label: "Upload data", variant: "primary", icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
        <path d="M12 5v14M5 12h14" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ), onClick: () => {} },
  },
  requests: {
    title: "No access requests",
    description: "When someone requests access to your data, it will appear here.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="9" cy="7" r="4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  messages: {
    title: "No messages yet",
    description: "Start a conversation with a data provider or respond to a request.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    defaultAction: { label: "Browse providers", variant: "outline", onClick: () => {} },
  },
  alerts: {
    title: "No saved searches",
    description: "Save a search to get notified when new matching data is published.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    defaultAction: { label: "Create search", variant: "primary", onClick: () => {} },
  },
  reports: {
    title: "No problem reports",
    description: "Your datasets don't have any reported issues.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <circle cx="12" cy="12" r="10" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 8v4M12 16h.01" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  categories: {
    title: "No data in this category",
    description: "This category doesn't have any datasets yet. You could be the first to contribute!",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="12" cy="10" r="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    defaultAction: { label: "Post data request", variant: "outline", icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
        <path d="M12 5v14M5 12h14" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ), onClick: () => {} },
  },
  map: {
    title: "No data in this area",
    description: "No datasets found within the selected map area. Try zooming out or adjusting your search.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="12" cy="10" r="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    defaultAction: { label: "Search all data", variant: "outline", onClick: () => {} },
  },
  "data-wanted": {
    title: "No data requests yet",
    description: "Be the first to post a data need and help providers understand what's in demand.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    defaultAction: { label: "Post a data need", variant: "primary", icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
        <path d="M12 5v14M5 12h14" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ), onClick: () => {} },
  },
  conversion: {
    title: "No conversions yet",
    description: "Convert datasets to different formats or coordinate systems from the dataset detail page.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <path d="M23 4v6h-6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M1 20v-6h6" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    defaultAction: { label: "Browse datasets", variant: "outline", onClick: () => {} },
  },
  analytics: {
    title: "No analytics data yet",
    description: "Analytics will appear once your datasets start getting views and requests.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <path d="M3 3v18h18" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M19 9v9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M15 13v5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M11 17v1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  "no-access": {
    title: "Access restricted",
    description: "You don't have permission to view this content. Contact your administrator for access.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <rect x="2" y="6" width="20" height="12" rx="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M6 6v12M18 6v12" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 6v12" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  offline: {
    title: "You're offline",
    description: "Check your internet connection and try again.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <path d="M1 1l22 22" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M10.71 5.05A16 16 0 0 1 22.58 9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8.59 3.14A21 21 0 0 1 25 12" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    defaultAction: { label: "Retry", variant: "primary", onClick: () => window.location.reload() },
  },
} as const;

export function EmptyState({
  variant = "default",
  title,
  description,
  icon,
  illustration,
  action,
  secondaryAction,
  className = "",
  showRetry = false,
  onRetry,
}: EmptyStateProps) {
  const prefersReduced = useReducedMotion();
  const config = emptyStateConfigs[variant];
  
  const finalTitle = title || config.title;
  const finalDescription = description || config.description;
  const finalIcon = icon || config.icon;
  const finalIllustration = illustration || config.illustration;
  const finalAction = action || config.defaultAction;

  const containerStyles = prefersReduced 
    ? "opacity-100 transform-none" 
    : "animate-slide-up";

  return (
    <div 
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center ${containerStyles} ${className}`}
      role="status"
      aria-live="polite"
    >
      {finalIllustration ? (
        <div className="mb-6" aria-hidden="true">{finalIllustration}</div>
      ) : (
        <div 
          className={`mb-6 flex items-center justify-center w-16 h-16 rounded-full bg-[var(--color-muted)]/50 text-[var(--color-ink)]/40 ${prefersReduced ? "opacity-100 transform-none" : "animate-scale-in"}`}
          aria-hidden="true"
        >
          {finalIcon}
        </div>
      )}

      <h2 className={`text-lg sm:text-xl font-bold text-[var(--color-ink)] mb-2 ${prefersReduced ? "opacity-100 transform-none" : "animate-slide-up"} [animation-delay:60ms]`}>
        {finalTitle}
      </h2>

      <p className={`text-sm sm:text-base text-[var(--color-ink)]/70 max-w-md mx-auto mb-6 ${prefersReduced ? "opacity-100 transform-none" : "animate-slide-up"} [animation-delay:120ms]`}>
        {finalDescription}
      </p>

      {(finalAction || secondaryAction) && (
        <div 
          className={`flex flex-col sm:flex-row gap-3 w-full max-w-md ${prefersReduced ? "opacity-100 transform-none" : "animate-slide-up"} [animation-delay:180ms]`}
          role="group"
          aria-label="Actions"
        >
          {finalAction && (
            <Button 
              variant={finalAction.variant || "primary"} 
              size="md"
              onClick={finalAction.onClick}
              className="w-full sm:w-auto"
            >
              {finalAction.icon && <span aria-hidden="true">{finalAction.icon}</span>}
              {finalAction.label}
            </Button>
          )}
          {secondaryAction && (
            <Button 
              variant={secondaryAction.variant || "outline"} 
              size="md"
              onClick={secondaryAction.onClick}
              className="w-full sm:w-auto"
            >
              {secondaryAction.icon && <span aria-hidden="true">{secondaryAction.icon}</span>}
              {secondaryAction.label}
            </Button>
          )}
        </div>
      )}

      {showRetry && onRetry && (
        <Button 
          variant="outline" 
          size="md"
          onClick={onRetry}
          className="mt-4 w-full sm:w-auto"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4 mr-2" stroke="currentColor" strokeWidth="2">
            <path d="M23 4v6h-6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M1 20v-6h6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptySearchResults({ onClearFilters, onNewSearch }: { onClearFilters?: () => void; onNewSearch?: () => void }) {
  return (
    <EmptyState
      variant="search"
      action={onNewSearch ? { label: "New search", onClick: onNewSearch, variant: "primary" } : undefined}
      secondaryAction={onClearFilters ? { label: "Clear filters", onClick: onClearFilters, variant: "outline" } : undefined}
    />
  );
}

export function EmptyDatasetList({ onUpload }: { onUpload?: () => void }) {
  return (
    <EmptyState
      variant="dataset"
      action={onUpload ? { label: "Upload data", onClick: onUpload, variant: "primary", icon: (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
          <path d="M12 5v14M5 12h14" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) } : undefined}
    />
  );
}

export function EmptyDataWanted({ onPostNeed }: { onPostNeed?: () => void }) {
  return (
    <EmptyState
      variant="data-wanted"
      action={onPostNeed ? { label: "Post a data need", onClick: onPostNeed, variant: "primary", icon: (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
          <path d="M12 5v14M5 12h14" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) } : undefined}
    />
  );
}

export function EmptyCategory({ onPostRequest }: { onPostRequest?: () => void }) {
  return (
    <EmptyState
      variant="categories"
      action={onPostRequest ? { label: "Request data", onClick: onPostRequest, variant: "outline", icon: (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
          <path d="M12 5v14M5 12h14" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) } : undefined}
    />
  );
}

export function EmptyMessages({ onBrowseProviders }: { onBrowseProviders?: () => void }) {
  return (
    <EmptyState
      variant="messages"
      action={onBrowseProviders ? { label: "Browse providers", onClick: onBrowseProviders, variant: "outline" } : undefined}
    />
  );
}

export function EmptyAlerts({ onCreateSearch }: { onCreateSearch?: () => void }) {
  return (
    <EmptyState
      variant="alerts"
      action={onCreateSearch ? { label: "Create search", onClick: onCreateSearch, variant: "primary" } : undefined}
    />
  );
}

export function EmptyRequests() {
  return <EmptyState variant="requests" />;
}

export function EmptyReports() {
  return <EmptyState variant="reports" />;
}

export function EmptyConversion({ onBrowseDatasets }: { onBrowseDatasets?: () => void }) {
  return (
    <EmptyState
      variant="conversion"
      action={onBrowseDatasets ? { label: "Browse datasets", onClick: onBrowseDatasets, variant: "outline" } : undefined}
    />
  );
}

export function EmptyAnalytics() {
  return <EmptyState variant="analytics" />;
}

export function EmptyNoAccess({ onRequestAccess }: { onRequestAccess?: () => void }) {
  return (
    <EmptyState
      variant="no-access"
      action={onRequestAccess ? { label: "Request access", onClick: onRequestAccess, variant: "primary" } : undefined}
    />
  );
}

export function EmptyOffline() {
  return <EmptyState variant="offline" />;
}

export function EmptyDefault({ title, description, action }: { title?: string; description?: string; action?: EmptyStateAction }) {
  return (
    <EmptyState
      variant="default"
      title={title}
      description={description}
      action={action}
    />
  );
}

export type { EmptyStateProps, EmptyStateAction, EmptyStateVariant };