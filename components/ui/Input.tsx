"use client";

import { forwardRef, useId, type InputHTMLAttributes, type TextareaHTMLAttributes, type SelectHTMLAttributes } from "react";

interface BaseFieldProps {
  label: string;
  hint?: string;
  error?: string;
  id?: string;
  className?: string;
  required?: boolean;
  disabled?: boolean;
}

interface InputProps extends BaseFieldProps, Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "disabled" | "required"> {}
interface TextareaProps extends BaseFieldProps, Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id" | "disabled" | "required"> {}
interface SelectProps extends BaseFieldProps, Omit<SelectHTMLAttributes<HTMLSelectElement>, "id" | "disabled" | "required"> {
  options?: Array<{ value: string; label: string }>;
  optionGroups?: Array<{ label: string; options: Array<{ value: string; label: string }> }>;
  placeholder?: string;
}
interface CheckboxProps extends BaseFieldProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const labelStyles = "block text-xs font-semibold text-[var(--color-ink)]/70 mb-1.5";
const inputBaseStyles = "w-full rounded-lg border px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring-color)] focus:ring-offset-0";
const inputDefaultStyles = "border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-border-strong)] focus:border-[var(--color-border-focus)] focus:ring-[var(--color-border-focus)]/20";
const inputErrorStyles = "border-[var(--color-danger)] bg-[var(--color-danger-bg)] focus:border-[var(--color-danger)] focus:ring-[var(--color-danger)]/20";
const inputDisabledStyles = "bg-[var(--color-muted)] cursor-not-allowed";
const hintStyles = "mt-1.5 text-xs text-[var(--color-muted-foreground)]";
const errorStyles = "mt-1.5 text-xs text-[var(--color-danger)]";

function getDescribedBy(hintId: string | undefined, errorId: string | undefined, ariaDescribedBy: string | undefined) {
  return [hintId, errorId, ariaDescribedBy].filter(Boolean).join(" ") || undefined;
}

function InputComponent(props: InputProps, ref: React.Ref<HTMLInputElement>) {
  const { label, hint, error, id, className = "", required, disabled, "aria-describedby": ariaDescribedBy, ...rest } = props;
  const generatedId = useId();
  const inputId = id || generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = getDescribedBy(hintId, errorId, ariaDescribedBy);
  const hasError = !!error;
  const isDisabled = !!disabled;

  return (
    <label htmlFor={inputId} className="block">
      <span className={labelStyles}>
        {label}
        {required && <span className="text-[var(--color-danger)] ml-0.5" aria-hidden="true">*</span>}
      </span>
      <input
        ref={ref}
        id={inputId}
        className={`${inputBaseStyles} ${isDisabled ? inputDisabledStyles : hasError ? inputErrorStyles : inputDefaultStyles} ${isDisabled ? "" : "h-10"} ${className}`}
        aria-invalid={hasError}
        aria-describedby={describedBy}
        aria-required={required}
        disabled={isDisabled}
        required={required}
        {...rest}
      />
      {hint && <span id={hintId} className={hintStyles}>{hint}</span>}
      {error && <p id={errorId} role="alert" className={errorStyles}>{error}</p>}
    </label>
  );
}

export const Input = forwardRef<HTMLInputElement, InputProps>(InputComponent);
Input.displayName = "Input";

