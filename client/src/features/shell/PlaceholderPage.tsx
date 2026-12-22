import { Link } from 'react-router-dom';
import '../shell/pages.scss';

export default function PlaceholderPage({ page, milestone }: { page: string; milestone: string }) {
  const unauthorized = page === 'Access restricted';
  return <section className="placeholder-page">
    <span className="placeholder-page__symbol" aria-hidden="true">{unauthorized ? '⊘' : '✦'}</span>
    <span className="breadcrumb">{unauthorized ? 'Access / Restricted' : `ApproveIt / ${page}`}</span>
    <h1>{page}</h1>
    <p>{unauthorized ? 'Your account role does not have access to this area.' : `This screen is planned for ${milestone}.`}</p>
    {!unauthorized && <div className="milestone-label"><span /> {milestone} scope</div>}
    <Link className="text-link" to="/dashboard">← Back to dashboard</Link>
  </section>;
}
