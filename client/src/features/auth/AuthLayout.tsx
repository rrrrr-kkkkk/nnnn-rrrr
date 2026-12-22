import type { ReactNode } from 'react';
import { Brand } from '../../components/atoms/Brand';
import authHero from '../../assets/illustrations/ill-auth-hero.svg';
import './auth.scss';

export function AuthLayout({ children, mode }: { children: ReactNode; mode: 'login' | 'register' }) {
  return <main className="auth-page">
    <section className="auth-browser" aria-label={`${mode === 'login' ? 'Login' : 'Registration'} form`}>
      <div className="auth-viewport">
        <section className="auth-story">
          <Brand />
          <img className="auth-hero-art" src={authHero} alt="" aria-hidden="true" />
          <div className="auth-story__content">
            <h1>Approvals that<br />never get lost</h1>
            <p className="auth-story__copy">Leave, work from home and expense requests,<br className="wide-break" /> routed to the right people with clear deadlines.</p>
            <ul className="auth-points"><li><span aria-hidden="true">➤</span> Raise a request in a minute</li><li><span aria-hidden="true">⇄</span> See exactly who approves next</li><li><span aria-hidden="true">◷</span> Every action stays on the record</li></ul>
          </div>
        </section>
        <section className="auth-form-side"><div className={`auth-card${mode === 'register' ? ' auth-card--register' : ''}`}>{children}</div></section>
      </div>
    </section>
  </main>;
}
