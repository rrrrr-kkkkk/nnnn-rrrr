import { Link } from 'react-router-dom';
import { useDashboardQuery, type ApprovalRequest } from '../../app/services/api';
import { useAppSelector } from '../shared/hooks';
import '../shell/pages.scss';
import './dashboard.scss';

export default function DashboardPage() {
  const user = useAppSelector((state) => state.session.user);
  const dashboard = useDashboardQuery();
  const now = new Date();
  const firstName = user?.name.trim().split(/\s+/)[0] ?? 'there';
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const date = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now);
  const data = dashboard.data;
  const totals = data?.totals;
  const recent = data?.recentRequests ?? [];
  const pending = totals?.byStatus.PENDING ?? 0;
  const approved = totals?.byStatus.APPROVED ?? 0;
  const leaveBalance = totals?.leaveBalance ?? user?.leaveBalance ?? 0;
  const cards = user?.role === 'EMPLOYEE'
    ? [{ label: 'Pending requests', value: String(pending), note: 'Waiting for an approval', tone: 'indigo', icon: 'file' }, { label: 'Leave available', value: `${leaveBalance} days`, note: 'Current available balance', tone: 'amber', icon: 'palm' }, { label: 'Approved requests', value: String(approved), note: 'Requests approved so far', tone: 'green', icon: 'check' }, { label: 'Total requests', value: String(totals?.total ?? 0), note: 'All statuses', tone: 'violet', icon: 'plane' }]
    : user?.role === 'MANAGER'
      ? [{ label: 'Pending approvals', value: String(totals?.pendingApprovals ?? 0), note: 'Assigned to you or your delegate', tone: 'indigo', icon: 'file' }, { label: 'Team members', value: String(totals?.teamMembers ?? 0), note: 'Direct reports', tone: 'amber', icon: 'palm' }, { label: 'Team pending', value: String(pending), note: 'Team requests awaiting action', tone: 'green', icon: 'check' }, { label: 'Team requests', value: String(totals?.total ?? 0), note: 'Your team and your requests', tone: 'violet', icon: 'plane' }]
      : [{ label: 'All requests', value: String(totals?.total ?? 0), note: 'Organisation-wide', tone: 'indigo', icon: 'file' }, { label: 'Pending', value: String(pending), note: 'Awaiting approval', tone: 'amber', icon: 'palm' }, { label: 'Approved', value: String(approved), note: 'Completed successfully', tone: 'green', icon: 'check' }, { label: user?.role === 'ADMIN' ? 'Assigned to you' : 'Needs attention', value: String(user?.role === 'ADMIN' ? totals?.pendingApprovals ?? 0 : pending), note: user?.role === 'ADMIN' ? 'Admin approval inbox' : 'Org requests awaiting approval', tone: 'violet', icon: 'plane' }];
  const latest = recent[0];

  return <section className="dashboard-page">
    <div className="dashboard-heading"><div><h1>{greeting}, {firstName}</h1><p>{date}<span aria-hidden="true"> · </span>Your manager is <strong>{user?.managerName ?? 'not assigned yet'}</strong></p></div>{user?.role !== 'ADMIN' && <Link className="dashboard-new-request" to="/requests/new"><span aria-hidden="true">+</span> New request</Link>}</div>
    <section className="dashboard-stats" aria-label="Request and leave overview">{cards.map((card) => <article className={`dashboard-stat dashboard-stat--${card.tone}`} key={card.label}><div className="dashboard-stat__top"><span>{card.label}</span><span className="dashboard-stat__icon" aria-hidden="true"><StatIcon name={card.icon} /></span></div><strong className="dashboard-stat__value">{dashboard.isLoading ? '…' : card.value}</strong><span className="dashboard-stat__note">{card.note}</span></article>)}</section>
    <section className="dashboard-status-counts" aria-label="Request counts by status"><h2>Requests by status</h2>{['PENDING', 'APPROVED', 'REJECTED', 'SENT_BACK', 'WITHDRAWN'].map((status) => <div key={status}><span>{status.replace('_', ' ')}</span><b>{dashboard.isLoading ? '—' : totals?.byStatus[status] ?? 0}</b></div>)}</section>
    <div className="dashboard-lower"><section className="dashboard-panel dashboard-recent"><div className="dashboard-panel__heading"><h2>{user?.role === 'MANAGER' ? 'Recent team requests' : user?.role === 'HR' || user?.role === 'ADMIN' ? 'Recent organisation requests' : 'My recent requests'}</h2><Link to={user?.role === 'HR' || user?.role === 'ADMIN' ? '/all-requests' : '/requests'}>View all</Link></div><div className="dashboard-request-table" role="table" aria-label="Recent requests"><div className="dashboard-request-table__head" role="row"><span role="columnheader">Type</span><span role="columnheader">Employee</span><span role="columnheader">Current step</span><span role="columnheader">Status</span></div>{dashboard.isLoading ? <div className="dashboard-empty-row" role="row"><span role="cell">Loading requests…</span></div> : recent.length ? recent.map((item) => <RequestRow key={item.id} item={item} />) : <div className="dashboard-empty-row" role="row"><span role="cell">No requests to show yet.</span></div>}</div></section>
      <aside className="dashboard-side-panels">
        {user?.role === 'EMPLOYEE' && <section className="dashboard-panel dashboard-balance"><div className="dashboard-panel__heading"><h2>Leave balance</h2><strong>{leaveBalance} days available</strong></div><div className="dashboard-balance__track" role="meter" aria-label="Available leave balance" aria-valuemin={0} aria-valuemax={Math.max(leaveBalance, 1)} aria-valuenow={leaveBalance}><span style={{ width: leaveBalance > 0 ? '100%' : '0%' }} /></div><p><span className="dashboard-balance__legend" /> Available balance from your account</p></section>}
        <section className="dashboard-panel dashboard-latest"><div className="dashboard-panel__heading"><h2>Latest request</h2></div>{latest ? <><p className="dashboard-latest__title"><Link to={`/requests/${latest.id}`}>{latest.title}</Link></p><ApprovalSteps item={latest} /></> : <p className="dashboard-empty-message">No requests to show yet.</p>}</section>
        {(user?.role === 'MANAGER' || user?.role === 'ADMIN') && <section className="dashboard-panel"><div className="dashboard-panel__heading"><h2>Pending approvals</h2><Link to="/inbox">View inbox</Link></div>{data?.pendingApprovals.length ? <ul className="dashboard-quick-approvals">{data.pendingApprovals.map((item) => <li key={item.id}><Link to={`/requests/${item.id}`}>{item.title}</Link><span>{item.ownerName ?? 'Employee'}</span></li>)}</ul> : <p className="dashboard-empty-message">No requests are waiting for your decision.</p>}</section>}
        {(user?.role === 'HR' || user?.role === 'ADMIN') && <section className="dashboard-panel"><div className="dashboard-panel__heading"><h2>Audit activity</h2><Link to="/audit">Open audit explorer</Link></div><p>Review approval decisions, Manager delegations and reporting Manager changes.</p></section>}
      </aside></div>
  </section>;
}

