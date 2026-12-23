import { useEffect } from 'react';
import type { ReactNode } from 'react';
import './molecules.scss';

export function FilterBar({ search, onSearch, children, label = 'Search', placeholder = 'Search…' }: { search?: string; onSearch?: (value: string) => void; children?: ReactNode; label?: string; placeholder?: string }) {
  return <div className="filter-bar" role="search" aria-label="List filters">
    {onSearch && <label className="filter-bar__search">{label}<input type="search" value={search ?? ''} onChange={(event) => onSearch(event.target.value)} placeholder={placeholder} /></label>}
    {children}
  </div>;
}

export function LoadingState({ label = 'Loading', rows = 3 }: { label?: string; rows?: number }) {
  return <div className="ui-skeleton" role="status" aria-label={label}><span className="ui-skeleton__label">{label}…</span>{Array.from({ length: rows }, (_, index) => <span key={index} />)}</div>;
}

export function EmptyState({ title, message, action }: { title: string; message: string; action?: ReactNode }) {
  return <div className="ui-empty"><span aria-hidden="true">○</span><h3>{title}</h3><p>{message}</p>{action}</div>;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="ui-error" role="alert"><b>Something went wrong</b><p>{message}</p><button type="button" onClick={onRetry}>Try again</button></div>;
}

export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (value: number) => void }) {
  const safePages = Math.max(pages, 1);
  useEffect(() => { if (pages > 0 && page > pages) onChange(pages); }, [page, pages, onChange]);
  return <nav className="shared-pagination" aria-label="Pagination"><button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button><span>Page {Math.min(page, safePages)} of {safePages}</span><button type="button" disabled={page >= safePages} onClick={() => onChange(page + 1)}>Next</button></nav>;
}
