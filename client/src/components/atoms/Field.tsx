import type { InputHTMLAttributes } from 'react';
import './atoms.scss';

interface Props extends InputHTMLAttributes<HTMLInputElement> { label: string; error?: string; hint?: string; icon?: string; }
export function Field({ label, error, hint, icon, id, ...props }: Props) {
  const fieldId = id ?? props.name;
  const errorId = `${fieldId}-error`;
  return <label className="field" htmlFor={fieldId}>
    <span className="field__label">{label}<span aria-hidden="true"> *</span></span>
    <span className={`field__control${icon ? ' field__control--icon' : ''}`}>
      {icon && <span className="field__prefix" aria-hidden="true">{icon === 'person' ? <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.3" /><path d="M5.5 20c.5-3.5 2.7-5.3 6.5-5.3s6 1.8 6.5 5.3" /></svg> : icon === 'mail' ? <svg viewBox="0 0 24 24"><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="m4.5 7 7.5 6 7.5-6" /></svg> : icon}</span>}
      <input id={fieldId} className={`field__input${error ? ' field__input--error' : ''}`} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} {...props} />
    </span>
    {error ? <span className="field__error" id={errorId} role="alert">{error}</span> : hint ? <span className="field__hint">{hint}</span> : null}
  </label>;
}
