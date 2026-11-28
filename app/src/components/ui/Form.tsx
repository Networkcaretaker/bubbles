import { useId } from 'react';
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { Button } from './Button';

// Props shared by the small one-section forms on record pages (Details, Contact, Notes…)
export interface SectionFormProps<Values> {
  initial: Values;
  onSubmit: (values: Values) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
  submitting?: boolean;
}

const controlBase =
  'w-full rounded border border-accent-500 bg-brand-800/70 text-accent-50 placeholder:text-muted-400 focus:outline-none focus:ring-2 focus:ring-brand-500 aria-[invalid=true]:border-danger-500 disabled:opacity-50';
const controlClass = `${controlBase} px-3 py-2`;
// Smaller text and padding, e.g. for filter panels (pass compact to Input or Select)
const compactControlClass = `${controlBase} px-2 py-1 text-sm`;

interface FieldProps {
  label: string;
  required?: boolean;
  error?: string; // Shown in red under the control
  hint?: string; // Shown under the control when there's no error
  className?: string;
  children: ReactNode; // The Input, Select or Textarea
}

// Label + control + error/hint. Wrapping in <label> links them without needing ids.
export function Field({ label, required, error, hint, className = '', children }: FieldProps) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-medium text-accent-400">
        {label}
        {required && <span className="text-danger-400"> *</span>}
      </span>
      {children}
      {error ? (
        <span className="mt-1 block text-xs text-danger-300">{error}</span>
      ) : (
        hint && <span className="mt-1 block text-xs text-muted-400">{hint}</span>
      )}
    </label>
  );
}

export function Input({ compact = false, className = '', ...props }: InputHTMLAttributes<HTMLInputElement> & { compact?: boolean }) {
  return <input className={`${compact ? compactControlClass : controlClass} ${className}`} {...props} />;
}

export function Textarea({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${controlClass} ${className}`} rows={3} {...props} />;
}

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  options: SelectOption[];
  placeholder?: string; // First, empty option, e.g. "All" or "Choose…"
  compact?: boolean; // Smaller text and padding, e.g. for filter panels
}

export function Select({ options, placeholder, compact = false, className = '', ...props }: SelectProps) {
  return (
    <select className={`${compact ? compactControlClass : controlClass} ${className}`} {...props}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

interface ChoiceProps<T extends string> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  hint?: string;
}

// A few big side-by-side buttons where exactly one is chosen (radio buttons underneath, so keyboards work)
export function Choice<T extends string>({ label, options, value, onChange, hint }: ChoiceProps<T>) {
  const name = useId(); // One group, so arrow keys move between the options
  return (
    <fieldset>
      <legend className="mb-1 block text-xs font-medium text-accent-400">{label}</legend>
      <div className="flex gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={`flex flex-1 cursor-pointer items-center justify-center rounded border px-3 py-2 text-center text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 ${
              option.value === value
                ? 'border-accent-300 bg-gradient-to-t from-accent-700 to-accent-500 text-white'
                : 'border-accent-500 bg-brand-800/70 text-accent-200 hover:text-white'
            }`}
          >
            <input type="radio" name={name} className="sr-only" checked={option.value === value} onChange={() => onChange(option.value)} />
            {option.label}
          </label>
        ))}
      </div>
      {hint && <span className="mt-1 block text-xs text-muted-400">{hint}</span>}
    </fieldset>
  );
}

// A checkbox shown as a tappable chip, for picking several from a short list
export function CheckChip({ checked, onChange, children }: { checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm ${
        checked ? 'border-accent-300 bg-accent-700/60 text-white' : 'border-accent-500/50 bg-brand-800/50 text-accent-100'
      }`}
    >
      <input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 accent-accent-500" />
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </label>
  );
}

// Side-by-side fields on wider screens, stacked on phones
export function FieldRow({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2">{children}</div>;
}

interface FormActionsProps {
  onCancel: () => void;
  submitLabel?: string;
  submitting?: boolean;
}

// Cancel + Save buttons at the bottom of a form. The form's onSubmit handles saving.
export function FormActions({ onCancel, submitLabel = 'Save', submitting = false }: FormActionsProps) {
  return (
    <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
      <Button variant="secondary" onClick={onCancel} disabled={submitting}>
        Cancel
      </Button>
      <Button type="submit" loading={submitting}>
        {submitLabel}
      </Button>
    </div>
  );
}
