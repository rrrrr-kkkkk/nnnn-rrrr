import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/atoms/Button';
import { EmptyState, ErrorState, FilterBar, LoadingState, Pagination } from '../../components/molecules/FilterBar';
import { useAllRequestsQuery, useUsersQuery } from '../../app/services/api';
import { useDebounce } from '../shared/hooks';
import './oversight.scss';

export function AllRequestsPage() {
  const [page, setPage] = useState(1); const [type, setType] = useState(''); const [status, setStatus] = useState(''); const [employeeId, setEmployeeId] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [search, setSearch] = useState(''); const debouncedSearch = useDebounce(search, 300);
  const result = useAllRequestsQuery({ page, size: 12, search: debouncedSearch || undefined, type: type || undefined, status: status || undefined, employeeId: employeeId || undefined, from: from || undefined, to: to || undefined, sort: '-createdAt' });
  const people = useUsersQuery({ page: 1, size: 100, sort: 'name' });
  const filterKey = `${type}|${status}|${employeeId}|${from}|${to}|${debouncedSearch}`;
  useEffect(() => setPage(1), [filterKey]);
  return <section className="oversight-page">
    <header className="oversight-heading"><div><h1>All requests</h1><p>Review and filter requests across the organisation.</p></div><Link className="oversight-link" to="/audit">Open audit explorer →</Link></header>
    <section className="oversight-panel"><div className="oversight-panel__title"><h2>Request records</h2><span>{result.data?.total ?? 0} results</span></div>
      <FilterBar search={search} onSearch={(value) => { setSearch(value); setPage(1); }} label="Search requests">
        <label>Type<select value={type} onChange={(event) => setType(event.target.value)}><option value="">All types</option><option value="LEAVE">Leave</option><option value="WFH">Work from home</option><option value="EXPENSE">Expense</option></select></label>
        <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{['PENDING', 'APPROVED', 'REJECTED', 'SENT_BACK', 'WITHDRAWN'].map((value) => <option value={value} key={value}>{value.replace('_', ' ')}</option>)}</select></label>
        <label>Employee<select value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}><option value="">All employees</option>{(people.data?.items ?? []).map((person) => <option key={person.id} value={person.id}>{person.name} · {person.email}</option>)}</select></label>
        <label>Submitted from<input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} /></label>
        <label>Submitted to<input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} /></label>
        <Button tone="quiet" onClick={() => { setType(''); setStatus(''); setEmployeeId(''); setFrom(''); setTo(''); }}>Clear filters</Button>
      </FilterBar>
      {result.isLoading ? <LoadingState label="Loading requests" /> : result.isError ? <ErrorState message="Requests could not be loaded. Check your connection and try again." onRetry={() => { void result.refetch(); }} /> : result.data?.items.length ? <div className="oversight-table-wrap"><table className="oversight-table"><thead><tr><th>Request</th><th>Employee</th><th>Type</th><th>Submitted</th><th>Current step</th><th>Status</th><th>Open</th></tr></thead><tbody>{result.data.items.map((item) => <tr key={item.id}><td data-label="Request"><b>{item.title}</b><small>{item.reason}</small></td><td data-label="Employee">{item.ownerName ?? 'Unknown'}<small>{item.ownerEmail ?? ''}</small></td><td data-label="Type">{item.type}</td><td data-label="Submitted">{new Date(item.createdAt).toLocaleString()}</td><td data-label="Current step">{item.status === 'PENDING' ? item.workflowSnapshot?.[item.currentStep]?.approver ?? 'Pending' : '—'}</td><td data-label="Status"><span className={`oversight-status oversight-status--${item.status.toLowerCase()}`}>{item.status.replace('_', ' ')}</span></td><td data-label="Open"><Link to={`/requests/${item.id}`}>History</Link></td></tr>)}</tbody></table></div> : <EmptyState title="No requests found" message="No requests match these filters." />}
      <Pagination page={page} pages={result.data?.pages ?? 1} onChange={setPage} />
    </section>
  </section>;
}
