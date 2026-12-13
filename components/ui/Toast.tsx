"use client";

import { useEffect, useState, type ReactNode, createContext, useContext } from "react";
import { Button } from "./Button";
import { useReducedMotion } from "./motion";

type ToastVariant = "default" | "success" | "warning" | "danger" | "info";
type ToastPosition = "top-right" | "top-left" | "bottom-right" | "bottom-left" | "top-center" | "bottom-center";

interface Toast {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  duration?: number;
  action?: { label: string; onClick: () => void };
  dismissible?: boolean;
}

interface ToastContextValue {
  toasts: Toast[];
  addToast: (toast: Omit<Toast, "id">) => string;
  removeToast: (id: string) => void;
  clearToasts: () => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = (toast: Omit<Toast, "id">) => {
    const id = Math.random().toString(36).substring(2, 9);
    const newToast = { ...toast, id };
    setToasts((prev) => [...prev, newToast]);
    return id;
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const clearToasts = () => {
    setToasts([]);
  };

  return (
    <ToastContext.Provider value={{ toasts, addToast, removeToast, clearToasts }}>
      {children}
      <ToastContainer toasts={toasts} onRemove={removeToast} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}

interface ToastContainerProps {
  toasts: Toast[];
  onRemove: (id: string) => void;
  position?: ToastPosition;
  className?: string;
}

function ToastContainer({ toasts, onRemove, position = "top-right", className = "" }: ToastContainerProps) {
  const prefersReduced = useReducedMotion();

  const positionStyles: Record<ToastPosition, string> = {
    "top-right": "top-4 right-4",
    "top-left": "top-4 left-4",
    "bottom-right": "bottom-4 right-4",
    "bottom-left": "bottom-4 left-4",
    "top-center": "top-4 left-1/2 -translate-x-1/2",
    "bottom-center": "bottom-4 left-1/2 -translate-x-1/2",
  };

  if (toasts.length === 0) return null;

  return (
    <div 
      className={`fixed z-[var(--z-toast)] flex flex-col gap-2 p-2 pointer-events-none ${positionStyles[position]} ${className}`}
      role="region"
      aria-label="Notifications"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onRemove={onRemove} prefersReduced={prefersReduced} />
      ))}
    </div>
  );
}

interface ToastItemProps {
  toast: Toast;
  onRemove: (id: string) => void;
  prefersReduced: boolean;
}

function ToastItem({ toast, onRemove, prefersReduced }: ToastItemProps) {
  const { id, title, description, variant = "default", duration = 5000, action, dismissible = true } = toast;

  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(() => onRemove(id), duration);
      return () => clearTimeout(timer);
    }
  }, [id, duration, onRemove]);

  const variantStyles: Record<ToastVariant, string> = {
    default: "border-[var(--color-border)] bg-[var(--color-surface)]",
    success: "border-[var(--color-success)] bg-[var(--color-success-bg)]",
    warning: "border-[var(--color-warning)] bg-[var(--color-warning-bg)]",
    danger: "border-[var(--color-danger)] bg-[var(--color-danger-bg)]",
    info: "border-[var(--color-info)] bg-[var(--color-info-bg)]",
  };

  const iconStyles: Record<ToastVariant, string> = {
    default: "text-[var(--color-ink)]/50",
    success: "text-[var(--color-success)]",
    warning: "text-[var(--color-warning)]",
    danger: "text-[var(--color-danger)]",
    info: "text-[var(--color-info)]",
  };

  const icons: Record<ToastVariant, ReactNode> = {
    default: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 8v4M12 16h.01" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    success: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="2">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" strokeLinecap="round" strokeLinejoin="round" />
        <polyline points="22 4 12 14.01 9 11.01" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    warning: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="2">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 9v4M12 17h.01" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    danger: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M15 9l-6 6M9 9l6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
    info: (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="2">
        <circle cx="12" cy="12" r="10" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 16v-4M12 8h.01" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  };

  const animationClass = prefersReduced ? "" : "animate-slide-right";

  return (
    <div
      className={`pointer-events-auto flex items-start gap-3 p-4 rounded-lg border shadow-lg min-w-[300px] max-w-md ${variantStyles[variant]} ${animationClass}`}
      role="alert"
      aria-live="assertive"
      data-toast-id={id}
    >
      <div className={`flex-shrink-0 ${iconStyles[variant]}`} aria-hidden="true">
        {icons[variant]}
      </div>
      <div className="flex-1 min-w-0">
        <h4 className="text-sm font-semibold text-[var(--color-ink)]">{title}</h4>
        {description && (
          <p className="mt-1 text-sm text-[var(--color-ink)]/70">{description}</p>
        )}
        {action && (
          <div className="mt-3">
            <Button variant="ghost" size="sm" onClick={() => { action.onClick(); onRemove(id); }}>
              {action.label}
            </Button>
          </div>
        )}
      </div>
      {dismissible && (
        <button
          type="button"
          onClick={() => onRemove(id)}
          className="flex-shrink-0 p-1 rounded text-[var(--color-ink)]/40 hover:text-[var(--color-ink)] hover:bg-[var(--color-muted)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring-color)]"
          aria-label="Dismiss notification"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
            <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
    </div>
  );
}

export function toastSuccess(title: string, description?: string, action?: Toast["action"]) {
  return { title, description, variant: "success" as ToastVariant, action };
}

export function toastError(title: string, description?: string, action?: Toast["action"]) {
  return { title, description, variant: "danger" as ToastVariant, action };
}

export function toastWarning(title: string, description?: string, action?: Toast["action"]) {
  return { title, description, variant: "warning" as ToastVariant, action };
}

export function toastInfo(title: string, description?: string, action?: Toast["action"]) {
  return { title, description, variant: "info" as ToastVariant, action };
}

export function toastDefault(title: string, description?: string, action?: Toast["action"]) {
  return { title, description, variant: "default" as ToastVariant, action };
}

export type { Toast, ToastVariant, ToastPosition };