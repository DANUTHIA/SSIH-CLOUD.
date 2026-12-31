"use client";

import { useMemo, useState } from "react";
import { Select } from "@/components/ui";
import { datasetFormatGroups } from "./catalogue";

type DatasetFormatPickerProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  showExtensions?: boolean;
  className?: string;
};

export default function DatasetFormatPicker({
  id,
  label,
  value,
  onChange,
  placeholder,
  hint,
  required,
  disabled,
  showExtensions = false,
  className = "",
}: DatasetFormatPickerProps) {
  const [query, setQuery] = useState("");
  const optionGroups = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return datasetFormatGroups
      .map((group) => ({
        label: group.label,
        options: group.formats
          .filter((format) => (
            !normalizedQuery
            || format.value.toLowerCase() === normalizedQuery
            || format.value.toLowerCase().includes(normalizedQuery)
            || format.extensions.some((extension) => extension.slice(1).startsWith(normalizedQuery))
            || format.value === value
          ))
          .map((format) => ({
            value: format.value,
            label: showExtensions ? `${format.value} (${format.extensions.join(", ")})` : format.value,
          })),
      }))
      .filter((group) => group.options.length > 0);
  }, [query, showExtensions, value]);

  return (
    <div className={`space-y-1.5 ${className}`}>
      <Select
        id={id}
        label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        options={[]}
        optionGroups={optionGroups}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        className="w-full"
        aria-label={label}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      <input
        type="search"
        aria-label={`Search ${label.toLowerCase()}`}
        placeholder="Search formats or extensions"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        disabled={disabled}
        className="h-9 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-border-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--color-border-focus)]/20 disabled:cursor-not-allowed disabled:bg-[var(--color-muted)]"
      />
      {hint && <p id={`${id}-hint`} className="text-xs text-[var(--color-muted-foreground)]">{hint}</p>}
    </div>
  );
}
