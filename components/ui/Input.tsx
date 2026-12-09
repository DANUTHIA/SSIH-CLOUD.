"use client";

import { forwardRef, useId, type InputHTMLAttributes, type TextareaHTMLAttributes, type SelectHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

function InputComponent(props: InputProps, ref: React.Ref<HTMLInputElement>) {
  const label = props.label;
  const hint = props.hint;
  const error = props.error;
  const id = props.id;
  const className = props.className ?? "";
  const ariaDescribedBy = props["aria-describedby"];
  const { label: _label, hint: _hint, error: _error, id: _id, className: _className, "aria-describedby": _ariaDescribedBy, ...rest } = props;
  const generatedId = useId();
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : generatedId);
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, errorId, ariaDescribedBy].filter(Boolean).join(" ") || undefined;

  return (
    <label htmlFor={inputId} className="block text-xs font-semibold text-[#0D3C25]/70">
      {label}
      <input
        ref={ref}
        id={inputId}
        className={`mt-1.5 h-10 w-full rounded-lg border px-3 text-sm text-[#0D3C25] placeholder:text-[#0D3C25]/40 focus:border-[#62F8B3] focus:outline-none focus:ring-2 focus:ring-[#62F8B3]/20 transition-colors duration-200 ${
          error
            ? "border-[#FCA5A5]/60 bg-[#FEF2F2] focus:border-[#EF4444] focus:ring-[#EF4444]/20"
            : "border-[#1E7A55]/30 bg-[#F7F4EC]"
        } ${className}`}
        aria-invalid={!!error}
        aria-describedby={describedBy}
        {...rest}
      />
      {hint && <span id={hintId} className="sr-only">{hint}</span>}
      {error && <p id={errorId} role="alert" className="mt-1.5 text-xs text-[#EF4444]">{error}</p>}
    </label>
  );
}

export const Input = forwardRef<HTMLInputElement, InputProps>(InputComponent);
Input.displayName = "Input";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string;
}

function TextareaComponent(props: TextareaProps, ref: React.Ref<HTMLTextAreaElement>) {
  const label = props.label;
  const hint = props.hint;
  const error = props.error;
  const id = props.id;
  const className = props.className ?? "";
  const ariaDescribedBy = props["aria-describedby"];
  const { label: _label, hint: _hint, error: _error, id: _id, className: _className, "aria-describedby": _ariaDescribedBy, ...rest } = props;
  const generatedId = useId();
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : generatedId);
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [hintId, errorId, ariaDescribedBy].filter(Boolean).join(" ") || undefined;

  return (
    <label htmlFor={inputId} className="block text-xs font-semibold text-[#0D3C25]/70">
      {label}
      <textarea
        ref={ref}
        id={inputId}
        className={`mt-1.5 min-h-20 w-full rounded-lg border px-3 py-3 text-sm text-[#0D3C25] placeholder:text-[#0D3C25]/40 focus:border-[#62F8B3] focus:outline-none focus:ring-2 focus:ring-[#62F8B3]/20 transition-colors duration-200 ${
          error
            ? "border-[#FCA5A5]/60 bg-[#FEF2F2] focus:border-[#EF4444] focus:ring-[#EF4444]/20"
            : "border-[#1E7A55]/30 bg-[#F7F4EC]"
        } ${className}`}
        aria-invalid={!!error}
        aria-describedby={describedBy}
        {...rest}
      />
      {hint && <span id={hintId} className="sr-only">{hint}</span>}
      {error && <p id={errorId} role="alert" className="mt-1.5 text-xs text-[#EF4444]">{error}</p>}
    </label>
  );
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(TextareaComponent);
Textarea.displayName = "Textarea";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hint?: string;
  error?: string;
  options: Array<{ value: string; label: string }>;
}

function SelectComponent(props: SelectProps, ref: React.Ref<HTMLSelectElement>) {
  const label = props.label;
  const hint = props.hint;
  const error = props.error;
  const options = props.options;
  const id = props.id;
  const className = props.className ?? "";
  const ariaDescribedBy = props["aria-describedby"];
  const { label: _label, hint: _hint, error: _error, options: _options, id: _id, className: _className, "aria-describedby": _ariaDescribedBy, ...rest } = props;
  const generatedId = useId();
  const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : generatedId);
  const hintId = hint ? `${selectId}-hint` : undefined;
  const errorId = error ? `${selectId}-error` : undefined;
  const describedBy = [hintId, errorId, ariaDescribedBy].filter(Boolean).join(" ") || undefined;

  return (
    <label htmlFor={selectId} className="block text-xs font-semibold text-[#0D3C25]/70">
      {label}
      <select
        ref={ref}
        id={selectId}
        className={`mt-1.5 h-10 w-full rounded-lg border px-3 text-sm text-[#0D3C25] focus:border-[#62F8B3] focus:outline-none focus:ring-2 focus:ring-[#62F8B3]/20 transition-colors duration-200 ${
          error
            ? "border-[#FCA5A5]/60 bg-[#FEF2F2] focus:border-[#EF4444] focus:ring-[#EF4444]/20"
            : "border-[#1E7A55]/30 bg-[#F7F4EC]"
        } ${className}`}
        aria-invalid={!!error}
        aria-describedby={describedBy}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {hint && <span id={hintId} className="sr-only">{hint}</span>}
      {error && <p id={errorId} role="alert" className="mt-1.5 text-xs text-[#EF4444]">{error}</p>}
    </label>
  );
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(SelectComponent);
Select.displayName = "Select";

interface CheckboxProps {
  label: string;
  hint?: string;
  error?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  id?: string;
  required?: boolean;
  disabled?: boolean;
}

function CheckboxComponent(props: CheckboxProps, ref: React.Ref<HTMLInputElement>) {
  const label = props.label;
  const hint = props.hint;
  const error = props.error;
  const checked = props.checked;
  const onChange = props.onChange;
  const id = props.id;
  const required = props.required;
  const disabled = props.disabled;
  const { label: _label, hint: _hint, error: _error, checked: _checked, onChange: _onChange, id: _id, required: _required, disabled: _disabled, ...rest } = props;
  const generatedId = useId();
  const checkboxId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : generatedId);
  const hintId = hint ? `${checkboxId}-hint` : undefined;
  const errorId = error ? `${checkboxId}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <fieldset className="border border-[#1E7A55]/20 bg-[#F7F4EC] rounded-lg p-4" aria-describedby={describedBy}>
      <legend className="sr-only">{label}</legend>
      <label htmlFor={checkboxId} className="flex items-start gap-2 text-xs text-[#0D3C25]/70 cursor-pointer">
        <input
          ref={ref}
          id={checkboxId}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          required={required}
          disabled={disabled}
          className="mt-1 h-4 w-4 rounded border-[#1E7A55]/30 text-[#0D3C25] focus:ring-2 focus:ring-[#62F8B3]/20 transition-colors duration-200"
          {...rest}
        />
        <span>{label}</span>
      </label>
      {hint && <p id={hintId} className="mt-1.5 text-xs text-[#0D3C25]/50">{hint}</p>}
      {error && <p id={errorId} role="alert" className="mt-1.5 text-xs text-[#EF4444]">{error}</p>}
    </fieldset>
  );
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(CheckboxComponent);
Checkbox.displayName = "Checkbox";

export type { InputProps, TextareaProps, SelectProps, CheckboxProps };