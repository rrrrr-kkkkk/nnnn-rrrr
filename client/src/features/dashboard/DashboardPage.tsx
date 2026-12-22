import { Link } from 'react-router-dom';
import { useApprovalInboxQuery, useLeaveBalanceQuery, useRequestsQuery, type ApprovalRequest } from '../../app/services/api';
import { useAppSelector } from '../shared/hooks';
import '../shell/pages.scss';
import './dashboard.scss';

export default function DashboardPage() {
  const user = useAppSelector((state) => state.session.user);
  const requests = useRequestsQuery({ page: 1, size: 100, sort: '-createdAt' });
  const balance = useLeaveBalanceQuery(undefined, { skip: user?.role === 'ADMIN' });
  const inbox = useApprovalInboxQuery({ page: 1, size: 100, sort: '-createdAt' }, { skip: !['MANAGER', 'HR', 'ADMIN'].includes(user?.role ?? '') });
  const now = new Date();
  const firstName = user?.name.trim().split(/\s+/)[0] ?? 'there';
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const date = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now);
  const owned = requests.data?.items ?? [];
  const pending = owned.filter((item) => item.status === 'PENDING').length;
  const approved = owned.filter((item) => item.status === 'APPROVED' && new Date(item.createdAt).getFullYear() === now.getFullYear()).length;
  const nextLeave = owned.filter((item) => item.type === 'LEAVE' && item.status === 'APPROVED' && item.startDate && new Date(item.startDate) >= new Date(now.toDateString())).sort((a, b) => new Date(a.startDate!).getTime() - new Date(b.startDate!).getTime())[0];
  const leaveBalance = balance.data?.balance ?? user?.leaveBalance ?? 0;
  const cards = user?.role === 'ADMIN'
    ? [{ label: 'Waiting for approval', value: String(inbox.data?.total ?? 0), note: 'Requests in your approval inbox', tone: 'indigo', icon: 'file' }, { label: 'Workflow types', value: '3', note: 'Leave · Work from home · Expense', tone: 'amber', icon: 'palm' }, { label: 'Approved this year', value: String(approved), note: 'Your request history', tone: 'green', icon: 'check' }, { label: 'Request records', value: String(requests.data?.total ?? 0), note: 'Requests you have submitted', tone: 'violet', icon: 'plane' }]
    : [{ label: user?.role === 'EMPLOYEE' ? 'Open requests' : 'Waiting for approval', value: user?.role === 'EMPLOYEE' ? String(pending) : String(inbox.data?.total ?? 0), note: user?.role === 'EMPLOYEE' ? 'Requests awaiting a decision' : 'In your approval inbox', tone: 'indigo', icon: 'file' }, { label: 'Leave available', value: `${leaveBalance} days`, note: 'Current available balance', tone: 'amber', icon: 'palm' }, { label: 'Approved this year', value: String(approved), note: 'Your approved requests', tone: 'green', icon: 'check' }, { label: 'Next leave', value: nextLeave?.startDate ? new Intl.DateTimeFormat('en-IN', { month: 'short', day: 'numeric' }).format(new Date(nextLeave.startDate)) : '—', note: nextLeave?.days ? `${nextLeave.days} days approved` : 'No upcoming leave', tone: 'violet', icon: 'plane' }];
  const recent = owned.slice(0, 4);
  const latest = recent[0];

  return <section className="dashboard-page">
    <div className="dashboard-heading">
      <div><h1>{greeting}, {firstName}</h1><p>{date}<span aria-hidden="true"> · </span>Your manager is <strong>{user?.managerName ?? 'not assigned yet'}</strong></p></div>
      {user?.role !== 'ADMIN' && <Link className="dashboard-new-request" to="/requests/new"><span aria-hidden="true">+</span> New request</Link>}
    </div>
    <section className="dashboard-stats" aria-label="Request and leave overview">
      {cards.map((card) => <article className={`dashboard-stat dashboard-stat--${card.tone}`} key={card.label}>
        <div className="dashboard-stat__top"><span>{card.label}</span><span className="dashboard-stat__icon" aria-hidden="true"><StatIcon name={card.icon} /></span></div>
        <strong className="dashboard-stat__value">{card.value}</strong><span className="dashboard-stat__note">{card.note}</span>
      </article>)}
    </section>
    <div className="dashboard-lower">
      <section className="dashboard-panel dashboard-recent">
        <div className="dashboard-panel__heading"><h2>{user?.role === 'ADMIN' ? 'Your recent requests' : 'My recent requests'} </h2><Link to="/requests">View all</Link></div>
        <div className="dashboard-request-table" role="table" aria-label="My recent requests">
          <div className="dashboard-request-table__head" role="row"><span role="columnheader">Type</span><span role="columnheader">Dates</span><span role="columnheader">Current step</span><span role="columnheader">Status</span></div>
          {requests.isLoading ? <div className="dashboard-empty-row" role="row"><span role="cell">Loading requests…</span></div> : recent.length ? recent.map((item) => <RequestRow key={item.id} item={item} />) : <div className="dashboard-empty-row" role="row"><span role="cell">Your request history will appear here.</span></div>}
        </div>
      </section>
      <aside className="dashboard-side-panels">
        <section className="dashboard-panel dashboard-balance">
          <div className="dashboard-panel__heading"><h2>Leave balance</h2><strong>{leaveBalance} days available</strong></div>
          <div className="dashboard-balance__track" role="meter" aria-label="Available leave balance" aria-valuemin={0} aria-valuemax={Math.max(leaveBalance, 1)} aria-valuenow={leaveBalance}><span style={{ width: leaveBalance > 0 ? '100%' : '0%' }} /></div><p><span className="dashboard-balance__legend" /> Available balance from your account</p>
        </section>
        <section className="dashboard-panel dashboard-latest"><div className="dashboard-panel__heading"><h2>Latest request</h2></div>{latest ? <><p className="dashboard-latest__title"><Link to={`/requests/${latest.id}`}>{latest.title}</Link></p><ApprovalSteps item={latest} /></> : <p className="dashboard-empty-message">You haven’t submitted a request yet.</p>}</section>
        {user?.role !== 'EMPLOYEE' && <section className="dashboard-panel"><div className="dashboard-panel__heading"><h2>Approval inbox</h2><Link to="/approvals">View inbox</Link></div><p>{inbox.data?.total ?? 0} requests waiting for your decision.</p></section>}
      </aside>
    </div>
  </section>;
}

