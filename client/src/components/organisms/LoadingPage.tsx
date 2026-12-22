import './organisms.scss';
export function LoadingPage({ label = 'Loading ApproveIt' }: { label?: string }) {
  return <main className="loading-page"><span className="spinner" aria-hidden="true" /><span>{label}</span></main>;
}
