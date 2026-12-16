"use client";

import { 
  type ReactNode, 
  type HTMLAttributes, 
  type TableHTMLAttributes, 
  type ThHTMLAttributes, 
  type TdHTMLAttributes, 
  forwardRef 
} from "react";

export type TableVariant = "default" | "striped" | "bordered";
export type TableSize = "sm" | "md" | "lg";

interface TableProps extends TableHTMLAttributes<HTMLTableElement> {
  children: ReactNode;
  variant?: TableVariant;
  size?: TableSize;
  className?: string;
}

const sizeStyles: Record<TableSize, string> = {
  sm: "text-xs",
  md: "text-sm",
  lg: "text-base",
};

const variantStyles: Record<TableVariant, string> = {
  default: "",
  striped: "striped-table",
  bordered: "bordered-table",
};

export const Table = forwardRef<HTMLTableElement, TableProps>(
  ({ children, variant = "default", size = "md", className = "", ...props }, ref) => (
    <div className="overflow-x-auto px-4 sm:px-0" role="region" aria-label="Data table" tabIndex={0}>
      <table
        ref={ref}
        className={`w-full border-collapse ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
        {...props}
      >
        {children}
      </table>
    </div>
  )
);
Table.displayName = "Table";

interface TheadProps extends HTMLAttributes<HTMLTableSectionElement> {
  children: ReactNode;
  className?: string;
}

export function Thead({ children, className = "", ...props }: TheadProps) {
  return (
    <thead className={`bg-[var(--color-muted)]/50 ${className}`} {...props}>
      {children}
    </thead>
  );
}

interface TbodyProps extends HTMLAttributes<HTMLTableSectionElement> {
  children: ReactNode;
  className?: string;
}

export function Tbody({ children, className = "", ...props }: TbodyProps) {
  return (
    <tbody className={`divide-y divide-[var(--color-border)] ${className}`} {...props}>
      {children}
    </tbody>
  );
}

interface TrProps extends HTMLAttributes<HTMLTableRowElement> {
  children: ReactNode;
  className?: string;
  selectable?: boolean;
  selected?: boolean;
}

export function Tr({ children, className = "", selectable, selected, ...props }: TrProps) {
  return (
    <tr 
      className={`transition-colors ${selectable ? "cursor-pointer hover:bg-[var(--color-surface-hover)]" : ""} ${selected ? "bg-[var(--color-surface-selected)]" : ""} ${className}`}
      {...props}
    >
      {children}
    </tr>
  );
}

interface ThProps extends ThHTMLAttributes<HTMLTableCellElement> {
  children: ReactNode;
  className?: string;
  align?: "left" | "center" | "right";
  width?: string;
  nowrap?: boolean;
}

export function Th({ children, className = "", align = "left", width, nowrap, ...props }: ThProps) {
  return (
    <th
      scope="col"
      style={{ width }}
      className={`px-3 py-2.5 font-semibold text-[var(--color-ink)]/70 text-left ${align === "center" ? "text-center" : align === "right" ? "text-right" : ""} ${nowrap ? "whitespace-nowrap" : ""} ${className}`}
      {...props}
    >
      {children}
    </th>
  );
}

interface TdProps extends TdHTMLAttributes<HTMLTableCellElement> {
  children: ReactNode;
  className?: string;
  align?: "left" | "center" | "right";
  nowrap?: boolean;
  tabular?: boolean;
}

export function Td({ children, className = "", align = "left", nowrap, tabular, ...props }: TdProps) {
  return (
    <td
      className={`px-3 py-2.5 text-[var(--color-ink)] ${align === "center" ? "text-center" : align === "right" ? "text-right" : ""} ${nowrap ? "whitespace-nowrap" : ""} ${tabular ? "font-mono tabular-nums" : ""} ${className}`}
      {...props}
    >
      {children}
    </td>
  );
}

interface TableHeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function TableHeader({ title, description, action, className = "" }: TableHeaderProps) {
  return (
    <div className={`flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4 ${className}`}>
      <div>
        <h2 className="text-lg font-bold text-[var(--color-ink)]">{title}</h2>
        {description && <p className="mt-1 text-sm text-[var(--color-ink)]/70">{description}</p>}
      </div>
      {action && <div className="shrink-0 mt-2 sm:mt-0">{action}</div>}
    </div>
  );
}

interface TablePaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
  showPageSize?: boolean;
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
}

export function TablePagination({ 
  currentPage, 
  totalPages, 
  onPageChange, 
  className = "",
  showPageSize = false,
  pageSize = 20,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50, 100],
}: TablePaginationProps) {
  if (totalPages <= 1 && !showPageSize) return null;

  return (
    <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-4 pt-3 border-t border-[var(--color-border)] ${className}`}>
      {showPageSize && (
        <div className="flex items-center gap-2">
          <label htmlFor="page-size" className="text-sm text-[var(--color-ink)]/70">Rows per page</label>
          <select
            id="page-size"
            value={pageSize}
            onChange={(e) => onPageSizeChange?.(Number(e.target.value))}
            className="h-8 px-2 text-sm border-[var(--color-border)] bg-[var(--color-surface)] rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring-color)] focus-visible:ring-offset-2"
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
        </div>
      )}
      
      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <button
            onClick={() => onPageChange(1)}
            disabled={currentPage === 1}
            className="p-1.5 rounded-lg text-[var(--color-ink)]/50 hover:text-[var(--color-ink)] hover:bg-[var(--color-muted)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring-color)]"
            aria-label="First page"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
              <path d="M11 19l-7-7 7-7M18 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
            className="p-1.5 rounded-lg text-[var(--color-ink)]/50 hover:text-[var(--color-ink)] hover:bg-[var(--color-muted)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring-color)]"
            aria-label="Previous page"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
              <path d="M15 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          
          <span className="px-3 text-sm text-[var(--color-ink)]/70" aria-live="polite">
            Page {currentPage} of {totalPages}
          </span>
          
          <button
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="p-1.5 rounded-lg text-[var(--color-ink)]/50 hover:text-[var(--color-ink)] hover:bg-[var(--color-muted)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring-color)]"
            aria-label="Next page"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
              <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            onClick={() => onPageChange(totalPages)}
            disabled={currentPage === totalPages}
            className="p-1.5 rounded-lg text-[var(--color-ink)]/50 hover:text-[var(--color-ink)] hover:bg-[var(--color-muted)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring-color)]"
            aria-label="Last page"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4" stroke="currentColor" strokeWidth="2">
              <path d="M6 5l7 7-7 7M13 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

interface TableEmptyProps {
  message?: string;
  action?: ReactNode;
  colSpan?: number;
  className?: string;
}

export function TableEmpty({ message = "No data available", action, colSpan, className = "" }: TableEmptyProps) {
  return (
    <tr>
      <td colSpan={colSpan ?? 99} className={`py-12 text-center text-[var(--color-ink)]/70 ${className}`}>
        <div className="flex flex-col items-center gap-3">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-8 w-8 text-[var(--color-ink)]/30" stroke="currentColor" strokeWidth="1.5">
            <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p className="text-sm">{message}</p>
          {action && <div className="mt-2">{action}</div>}
        </div>
      </td>
    </tr>
  );
}

export type { TableProps, TheadProps, TbodyProps, TrProps, ThProps, TdProps, TableHeaderProps, TablePaginationProps, TableEmptyProps };