function RequestRow({ item }: { item: ApprovalRequest }) {
  const step = item.workflowSnapshot?.[item.currentStep];
  const dates = item.startDate ? `${new Date(item.startDate).toLocaleDateString()}${item.endDate && item.endDate !== item.startDate ? ` – ${new Date(item.endDate).toLocaleDateString()}` : ''}` : item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—';
  return <Link className="dashboard-request-row" role="row" to={`/requests/${item.id}`}><span role="cell">{item.type}</span><span role="cell">{dates}</span><span role="cell">{item.status === 'PENDING' ? step?.approver ?? 'Pending' : item.status === 'APPROVED' ? 'Approved' : '—'}</span><span role="cell"><i className={`dashboard-request-status dashboard-request-status--${item.status.toLowerCase()}`}>{item.status.replace('_', ' ')}</i></span></Link>;
}

function ApprovalSteps({ item }: { item: ApprovalRequest }) {
  return <ol className="dashboard-approval-steps">{item.workflowSnapshot.slice(0, 4).map((step, index) => <li key={`${item.id}-${index}`} className={`dashboard-approval-step dashboard-approval-step--${step.status.toLowerCase()}`}><span aria-hidden="true">{step.status === 'APPROVED' ? '✓' : index + 1}</span><div><b>{step.approver === 'MANAGER' ? 'Manager' : step.approver}</b><small>{step.status === 'PENDING' && step.dueAt ? `Due ${new Date(step.dueAt).toLocaleDateString()}` : step.status.toLowerCase()}</small></div></li>)}</ol>;
}

function StatIcon({ name }: { name: string }) {
  if (name === 'file') return <svg viewBox="0 0 24 24"><path d="M7 3.5h7l4 4V20a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20V5a1.5 1.5 0 0 1 1-1.5Z" /><path d="M14 4v4h4M9 13h6M9 16h6" /></svg>;
  if (name === 'palm') return <svg viewBox="0 0 24 24"><path d="M12 21v-9m0 0C8 12 6 9 6 6c3 0 5 2 6 5 0-4 2-7 5-8 1 4 0 7-3 9 3-1 5 0 7 2-2 2-5 2-9-2Zm0 5c-2 0-4 1-5 2h10c-1-1-3-2-5-2Z" /></svg>;
  if (name === 'check') return <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16.5 9" /></svg>;
  return <svg viewBox="0 0 24 24"><path d="M21 3 3 11l7 3 3 7 8-18Z" /><path d="m10 14 5-5" /></svg>;
}
