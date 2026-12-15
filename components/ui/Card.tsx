"use client";

import { type ReactNode, type HTMLAttributes, type DetailsHTMLAttributes } from "react";

interface CardProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
  className?: string;
  padded?: boolean;
  onClick?: () => void;
  variant?: "default" | "elevated" | "outlined";
}

export function Card({ 
  children, 
  className = "", 
  padded = true, 
  onClick, 
  variant = "default",
  ...props 
}: CardProps) {
  const variantStyles = {
    default: "border border-[var(--color-border)] bg-[var(--color-surface)]",
    elevated: "border-none bg-[var(--color-surface)] shadow-lg",
    outlined: "border-2 border-[var(--color-border-strong)] bg-[var(--color-surface)]",
  };

  const isClickable = !!onClick;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!isClickable) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick?.();
    }
  };

  return (
    <article
      className={`${variantStyles[variant]} rounded-xl ${padded ? "p-4 sm:p-5" : ""} ${isClickable ? "cursor-pointer transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring-color)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface)]" : ""} ${className}`}
      onClick={onClick}
      {...(isClickable ? { tabIndex: 0, role: "button", onKeyDown: handleKeyDown } : {})}
      {...props}
    >
      {children}
    </article>
  );
}

interface CardHeaderProps {
  title: string;
  subtitle?: string | ReactNode;
  badge?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function CardHeader({ title, subtitle, badge, action, className = "" }: CardHeaderProps) {
  return (
    <div className={`flex flex-col justify-between gap-3 sm:flex-row sm:items-start ${className}`}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-bold text-[var(--color-ink)] text-balance">{title}</h3>
          {badge}
        </div>
        {subtitle && <p className="mt-2 text-sm leading-5 text-[var(--color-ink)]/70 text-pretty">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

interface CardMetaProps {
  children: ReactNode;
  className?: string;
}

export function CardMeta({ children, className = "" }: CardMetaProps) {
  return (
    <div className={`mt-4 grid grid-cols-2 gap-3 border-t border-[var(--color-border)] pt-3 text-xs ${className}`}>
      {children}
    </div>
  );
}

interface CardMetaItemProps {
  label: string;
  value: ReactNode;
  className?: string;
  tabular?: boolean;
}

export function CardMetaItem({ label, value, className = "", tabular = false }: CardMetaItemProps) {
  return (
    <div className={className}>
      <span className="text-[10px] font-semibold uppercase text-[var(--color-ink)]/50">{label}</span>
      <span className={`mt-1 block sm:mt-0 text-[var(--color-ink)]/70 ${tabular ? "tabular-nums font-semibold text-[var(--color-pin)] font-mono" : ""}`}>
        {value}
      </span>
    </div>
  );
}

interface CardActionsProps {
  children: ReactNode;
  className?: string;
  align?: "start" | "center" | "end" | "stretch";
}

export function CardActions({ children, className = "", align = "start" }: CardActionsProps) {
  const alignStyles = {
    start: "justify-start",
    center: "justify-center",
    end: "justify-end",
    stretch: "",
  };
  return (
    <div className={`mt-4 flex flex-col gap-2 sm:flex-row ${alignStyles[align]} ${className}`}>
      {children}
    </div>
  );
}

interface CardSectionProps extends DetailsHTMLAttributes<HTMLDetailsElement> {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  defaultOpen?: boolean;
}

export function CardSection({ title, icon, children, className = "", defaultOpen = false, ...props }: CardSectionProps) {
  return (
    <details className={`mt-4 border border-[var(--color-border)] bg-[var(--color-surface)] rounded-lg ${className}`} open={defaultOpen} {...props}>
      <summary className="p-3 text-xs font-semibold text-[var(--color-ink)]/70 cursor-pointer flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring-color)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface)]">
        {icon}
        {title}
      </summary>
      <div className="px-3 pb-3 border-t border-[var(--color-border)] text-xs text-[var(--color-ink)]/70 space-y-2">
        {children}
      </div>
    </details>
  );
}

interface CardDividerProps {
  className?: string;
}

export function CardDivider({ className = "" }: CardDividerProps) {
  return <hr className={`border-[var(--color-border)] my-3 ${className}`} />;
}

export type { CardProps, CardHeaderProps, CardMetaProps, CardMetaItemProps, CardActionsProps, CardSectionProps, CardDividerProps };