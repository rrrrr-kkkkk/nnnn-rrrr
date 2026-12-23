import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/atoms/Button';
import { Field } from '../../components/atoms/Field';
import { useEmailAvailabilityQuery, useRegisterMutation } from '../../app/services/api';
import { setToken } from '../../app/services/token';
import { setUser } from './sessionSlice';
import { useAppDispatch } from '../shared/hooks';
import { pushToast } from '../shared/toastSlice';
import { AuthLayout } from './AuthLayout';
import { useDebounce } from '../shared/hooks';

export function RegisterPage() {
  const [name, setName] = useState(''); const [email, setEmail] = useState('');
  const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false); const [touched, setTouched] = useState({ name: false, email: false, password: false, confirm: false }); const [serverEmailError, setServerEmailError] = useState('');
  const [register, { isLoading }] = useRegisterMutation(); const dispatch = useAppDispatch(); const navigate = useNavigate();
  const debouncedEmail = useDebounce(email.trim().toLowerCase(), 350);
  const emailValid = /^\S+@\S+\.\S+$/.test(email);
  const availability = useEmailAvailabilityQuery(debouncedEmail, { skip: !/^\S+@\S+\.\S+$/.test(debouncedEmail) });
  const passwordValid = password.length >= 8 && /\d/.test(password) && /[^A-Za-z0-9]/.test(password);
  const strengthScore = password.length === 0 ? 0 : 1 + Number(password.length >= 8) + Number(/\d/.test(password)) + Number(/[^A-Za-z0-9]/.test(password));
  const strengthLabel = passwordValid ? 'Strong password' : strengthScore >= 3 ? 'Almost there' : 'Weak password';
  const nameValid = name.trim().length >= 2; const confirmationValid = confirm === password && confirm.length > 0;
  const valid = nameValid && emailValid && passwordValid && confirmationValid;
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setTouched({ name: true, email: true, password: true, confirm: true }); if (!valid) return;
    try {
      // API intentionally sends no role, manager or balance fields. The server enforces Employee defaults too.
      const result = await register({ name: name.trim(), email: email.trim(), password }).unwrap();
      setToken(result.token); dispatch(setUser(result.user)); dispatch(pushToast({ kind: 'success', message: 'Your Employee account is ready.' })); navigate('/dashboard', { replace: true });
    } catch (error) { const fields = (error as { data?: { fields?: Record<string, string> } })?.data?.fields; if (fields?.email) setServerEmailError(fields.email); }
  };
  return <AuthLayout mode="register">
    <div className="auth-heading"><span className="auth-icon">✦</span><h2>Create your account</h2><p>New accounts start as Employee. An Admin assigns your manager and role.</p></div>
    <form className="auth-form" onSubmit={submit} noValidate>
      <Field label="Full name" name="name" autoComplete="name" icon="person" placeholder="Alex Smith" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => setTouched((value) => ({ ...value, name: true }))} error={touched.name && !nameValid ? 'Enter at least 2 characters.' : undefined} />
      <Field label="Email address" name="email" type="email" autoComplete="email" icon="mail" placeholder="alex.smith@approveit.test" value={email} onChange={(e) => { setEmail(e.target.value); setServerEmailError(''); }} onBlur={() => setTouched((value) => ({ ...value, email: true }))} error={serverEmailError || (touched.email && !emailValid ? 'Enter a valid email address.' : availability.currentData?.available === false ? 'This email is already registered.' : undefined)} />
      {emailValid && availability.isFetching && <span className="field__hint" role="status">Checking email…</span>}
      <label className="field" htmlFor="register-password">
        <span className="field__label">Password<span aria-hidden="true"> *</span></span>
        <span className="password-control"><PasswordGlyph /><input id="register-password" className="field__input" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Create a password" value={password} onChange={(e) => setPassword(e.target.value)} onBlur={() => setTouched((value) => ({ ...value, password: true }))} /><button className="password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((value) => !value)}><EyeGlyph hidden={!showPassword} /></button></span>
        {password.length > 0 && <span className="strength-status"><span className={`strength-status__label${passwordValid ? ' strength-status__label--strong' : ''}`}>{strengthLabel}</span><span className="strength-meter" role="meter" aria-label={`Password strength: ${strengthLabel}`} aria-valuemin={0} aria-valuemax={4} aria-valuenow={strengthScore}>{[1, 2, 3, 4].map((level) => <span key={level} className={`strength-meter__segment${strengthScore >= level ? ' strength-meter__segment--active' : ''}${passwordValid ? ' strength-meter__segment--strong' : ''}`} />)}</span></span>}
        <span className="field__hint">Use at least 8 characters, one number and one symbol.</span>
        {touched.password && !passwordValid && <span className="field__error">Use 8+ characters with a number and a symbol.</span>}
      </label>
      <label className="field" htmlFor="confirm-password"><span className="field__label">Confirm password<span aria-hidden="true"> *</span></span><span className="password-control"><PasswordGlyph /><input id="confirm-password" className="field__input" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Re-enter your password" value={confirm} onChange={(e) => setConfirm(e.target.value)} onBlur={() => setTouched((value) => ({ ...value, confirm: true }))} /><span className={`confirm-mark${confirmationValid ? ' confirm-mark--valid' : ''}`} aria-hidden="true">{confirmationValid ? '✓' : ''}</span></span>{touched.confirm && !confirmationValid && <span className="field__error">{confirm ? 'Passwords do not match.' : 'Confirm your password.'}</span>}</label>
      <Button type="submit" className="auth-submit" disabled={!valid || isLoading || availability.isFetching || availability.currentData?.available === false}>{isLoading ? <><span className="button-spinner" /> Creating account…</> : availability.isFetching ? <>Checking email…</> : <>Create account <span aria-hidden="true">→</span></>}</Button>
    </form>
    <p className="auth-switch">Already registered? <Link to="/login">Sign in</Link></p>
  </AuthLayout>;
}

function PasswordGlyph() { return <svg className="password-prefix" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10" width="15" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>; }
function EyeGlyph({ hidden }: { hidden: boolean }) { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.4 6.5-9.5 6.5S2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.7" />{hidden && <path d="m4 4 16 16" />}</svg>; }
