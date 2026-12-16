import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import styles from './Field.module.scss';

interface FieldShellProps {
  label: string;
  error?: string;
  hint?: string;
  adornment?: ReactNode;
  className?: string;
  children: (ids: { inputId: string; describedBy?: string }) => ReactNode;
}

function FieldShell({ label, error, hint, adornment, className, children }: FieldShellProps) {
  const inputId = useId();
  const messageId = `${inputId}-message`;
  const message = error ?? hint;
  return (
    <div className={[styles.field, error && styles.invalid, className].filter(Boolean).join(' ')}>
      <label htmlFor={inputId} className={styles.label}>
        {label}
      </label>
      <div className={styles.control}>
        {children({ inputId, describedBy: message ? messageId : undefined })}
        {adornment && <span className={styles.adornment}>{adornment}</span>}
      </div>
      {message && (
        <p id={messageId} className={error ? styles.error : styles.hint} role={error ? 'alert' : undefined}>
          {message}
        </p>
      )}
    </div>
  );
}

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  label: string;
  error?: string;
  hint?: string;
  adornment?: ReactNode;
  className?: string;
}

export function TextField({ label, error, hint, adornment, className, ...input }: TextFieldProps) {
  return (
    <FieldShell label={label} error={error} hint={hint} adornment={adornment} className={className}>
      {({ inputId, describedBy }) => (
        <input
          id={inputId}
          className={styles.input}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...input}
        />
      )}
    </FieldShell>
  );
}

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className'> {
  label: string;
  error?: string;
  options: readonly string[] | readonly { value: string; label: string }[];
  placeholder?: string;
  className?: string;
}

export function SelectField({ label, error, options, placeholder, className, ...select }: SelectFieldProps) {
  return (
    <FieldShell label={label} error={error} className={className}>
      {({ inputId, describedBy }) => (
        <select
          id={inputId}
          className={styles.input}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...select}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => {
            const { value, label: text } =
              typeof option === 'string' ? { value: option, label: option } : option;
            return (
              <option key={value} value={value}>
                {text}
              </option>
            );
          })}
        </select>
      )}
    </FieldShell>
  );
}
