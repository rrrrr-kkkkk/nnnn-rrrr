import type { ButtonHTMLAttributes, ReactNode } from 'react';
import './atoms.scss';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'primary' | 'quiet' | 'outline' | 'danger'; children: ReactNode };
export function Button({ tone = 'primary', className = '', ...props }: Props) {
  return <button className={`button button--${tone} ${className}`} {...props} />;
}