function TextareaComponent(props: TextareaProps, ref: React.Ref<HTMLTextAreaElement>) {
  const { label, hint, error, id, className = "", required, disabled, "aria-describedby": ariaDescribedBy, ...rest } = props;
  const generatedId = useId();
  const textareaId = id || generatedId;
  const hintId = hint ? `${textareaId}-hint` : undefined;
  const errorId = error ? `${textareaId}-error` : undefined;
  const describedBy = getDescribedBy(hintId, errorId, ariaDescribedBy);
  const hasError = !!error;
  const isDisabled = !!disabled;

  return (
    <label htmlFor={textareaId} className="block">
      <span className={labelStyles}>
        {label}
        {required && <span className="text-[var(--color-danger)] ml-0.5" aria-hidden="true">*</span>}
      </span>
      <textarea
        ref={ref}
        id={textareaId}
        className={`${inputBaseStyles} ${isDisabled ? inputDisabledStyles : hasError ? inputErrorStyles : inputDefaultStyles} min-h-24 py-3 resize-y ${className}`}
        aria-invalid={hasError}
        aria-describedby={describedBy}
        aria-required={required}
        disabled={isDisabled}
        required={required}
        {...rest}
      />
      {hint && <span id={hintId} className={hintStyles}>{hint}</span>}
      {error && <p id={errorId} role="alert" className={errorStyles}>{error}</p>}
    </label>
  );
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(TextareaComponent);
Textarea.displayName = "Textarea";

function SelectComponent(props: SelectProps, ref: React.Ref<HTMLSelectElement>) {
  const { label, hint, error, options = [], optionGroups = [], placeholder, id, className = "", required, disabled, "aria-describedby": ariaDescribedBy, ...rest } = props;
  const generatedId = useId();
  const selectId = id || generatedId;
  const hintId = hint ? `${selectId}-hint` : undefined;
  const errorId = error ? `${selectId}-error` : undefined;
  const describedBy = getDescribedBy(hintId, errorId, ariaDescribedBy);
  const hasError = !!error;
  const isDisabled = !!disabled;

  return (
    <label htmlFor={selectId} className="block">
      <span className={labelStyles}>
        {label}
        {required && <span className="text-[var(--color-danger)] ml-0.5" aria-hidden="true">*</span>}
      </span>
      <select
        ref={ref}
        id={selectId}
        className={`${inputBaseStyles} ${isDisabled ? inputDisabledStyles : hasError ? inputErrorStyles : inputDefaultStyles} h-10 appearance-none bg-[var(--color-surface)] ${className}`}
        aria-invalid={hasError}
        aria-describedby={describedBy}
        aria-required={required}
        disabled={isDisabled}
        required={required}
        {...rest}
      >
        {placeholder && <option value="" disabled>{placeholder}</option>}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
        {optionGroups.map((group) => (
          <optgroup key={group.label} label={group.label}>
            {group.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {hint && <span id={hintId} className={hintStyles}>{hint}</span>}
      {error && <p id={errorId} role="alert" className={errorStyles}>{error}</p>}
    </label>
  );
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(SelectComponent);
Select.displayName = "Select";

function CheckboxComponent(props: CheckboxProps, ref: React.Ref<HTMLInputElement>) {
  const { label, hint, error, checked, onChange, id, required, disabled, className = "", ...rest } = props;
  const generatedId = useId();
  const checkboxId = id || generatedId;
  const hintId = hint ? `${checkboxId}-hint` : undefined;
  const errorId = error ? `${checkboxId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  const hasError = !!error;
  const isDisabled = !!disabled;

  return (
    <fieldset className={`rounded-lg p-4 border ${isDisabled ? "border-[var(--color-border)] bg-[var(--color-muted)]" : "border-[var(--color-border)] bg-[var(--color-surface)]"} ${className}`} aria-describedby={describedBy}>
      <legend className="sr-only">{label}</legend>
      <label htmlFor={checkboxId} className="flex items-start gap-3 text-sm text-[var(--color-ink)]/70 cursor-pointer">
        <input
          ref={ref}
          id={checkboxId}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          required={required}
          disabled={isDisabled}
          className="mt-1 h-4 w-4 rounded border-[var(--color-border)] text-[var(--color-ink)] focus:ring-2 focus:ring-[var(--focus-ring-color)] focus:ring-offset-2 focus:ring-offset-[var(--color-surface)] transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50"
          {...rest}
        />
        <span className="flex-1">{label}</span>
      </label>
      {hint && <p id={hintId} className="mt-2 ml-7 text-xs text-[var(--color-muted-foreground)]">{hint}</p>}
      {error && <p id={errorId} role="alert" className="mt-2 ml-7 text-xs text-[var(--color-danger)]">{error}</p>}
    </fieldset>
  );
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(CheckboxComponent);
Checkbox.displayName = "Checkbox";

export type { InputProps, TextareaProps, SelectProps, CheckboxProps };