function RequestRow({ item }: { item: ApprovalRequest }) {
  const step = item.workflowSnapshot?.[item.currentStep];
  return <Link className="dashboard-request-row" role="row" to={`/requests/${item.id}`}><span role="cell">{item.type}</span><span role="cell">{item.ownerName ?? 'You'}</span><span role="cell">{item.status === 'PENDING' ? step?.approver ?? 'Pending' : '—'}</span><span role="cell"><i className={`dashboard-request-status dashboard-request-status--${item.status.toLowerCase()}`}>{item.status.replace('_', ' ')}</i></span></Link>;
}
function ApprovalSteps({ item }: { item: ApprovalRequest }) { return <ol className="dashboard-approval-steps">{item.workflowSnapshot.slice(0, 4).map((step, index) => <li key={`${item.id}-${index}`} className={`dashboard-approval-step dashboard-approval-step--${step.status.toLowerCase()}`}><span aria-hidden="true">{step.status === 'APPROVED' ? '✓' : index + 1}</span><div><b>{step.approver === 'MANAGER' ? 'Manager' : step.approver}</b><small>{step.status === 'PENDING' && step.dueAt ? `Due ${new Date(step.dueAt).toLocaleDateString()}` : step.status.toLowerCase()}</small></div></li>)}</ol>; }
function StatIcon({ name }: { name: string }) {
  if (name === 'file') return <svg viewBox="0 0 24 24"><path d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20V5a1.5 1.5 0 0 1 1-1.5Z" /><path d="M14 4v4h4M9 13h6M9 16h6" /></svg>;
  if (name === 'palm') return <svg viewBox="0 0 24 24"><path d="M12 21v-9m0 0C8 12 6 9 6 6c3 0 5 2 6 5 0-4 2-7 5-8 1 4 0 7-3 9 3-1 5 0 7 2-2 2-5 2-9-2Zm0 5c-2 0-4 1-5 2h10c-1-1-3-2-5-2Z" /></svg>;
  if (name === 'check') return <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16.5 9" /></svg>;
  return <svg viewBox="0 0 24 24"><path d="M21 3 3 11l7 3 3 7 8-18Z" /><path d="m10 14 5-5" /></svg>;
}
