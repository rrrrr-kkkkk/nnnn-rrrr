import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/atoms/Button';
import { useApprovalInboxQuery } from '../../app/services/api';
import './approvals.scss';

export function ApprovalInboxPage() {
  const [page, setPage] = useState(1);
  const inbox = useApprovalInboxQuery({ page, size: 10, sort: '-createdAt' });
  return <section className="approval-page">
    <header className="approval-heading"><h1>Approval inbox</h1><p>Requests currently waiting for your decision.</p></header>
    <section className="approval-panel"><div className="approval-panel__heading"><h2>Waiting for you</h2><span>{inbox.data?.total ?? 0} requests</span></div>
      {inbox.isLoading ? <p className="approval-empty">Loading requests…</p> : inbox.data?.items.length ? <div className="approval-list">{inbox.data.items.map((request) => {
        const step = request.workflowSnapshot[request.currentStep];
        return <article className="approval-card" key={request.id}>
          <div className="approval-card__main"><div><span className="approval-eyebrow">{request.type} · {request.ownerName ?? 'Employee'}</span><h3>{request.title}</h3><p>{request.reason}</p></div><span className="approval-status">Pending</span></div>
          <div className="approval-card__meta"><span>{request.days ? `${request.days} leave days` : request.amount ? `${request.currency ?? 'INR'} ${request.amount}` : 'Request'}</span><span>Due {step?.dueAt ? new Date(step.dueAt).toLocaleString() : '—'}</span></div>
          <Link className="approval-open" to={`/requests/${request.id}`}>Review request <span aria-hidden="true">→</span></Link>
        </article>;
      })}</div> : <p className="approval-empty">No requests are waiting for your decision.</p>}
      <div className="approval-pager"><Button tone="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span>Page {page} of {Math.max(inbox.data?.pages ?? 1, 1)}</span><Button tone="outline" disabled={page >= (inbox.data?.pages ?? 0)} onClick={() => setPage(page + 1)}>Next</Button></div>
    </section>
  </section>;
}
