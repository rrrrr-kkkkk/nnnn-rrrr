import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, FilterBar, LoadingState, Pagination } from '../../components/molecules/FilterBar';
import { useApprovalInboxQuery } from '../../app/services/api';
import { useDebounce } from '../shared/hooks';
import './approvals.scss';

export function ApprovalInboxPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(''); const [type, setType] = useState(''); const debouncedSearch = useDebounce(search, 300);
  const inbox = useApprovalInboxQuery({ page, size: 10, search: debouncedSearch || undefined, type: type || undefined, sort: '-createdAt' });
  useEffect(() => { setPage(1); }, [debouncedSearch, type]);
  return <section className="approval-page">
    <header className="approval-heading"><h1>Approval inbox</h1><p>Requests currently waiting for your decision.</p></header>
    <section className="approval-panel"><div className="approval-panel__heading"><h2>Waiting for you</h2><span>{inbox.data?.total ?? 0} requests</span></div>
      <FilterBar search={search} onSearch={(value) => { setSearch(value); setPage(1); }} label="Search approvals"><label>Type<select value={type} onChange={(event) => { setType(event.target.value); setPage(1); }}><option value="">All types</option><option value="LEAVE">Leave</option><option value="WFH">Work from home</option><option value="EXPENSE">Expense</option></select></label></FilterBar>
      {inbox.isLoading ? <LoadingState label="Loading requests" /> : inbox.isError ? <ErrorState message="Approvals could not be loaded." onRetry={() => { void inbox.refetch(); }} /> : inbox.data?.items.length ? <div className="approval-list">{inbox.data.items.map((request) => {
        const step = request.workflowSnapshot[request.currentStep];
        return <article className="approval-card" key={request.id}>
          <div className="approval-card__main"><div><span className="approval-eyebrow">{request.type} · {request.ownerName ?? 'Employee'}</span><h3>{request.title}</h3><p>{request.reason}</p></div><span className="approval-status">Pending</span></div>
          <div className="approval-card__meta"><span>{request.days ? `${request.days} leave days` : request.amount ? `${request.currency ?? 'INR'} ${request.amount}` : 'Request'}</span><span>Due {step?.dueAt ? new Date(step.dueAt).toLocaleString() : '—'}</span></div>
          <Link className="approval-open" to={`/requests/${request.id}`}>Review request <span aria-hidden="true">→</span></Link>
        </article>;
      })}</div> : <EmptyState title="Inbox is clear" message="No requests are waiting for your decision." />}
      <Pagination page={page} pages={inbox.data?.pages ?? 1} onChange={setPage} />
    </section>
  </section>;
}
