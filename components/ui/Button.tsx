"use client";

import { forwardRef, type ButtonHTMLAttributes, type AnchorHTMLAttributes, type ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "success" | "warning";
export type ButtonSize = "sm" | "md" | "lg";

interface BaseButtonProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}

type ButtonProps = BaseButtonProps & ButtonHTMLAttributes<HTMLButtonElement>;
type LinkButtonProps = BaseButtonProps & AnchorHTMLAttributes<HTMLAnchorElement> & { asChild: true };

const baseStyles = "inline-flex items-center justify-center font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#62F8B3] disabled:cursor-not-allowed disabled:opacity-50";

const variantStyles: Record<ButtonVariant, string> = {
  primary: "bg-[#0D3C25] text-[#F7F4EC] hover:bg-[#0D3C25]/90",
  secondary: "border border-[#62F8B3]/40 bg-[#F7F4EC] text-[#1E7A55] hover:bg-[#62F8B3]/10",
  ghost: "text-[#0D3C25]/70 hover:bg-[#0D3C25]/5",
  danger: "bg-[#991B1B] text-[#FEF2F2] hover:bg-[#7F1D1D]",
  success: "bg-[#1E7A55] text-[#F7F4EC] hover:bg-[#1E7A55]/90",
  warning: "bg-[#FBBF24] text-[#92400E] hover:bg-[#FBBF24]/90",
};

const sizeStyles: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-xs",
  md: "h-10 px-4 text-xs",
  lg: "h-11 px-5 text-sm",
};

function ButtonComponent(props: ButtonProps | LinkButtonProps, ref: React.Ref<HTMLButtonElement | HTMLAnchorElement>) {
  const { variant = "primary", size = "md", isLoading, children, className = "", disabled, asChild, href, ...rest } = props;
  const isLink = asChild === true;
  const Component = isLink ? "a" : "button";

  return (
    <Component
      ref={ref as any}
      disabled={!isLink && (disabled || isLoading)}
      href={isLink ? href : undefined}
      className={`${baseStyles} ${variantStyles[variant]} ${sizeStyles[size]} rounded-lg ${className}`}
      {...rest}
    >
      {isLoading && (
        <svg
          className="mr-2 h-4 w-4 animate-spin"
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
    </Component>
  );
}

export const Button = forwardRef(ButtonComponent);
Button.displayName = "Button";

export type { ButtonVariant, ButtonSize };
export type { ButtonProps, LinkButtonProps };