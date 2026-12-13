"use client";

import { type ReactNode } from "react";
import { Button } from "./Button";
import { useReducedMotion } from "./motion";

type ErrorStateVariant = "default" | "not-found" | "forbidden" | "server" | "network" | "validation" | "generic";

interface ErrorStateAction {
  label: string;
  onClick: () => void;
  variant?: "primary" | "secondary" | "ghost" | "outline";
  icon?: ReactNode;
}

interface ErrorStateConfig {
  title: string;
  description: string;
  icon: ReactNode;
  statusCode?: number;
  defaultAction?: ErrorStateAction;
}

interface ErrorStateProps {
  variant?: ErrorStateVariant;
  title?: string;
  description?: string;
  icon?: ReactNode;
  statusCode?: number;
  error?: Error | null;
  action?: ErrorStateAction;
  secondaryAction?: ErrorStateAction;
  className?: string;
  showDetails?: boolean;
  details?: string;
  onRetry?: () => void;
}

const errorStateConfigs: Record<ErrorStateVariant, ErrorStateConfig> = {
  default: {
    title: "Something went wrong",
    description: "We encountered an unexpected error. Please try again or contact support if the problem persists.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <circle cx="12" cy="12" r="10" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 8v4M12 16h.01" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  "not-found": {
    title: "Page not found",
    description: "The page you're looking for doesn't exist or has been moved.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <circle cx="12" cy="12" r="10" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 8v4M12 16h.01" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    statusCode: 404,
    defaultAction: { label: "Go home", variant: "primary", onClick: () => { window.location.href = "/"; } },
  },
  forbidden: {
    title: "Access denied",
    description: "You don't have permission to access this resource.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <rect x="2" y="6" width="20" height="12" rx="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M6 6v12M18 6v12" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    statusCode: 403,
    defaultAction: { label: "Go back", variant: "secondary", onClick: () => { window.history.back(); } },
  },
  server: {
    title: "Server error",
    description: "Our servers are experiencing issues. Please try again in a few minutes.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <rect x="2" y="3" width="20" height="14" rx="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8 21h8M12 17v4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    statusCode: 500,
    defaultAction: { label: "Try again", variant: "primary", onClick: () => { window.location.reload(); } },
  },
  network: {
    title: "Connection lost",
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
    defaultAction: { label: "Retry", variant: "primary", onClick: () => { window.location.reload(); } },
  },
  validation: {
    title: "Invalid input",
    description: "Please check your input and try again.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <circle cx="12" cy="12" r="10" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 8v4M12 16h.01" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    statusCode: 400,
  },
  generic: {
    title: "An error occurred",
    description: "Something unexpected happened. Please try again.",
    icon: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8" stroke="currentColor" strokeWidth="1.5">
        <circle cx="12" cy="12" r="10" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 8v4M12 16h.01" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
} as const;

export function ErrorState({
  variant = "default",
  title,
  description,
  icon,
  statusCode,
  error,
  action,
  secondaryAction,
  className = "",
  showDetails = false,
  details,
  onRetry,
}: ErrorStateProps) {
  const prefersReduced = useReducedMotion();
  const config = errorStateConfigs[variant];
  
  const finalTitle = title || config.title;
  const finalDescription = description || config.description;
  const finalIcon = icon || config.icon;
  const finalStatusCode = statusCode || config.statusCode;
  const finalAction = action || config.defaultAction;

  const containerStyles = prefersReduced 
    ? "opacity-100 transform-none" 
    : "animate-slide-up";

  return (
    <div 
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center ${containerStyles} ${className}`}
      role="alert"
      aria-live="assertive"
    >
      <div 
        className={`mb-6 flex items-center justify-center w-16 h-16 rounded-full bg-[var(--color-danger-bg)] text-[var(--color-danger)] ${prefersReduced ? "opacity-100 transform-none" : "animate-scale-in"}`}
        aria-hidden="true"
      >
        {finalIcon}
      </div>

      {finalStatusCode && (
        <span className="mb-3 text-[10px] font-bold uppercase text-[var(--color-danger)] tracking-wider">
          Error {finalStatusCode}
        </span>
      )}

      <h2 className={`text-lg sm:text-xl font-bold text-[var(--color-ink)] mb-2 ${prefersReduced ? "opacity-100 transform-none" : "animate-slide-up"} [animation-delay:60ms]`}>
        {finalTitle}
      </h2>

      <p className={`text-sm sm:text-base text-[var(--color-ink)]/70 max-w-md mx-auto mb-6 ${prefersReduced ? "opacity-100 transform-none" : "animate-slide-up"} [animation-delay:120ms]`}>
        {finalDescription}
      </p>

      {error && showDetails && (
        <details className="mb-6 w-full max-w-md text-left">
          <summary className="text-sm text-[var(--color-ink)]/50 hover:text-[var(--color-ink)] cursor-pointer select-none mb-2">
            Technical details
          </summary>
          <pre className="p-3 text-[10px] font-mono tabular-nums bg-[var(--color-muted)]/50 rounded-lg text-[var(--color-ink)]/70 overflow-x-auto whitespace-pre-wrap">
            {details || error.message || error.stack || "No additional details available"}
          </pre>
        </details>
      )}

      <div 
        className={`flex flex-col sm:flex-row gap-3 w-full max-w-md ${prefersReduced ? "opacity-100 transform-none" : "animate-slide-up"} [animation-delay:180ms]`}
        role="group"
        aria-label="Error actions"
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
        {onRetry && !finalAction && (
          <Button 
            variant="primary" 
            size="md"
            onClick={onRetry}
            className="w-full sm:w-auto"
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
    </div>
  );
}

export function ErrorNotFound({ action }: { action?: ErrorStateAction }) {
  return <ErrorState variant="not-found" action={action} />;
}

export function ErrorForbidden({ action }: { action?: ErrorStateAction }) {
  return <ErrorState variant="forbidden" action={action} />;
}

export function ErrorServer({ action }: { action?: ErrorStateAction }) {
  return <ErrorState variant="server" action={action} />;
}

export function ErrorNetwork({ action }: { action?: ErrorStateAction }) {
  return <ErrorState variant="network" action={action} />;
}

export function ErrorValidation({ action, error }: { action?: ErrorStateAction; error?: Error }) {
  return <ErrorState variant="validation" action={action} error={error || null} showDetails={!!error} />;
}

export function ErrorGeneric({ action, error, onRetry }: { action?: ErrorStateAction; error?: Error; onRetry?: () => void }) {
  return <ErrorState variant="generic" action={action} error={error || null} onRetry={onRetry} showDetails={!!error} />;
}

export type { ErrorStateProps, ErrorStateAction, ErrorStateVariant };