import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../components/atoms/Button';
import { Field } from '../../components/atoms/Field';
import { useLoginMutation } from '../../app/services/api';
import { setToken } from '../../app/services/token';
import { setUser } from './sessionSlice';
import { useAppDispatch } from '../shared/hooks';
import { pushToast } from '../shared/toastSlice';
import { AuthLayout } from './AuthLayout';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false });
  const [login, { isLoading }] = useLoginMutation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const emailError = touched.email && !/^\S+@\S+\.\S+$/.test(email) ? (email ? 'Enter a valid email address.' : 'Enter your email address.') : '';
  const passwordError = touched.password && !password ? 'Enter your password.' : '';
  const valid = /^\S+@\S+\.\S+$/.test(email) && password.length > 0;

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setTouched({ email: true, password: true });
    if (!valid) return;
    try {
      const result = await login({ email, password }).unwrap();
      setToken(result.token); dispatch(setUser(result.user));
      dispatch(pushToast({ kind: 'success', message: `Welcome back, ${result.user.name.split(' ')[0]}.` }));
      const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
      navigate(from && from !== '/login' ? from : '/dashboard', { replace: true });
    } catch { /* The shared API layer displays the server error. */ }
  };

  return <AuthLayout mode="login">
    <div className="auth-heading"><span className="auth-icon">↗</span><h2>Welcome back</h2><p>Sign in to continue</p></div>
    <form className="auth-form" onSubmit={submit} noValidate>
      <Field label="Email address" type="email" autoComplete="email" name="email" icon="mail" placeholder="alex.smith@approveit.test" value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched((value) => ({ ...value, email: true }))} error={emailError || undefined} />
      <label className="field" htmlFor="password"><span className="field__label">Password<span aria-hidden="true"> *</span></span><span className="password-control"><PasswordGlyph /><input id="password" className={`field__input${passwordError ? ' field__input--error' : ''}`} type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} onBlur={() => setTouched((value) => ({ ...value, password: true }))} aria-describedby={passwordError ? 'password-error' : undefined} /><button className="password-toggle" type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((value) => !value)}><EyeGlyph hidden={!showPassword} /></button></span>{passwordError && <span className="field__error" id="password-error">{passwordError}</span>}</label>
      <Button type="submit" className="auth-submit" disabled={!valid || isLoading}>{isLoading ? <><span className="button-spinner" /> Signing in…</> : <>Sign in <span aria-hidden="true">→</span></>}</Button>
    </form>
    <p className="auth-switch">New here? <Link to="/register">Create an account</Link></p>
  </AuthLayout>;
}

function PasswordGlyph() { return <svg className="password-prefix" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10" width="15" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>; }
function EyeGlyph({ hidden }: { hidden: boolean }) { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.4-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.4 6.5-9.5 6.5S2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="2.7" />{hidden && <path d="m4 4 16 16" />}</svg>; }
