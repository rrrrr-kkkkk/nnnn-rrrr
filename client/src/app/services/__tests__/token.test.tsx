import { afterEach, describe, expect, it } from '@jest/globals';
import { cleanup, render, screen } from '@testing-library/react';
import { Button } from '../../../components/atoms/Button';
import { Field } from '../../../components/atoms/Field';
import { Brand } from '../../../components/atoms/Brand';
import { clearToken, getToken, setToken } from '../token';

afterEach(() => {
  cleanup();
  clearToken();
});

describe('session token helper', () => {
  it('stores, reads and clears the session token through one helper', () => {
    expect(getToken()).toBeNull();
    setToken('signed-token');
    expect(getToken()).toBe('signed-token');
    clearToken();
    expect(getToken()).toBeNull();
  });
});

describe('atomic form controls', () => {
  it('renders a labelled field and exposes inline validation state', () => {
    render(<Field label="Email address" name="email" placeholder="alex@example.test" error="Enter a valid email address." />);
    const input = screen.getByLabelText(/Email address/);
    expect(input).toHaveAttribute('placeholder', 'alex@example.test');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email address.');
  });

  it('keeps button tone, disabled and submit props on the native button', () => {
    render(<Button tone="outline" type="submit" disabled>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' })).toHaveClass('button--outline');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('type', 'submit');
  });

  it('renders name and email icon variants and hint-only validation copy', () => {
    const { rerender } = render(<Field label="Full name" name="name" icon="person" hint="Use your full name." />);
    expect(screen.getByLabelText(/Full name/)).toHaveAttribute('aria-invalid', 'false');
    expect(screen.getByText('Use your full name.')).toBeInTheDocument();
    rerender(<Field label="Email address" id="email-address" name="email" icon="mail" />);
    expect(screen.getByLabelText(/Email address/)).toHaveAttribute('id', 'email-address');
    rerender(<Field label="Other" name="other" icon="custom" />);
    expect(screen.getByLabelText(/Other/)).toBeInTheDocument();
  });

  it('renders full and compact brand variants', () => {
    const { rerender } = render(<Brand />);
    expect(screen.getByRole('img', { name: 'ApproveIt' })).toBeInTheDocument();
    expect(screen.getByText('ApproveIt')).toBeInTheDocument();
    rerender(<Brand compact />);
    expect(screen.getByRole('img', { name: 'ApproveIt' })).toHaveClass('brand--compact');
    expect(screen.queryByText('ApproveIt')).not.toBeInTheDocument();
  });

  it('supports default button tone and caller class names', () => {
    render(<Button className="auth-submit">Continue</Button>);
    expect(screen.getByRole('button', { name: 'Continue' })).toHaveClass('button--primary', 'auth-submit');
  });
});
