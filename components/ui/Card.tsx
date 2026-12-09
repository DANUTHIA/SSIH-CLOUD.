"use client";

import { type ReactNode, type HTMLAttributes, type DetailsHTMLAttributes } from "react";

interface CardProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
  className?: string;
  padded?: boolean;
  onClick?: () => void;
}

export function Card({ children, className = "", padded = true, onClick, ...props }: CardProps) {
  return (
    <article
      className={`border border-[#1E7A55]/20 bg-[#F7F4EC] rounded-xl ${padded ? "p-4 sm:p-5" : ""} ${onClick ? "cursor-pointer" : ""} ${className}`}
      onClick={onClick}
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
  className?: string;
}

export function CardHeader({ title, subtitle, badge, className = "" }: CardHeaderProps) {
  return (
    <div className={`flex flex-col justify-between gap-3 sm:flex-row sm:items-start ${className}`}>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-bold text-[#0D3C25] text-balance">{title}</h3>
          {badge}
        </div>
        {subtitle && <p className="mt-2 text-sm leading-5 text-[#0D3C25]/70 text-pretty">{subtitle}</p>}
      </div>
    </div>
  );
}

interface CardMetaProps {
  children: ReactNode;
  className?: string;
}

export function CardMeta({ children, className = "" }: CardMetaProps) {
  return (
    <div className={`mt-4 grid grid-cols-2 gap-3 border-t border-[#1E7A55]/20 pt-3 text-xs ${className}`}>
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
      <span className="text-[10px] font-semibold uppercase text-[#0D3C25]/50">{label}</span>
      <span className={`mt-1 block sm:mt-0 text-[#0D3C25]/70 ${tabular ? "tabular-nums font-semibold text-[#1E7A55]" : ""}`}>
        {value}
      </span>
    </div>
  );
}

interface CardActionsProps {
  children: ReactNode;
  className?: string;
}

export function CardActions({ children, className = "" }: CardActionsProps) {
  return (
    <div className={`mt-4 flex flex-col gap-2 sm:flex-row ${className}`}>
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
    <details className={`mt-4 border border-[#1E7A55]/20 bg-[#F7F4EC] rounded-lg ${className}`} open={defaultOpen} {...props}>
      <summary className="p-3 text-xs font-semibold text-[#0D3C25]/70 cursor-pointer flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3]">
        {icon}
        {title}
      </summary>
      <div className="px-3 pb-3 border-t border-[#1E7A55]/20 text-xs text-[#0D3C25]/70 space-y-2">
        {children}
      </div>
    </details>
  );
}

export type { CardProps, CardHeaderProps, CardMetaProps, CardMetaItemProps, CardActionsProps, CardSectionProps };