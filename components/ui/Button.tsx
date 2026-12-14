"use client";

import { forwardRef, type ButtonHTMLAttributes, type AnchorHTMLAttributes, type Ref, type ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "success" | "warning" | "outline";
export type ButtonSize = "sm" | "md" | "lg";

interface BaseButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  fullWidth?: boolean;
}

export type ButtonProps = BaseButtonProps & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled">;
export type LinkButtonProps = BaseButtonProps & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "disabled"> & { asChild: true; href: string };

const baseStyles = "inline-flex items-center justify-center font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring-color)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface)] disabled:cursor-not-allowed disabled:opacity-50 press-feedback";

const variantStyles: Record<ButtonVariant, string> = {
  primary: "bg-[var(--color-ink)] text-[var(--color-cream)] hover:bg-[var(--color-ink)]/90 active:bg-[var(--color-ink)] focus-visible:ring-[var(--color-mint)]",
  secondary: "bg-[var(--color-cream)] text-[var(--color-pin)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] active:bg-[var(--color-surface-active)] focus-visible:ring-[var(--color-mint)]",
  outline: "bg-transparent text-[var(--color-ink)] border border-[var(--color-border)] hover:bg-[var(--color-surface-hover)] active:bg-[var(--color-surface-active)] focus-visible:ring-[var(--color-mint)]",
  ghost: "bg-transparent text-[var(--color-ink)] hover:bg-[var(--color-muted)] active:bg-[var(--color-muted)] focus-visible:ring-[var(--color-mint)]",
  danger: "bg-[var(--color-danger)] text-[var(--color-cream)] hover:bg-[var(--color-danger)]/90 active:bg-[var(--color-danger)] focus-visible:ring-[var(--color-danger)]",
  success: "bg-[var(--color-success)] text-[var(--color-cream)] hover:bg-[var(--color-success)]/90 active:bg-[var(--color-success)] focus-visible:ring-[var(--color-success)]",
  warning: "bg-[var(--color-warning)] text-[var(--color-ink)] hover:bg-[var(--color-warning)]/90 active:bg-[var(--color-warning)] focus-visible:ring-[var(--color-warning)]",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-11 px-3 text-xs gap-1.5 min-w-[44px]",
  md: "h-11 px-4 text-sm gap-2 min-w-[44px]",
  lg: "h-12 px-5 text-base gap-2 min-w-[44px]",
};

function ButtonComponent(props: ButtonProps | LinkButtonProps, ref: React.Ref<HTMLButtonElement | HTMLAnchorElement>) {
  const { variant = "primary", size = "md", isLoading, children, className = "", disabled, fullWidth, ...rest } = props;
  type CleanLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { asChild?: boolean; href?: string };
  const linkRest = { ...rest } as CleanLinkProps;
  delete linkRest.asChild;
  delete linkRest.href;
  type CleanButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { asChild?: boolean; href?: string };
  const buttonRest = { ...rest } as CleanButtonProps;
  delete buttonRest.asChild;
  delete buttonRest.href;
  const isLink = "asChild" in props && props.asChild === true;
  const href = isLink ? (props as LinkButtonProps).href : undefined;

  const baseClassName = `${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} rounded-lg ${fullWidth ? "w-full" : ""} ${className}`;

  if (isLink) {
    return (
      <a
        ref={ref as Ref<HTMLAnchorElement>}
        href={href!}
        className={baseClassName}
        aria-busy={isLoading}
        aria-disabled={disabled || isLoading}
        {...linkRest}
      >
        {isLoading && (
          <svg
            className="h-4 w-4 animate-spin"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
        )}
        {children}
      </a>
    );
  }

  return (
    <button
      disabled={disabled || isLoading}
      className={baseClassName}
      aria-busy={isLoading}
      aria-disabled={disabled || isLoading}
      ref={ref as Ref<HTMLButtonElement>}
      {...buttonRest}
    >
      {isLoading && (
        <svg
          className="h-4 w-4 animate-spin"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      )}
      {children}
    </button>
  );
}

export const Button = forwardRef(ButtonComponent);
Button.displayName = "Button";