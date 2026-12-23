import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/atoms/Button';
import { useAllRequestsQuery, useUsersQuery } from '../../app/services/api';
import './oversight.scss';

export function AllRequestsPage() {
  const [page, setPage] = useState(1); const [type, setType] = useState(''); const [status, setStatus] = useState(''); const [employeeId, setEmployeeId] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  const result = useAllRequestsQuery({ page, size: 12, type: type || undefined, status: status || undefined, employeeId: employeeId || undefined, from: from || undefined, to: to || undefined, sort: '-createdAt' });
  const people = useUsersQuery({ page: 1, size: 100, sort: 'name' });
  const filterKey = `${type}|${status}|${employeeId}|${from}|${to}`;
  useEffect(() => setPage(1), [filterKey]);
  return <section className="oversight-page">
    <header className="oversight-heading"><div><h1>All requests</h1><p>Review and filter requests across the organisation.</p></div><Link className="oversight-link" to="/audit">Open audit explorer →</Link></header>
    <section className="oversight-panel"><div className="oversight-panel__title"><h2>Request records</h2><span>{result.data?.total ?? 0} results</span></div>
      <div className="oversight-filters" aria-label="Request filters">
        <label>Type<select value={type} onChange={(event) => setType(event.target.value)}><option value="">All types</option><option value="LEAVE">Leave</option><option value="WFH">Work from home</option><option value="EXPENSE">Expense</option></select></label>
        <label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{['PENDING', 'APPROVED', 'REJECTED', 'SENT_BACK', 'WITHDRAWN'].map((value) => <option value={value} key={value}>{value.replace('_', ' ')}</option>)}</select></label>
        <label>Employee<select value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}><option value="">All employees</option>{(people.data?.items ?? []).map((person) => <option key={person.id} value={person.id}>{person.name} · {person.email}</option>)}</select></label>
        <label>Submitted from<input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} /></label>
        <label>Submitted to<input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} /></label>
        <Button tone="quiet" onClick={() => { setType(''); setStatus(''); setEmployeeId(''); setFrom(''); setTo(''); }}>Clear filters</Button>
      </div>
      {result.isLoading ? <div className="oversight-state">Loading requests…</div> : result.isError ? <div className="oversight-state oversight-state--error" role="alert">Requests could not be loaded. Use the notification message and retry.</div> : result.data?.items.length ? <div className="oversight-table-wrap"><table className="oversight-table"><thead><tr><th>Request</th><th>Employee</th><th>Type</th><th>Submitted</th><th>Current step</th><th>Status</th><th>Open</th></tr></thead><tbody>{result.data.items.map((item) => <tr key={item.id}><td><b>{item.title}</b><small>{item.reason}</small></td><td>{item.ownerName ?? 'Unknown'}<small>{item.ownerEmail ?? ''}</small></td><td>{item.type}</td><td>{new Date(item.createdAt).toLocaleString()}</td><td>{item.status === 'PENDING' ? item.workflowSnapshot?.[item.currentStep]?.approver ?? 'Pending' : '—'}</td><td><span className={`oversight-status oversight-status--${item.status.toLowerCase()}`}>{item.status.replace('_', ' ')}</span></td><td><Link to={`/requests/${item.id}`}>History</Link></td></tr>)}</tbody></table></div> : <div className="oversight-state">No requests match these filters.</div>}
      <Pager page={page} pages={result.data?.pages ?? 1} onChange={setPage} />
    </section>
  </section>;
}
function Pager({ page, pages, onChange }: { page: number; pages: number; onChange: (value: number) => void }) { return <div className="oversight-pager"><Button tone="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</Button><span>Page {page} of {Math.max(1, pages)}</span><Button tone="outline" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</Button></div>; }
