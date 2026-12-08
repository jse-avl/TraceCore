import { useId } from 'react';

export function Input({ label, hint, error, id, className = '', ...props }) {
  const autoId = useId();
  const fieldId = id || autoId;

  return (
    <div className="tc-field">
      {label && (
        <label className="tc-field__label" htmlFor={fieldId}>
          {label}
        </label>
      )}
      <input id={fieldId} className={`tc-input ${className}`.trim()} {...props} />
      {hint && !error && <span className="tc-field__hint">{hint}</span>}
      {error && (
        <span className="tc-field__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export function Select({ label, hint, error, id, className = '', children, ...props }) {
  const autoId = useId();
  const fieldId = id || autoId;

  return (
    <div className="tc-field">
      {label && (
        <label className="tc-field__label" htmlFor={fieldId}>
          {label}
        </label>
      )}
      <select id={fieldId} className={`tc-select ${className}`.trim()} {...props}>
        {children}
      </select>
      {hint && !error && <span className="tc-field__hint">{hint}</span>}
      {error && (
        <span className="tc-field__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export function Textarea({ label, hint, error, id, className = '', ...props }) {
  const autoId = useId();
  const fieldId = id || autoId;

  return (
    <div className="tc-field">
      {label && (
        <label className="tc-field__label" htmlFor={fieldId}>
          {label}
        </label>
      )}
      <textarea id={fieldId} className={`tc-textarea ${className}`.trim()} {...props} />
      {hint && !error && <span className="tc-field__hint">{hint}</span>}
      {error && (
        <span className="tc-field__error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
