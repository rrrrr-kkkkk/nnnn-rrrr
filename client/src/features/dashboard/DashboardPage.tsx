import { Link } from 'react-router-dom';
import { useAppSelector } from '../shared/hooks';
import '../shell/pages.scss';
import './dashboard.scss';

const dashboardCards = [
  { label: 'Open requests', value: '—', note: 'Request tracking starts in Milestone 2', tone: 'indigo', icon: 'file' },
  { label: 'Leave available', value: null, note: 'Current available balance', tone: 'amber', icon: 'palm' },
  { label: 'Approved this year', value: '—', note: 'Request history starts in Milestone 2', tone: 'green', icon: 'check' },
  { label: 'Next leave', value: '—', note: 'No leave dates recorded', tone: 'violet', icon: 'plane' },
] as const;

export default function DashboardPage() {
  const user = useAppSelector((state) => state.session.user);
  const now = new Date();
  const firstName = user?.name.trim().split(/\s+/)[0] ?? 'there';
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const date = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now);
  const leaveBalance = user?.leaveBalance ?? 0;

  return <section className="dashboard-page">
    <div className="dashboard-heading">
      <div><h1>{greeting}, {firstName}</h1><p>{date}<span aria-hidden="true"> · </span>Your manager is <strong>{user?.managerName ?? 'not assigned yet'}</strong></p></div>
      <Link className="dashboard-new-request" to="/requests/new"><span aria-hidden="true">+</span> New request</Link>
    </div>

    <section className="dashboard-stats" aria-label="Request and leave overview">
      {dashboardCards.map((card) => <article className={`dashboard-stat dashboard-stat--${card.tone}`} key={card.label}>
        <div className="dashboard-stat__top"><span>{card.label}</span><span className="dashboard-stat__icon" aria-hidden="true"><StatIcon name={card.icon} /></span></div>
        <strong className="dashboard-stat__value">{card.value ?? `${leaveBalance} days`}</strong>
        <span className="dashboard-stat__note">{card.note}</span>
      </article>)}
    </section>

    <div className="dashboard-lower">
      <section className="dashboard-panel dashboard-recent">
        <div className="dashboard-panel__heading"><h2>My recent requests</h2><Link to="/requests">View all</Link></div>
        <div className="dashboard-request-table" role="table" aria-label="My recent requests">
          <div className="dashboard-request-table__head" role="row"><span role="columnheader">Type</span><span role="columnheader">Dates</span><span role="columnheader">Current step</span><span role="columnheader">Status</span></div>
          <div className="dashboard-empty-row" role="row"><span role="cell" aria-colspan={4}>Your request history will appear here.</span></div>
        </div>
      </section>

      <aside className="dashboard-side-panels">
        <section className="dashboard-panel dashboard-balance">
          <div className="dashboard-panel__heading"><h2>Leave balance</h2><strong>{leaveBalance} days available</strong></div>
          <div className="dashboard-balance__track" role="meter" aria-label="Available leave balance" aria-valuemin={0} aria-valuemax={Math.max(leaveBalance, 1)} aria-valuenow={leaveBalance}><span style={{ width: leaveBalance > 0 ? '100%' : '0%' }} /></div>
          <p><span className="dashboard-balance__legend" /> Available balance from your account</p>
        </section>
        <section className="dashboard-panel dashboard-latest">
          <div className="dashboard-panel__heading"><h2>Latest request</h2></div>
          <p className="dashboard-empty-message">You haven’t submitted a request yet.</p>
        </section>
      </aside>
    </div>
  </section>;
}

function StatIcon({ name }: { name: string }) {
  if (name === 'file') return <svg viewBox="0 0 24 24"><path d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20V5a1.5 1.5 0 0 1 1-1.5Z" /><path d="M14 4v4h4M9 13h6M9 16h6" /></svg>;
  if (name === 'palm') return <svg viewBox="0 0 24 24"><path d="M12 21v-9m0 0C8 12 6 9 6 6c3 0 5 2 6 5 0-4 2-7 5-8 1 4 0 7-3 9 3-1 5 0 7 2-2 2-5 2-9-2Zm0 5c-2 0-4 1-5 2h10c-1-1-3-2-5-2Z" /></svg>;
  if (name === 'check') return <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16.5 9" /></svg>;
  return <svg viewBox="0 0 24 24"><path d="M21 3 3 11l7 3 3 7 8-18Z" /><path d="m10 14 5-5" /></svg>;
}
