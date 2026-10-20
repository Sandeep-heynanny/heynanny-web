import type { ReactNode } from "react";

export const inputClasses =
  "block w-full rounded-2xl border border-line bg-white px-4 h-12 text-base text-ink " +
  "placeholder:text-muted/60 transition " +
  "focus:border-rose focus:outline-none focus:ring-4 focus:ring-blush " +
  "aria-[invalid=true]:border-red-500 aria-[invalid=true]:focus:ring-red-100";

export const textareaClasses = inputClasses.replace("h-12", "min-h-24 py-3");

/** ARIA wiring for a control inside <FormField>. */
export function fieldA11y(id: string, error?: string, hasHint = false) {
  // The hint is hidden while an error is shown (see <FormField>).
  const describedBy = [error ? `${id}-error` : null, hasHint && !error ? `${id}-hint` : null]
    .filter(Boolean)
    .join(" ");
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy || undefined,
  } as const;
}

type FormFieldProps = {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  className?: string;
  /** Render the label as a <legend>-like span (for grouped controls). */
  as?: "label" | "span";
  children: ReactNode;
};

export function FormField({ id, label, error, hint, optional, className = "", as = "label", children }: FormFieldProps) {
  const labelClass = "mb-2 flex items-baseline justify-between text-sm font-semibold text-ink";
  const labelBody = (
    <>
      <span>{label}</span>
      {optional && <span className="text-xs font-normal text-muted">Optional</span>}
    </>
  );
  return (
    <div className={className}>
      {as === "label" ? (
        <label htmlFor={id} className={labelClass}>
          {labelBody}
        </label>
      ) : (
        <span id={`${id}-label`} className={labelClass}>
          {labelBody}
        </span>
      )}
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
