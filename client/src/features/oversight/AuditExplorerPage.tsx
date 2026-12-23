import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/atoms/Button';
import { useAuditEventsQuery, useUsersQuery } from '../../app/services/api';
import { useDebounce } from '../shared/hooks';
import './oversight.scss';

export function AuditExplorerPage() {
  const [page, setPage] = useState(1); const [employeeId, setEmployeeId] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [entityType, setEntityType] = useState(''); const [event, setEvent] = useState('');
  const eventFilter = useDebounce(event, 300);
  const result = useAuditEventsQuery({ page, size: 15, employeeId: employeeId || undefined, from: from || undefined, to: to || undefined, entityType: entityType || undefined, event: eventFilter || undefined });
  const people = useUsersQuery({ page: 1, size: 100, sort: 'name' });
  const filterKey = `${employeeId}|${from}|${to}|${entityType}|${eventFilter}`;
  useEffect(() => setPage(1), [filterKey]);
  return <section className="oversight-page">
    <header className="oversight-heading"><div><h1>Audit explorer</h1><p>Search recorded decisions, delegations and reporting manager changes.</p></div><Link className="oversight-link" to="/all-requests">Open all requests →</Link></header>
    <section className="oversight-panel"><div className="oversight-panel__title"><h2>Activity history</h2><span>{result.data?.total ?? 0} events</span></div>
      <div className="oversight-filters oversight-filters--audit" aria-label="Audit filters">
        <label>Employee<select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}><option value="">All employees</option>{(people.data?.items ?? []).map((person) => <option key={person.id} value={person.id}>{person.name} · {person.email}</option>)}</select></label>
        <label>Category<select value={entityType} onChange={(e) => setEntityType(e.target.value)}><option value="">All categories</option><option value="REQUEST">Requests</option><option value="DELEGATION">Delegations</option><option value="MANAGER_CHANGE">Manager changes</option></select></label>
        <label>Event<input value={event} maxLength={80} onChange={(e) => setEvent(e.target.value)} placeholder="For example: REQUEST_STEP_APPROVED" /></label>
        <label>From<input type="date" max={to || undefined} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>To<input type="date" min={from || undefined} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <Button tone="quiet" onClick={() => { setEmployeeId(''); setEntityType(''); setEvent(''); setFrom(''); setTo(''); }}>Clear filters</Button>
      </div>
      {result.isLoading ? <div className="oversight-state">Loading audit events…</div> : result.isError ? <div className="oversight-state oversight-state--error" role="alert">Audit events could not be loaded. Retry after checking the error notification.</div> : result.data?.items.length ? <div className="oversight-table-wrap"><table className="oversight-table oversight-audit-table"><thead><tr><th>When</th><th>Event</th><th>Employee / record</th><th>Actor</th><th>Comment</th><th>Record</th></tr></thead><tbody>{result.data.items.map((item) => <tr key={item.id}><td>{new Date(item.createdAt).toLocaleString()}</td><td><b>{item.event.replaceAll('_', ' ')}</b><small>{item.entityType.replace('_', ' ')}</small></td><td>{item.entity.ownerName ?? 'Unknown'}<small>{item.entity.label} · {item.entity.ownerEmail ?? ''}</small></td><td>{item.actorName}{item.actorType === 'SYSTEM' && <small>System action</small>}</td><td>{item.comment || '—'}</td><td>{item.entityType === 'REQUEST' ? <Link to={`/requests/${item.entityId}`}>View history</Link> : <span>{item.entity.label}</span>}</td></tr>)}</tbody></table></div> : <div className="oversight-state">No audit events match these filters.</div>}
      <div className="oversight-pager"><Button tone="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span>Page {page} of {Math.max(result.data?.pages ?? 1, 1)}</span><Button tone="outline" disabled={page >= (result.data?.pages ?? 0)} onClick={() => setPage(page + 1)}>Next</Button></div>
    </section>
  </section>;
}
