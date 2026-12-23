import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/atoms/Button';
import { EmptyState, ErrorState, FilterBar, LoadingState, Pagination } from '../../components/molecules/FilterBar';
import { useCreateDelegationMutation, useDelegationsQuery, useRevokeDelegationMutation, useUsersQuery } from '../../app/services/api';
import { useAppSelector } from '../shared/hooks';
import { useDebounce } from '../shared/hooks';
import './approvals.scss';

const localDateTime = (value: Date) => { const shifted = new Date(value.getTime() - value.getTimezoneOffset() * 60_000); return shifted.toISOString().slice(0, 16); };

export function DelegationsPage() {
  const user = useAppSelector((state) => state.session.user);
  const [delegateId, setDelegateId] = useState('');
  const [page, setPage] = useState(1); const [status, setStatus] = useState(''); const [search, setSearch] = useState(''); const debouncedSearch = useDebounce(search, 300);
  const [startAt, setStartAt] = useState(() => localDateTime(new Date(Date.now() + 60_000)));
  const [endAt, setEndAt] = useState(() => localDateTime(new Date(Date.now() + 86_400_000)));
  const [createDelegation, creation] = useCreateDelegationMutation();
  const [revokeDelegation] = useRevokeDelegationMutation();
  const managers = useUsersQuery({ page: 1, size: 100, role: 'MANAGER', sort: 'name' });
  const delegations = useDelegationsQuery({ page, size: 10, status: status || undefined, search: debouncedSearch || undefined, sort: '-createdAt' });
  useEffect(() => { setPage(1); }, [status, debouncedSearch]);
  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try { await createDelegation({ delegateId, startAt: new Date(startAt).toISOString(), endAt: new Date(endAt).toISOString() }).unwrap(); } catch { /* shared API error toast */ }
  };
  return <section className="approval-page">
    <header className="approval-heading"><h1>Delegations</h1><p>Arrange approval coverage while you are away.</p></header>
    <section className="approval-panel"><div className="approval-panel__heading"><h2>Delegate approval coverage</h2></div><form className="delegation-form" onSubmit={onSubmit}>
      <label>Manager<select required value={delegateId} onChange={(event) => setDelegateId(event.target.value)}><option value="" disabled>Select a Manager</option>{(managers.data?.items ?? []).filter((person) => person.id !== user?.id).map((person) => <option value={person.id} key={person.id}>{person.name}</option>)}</select></label>
      <label>Starts<input required type="datetime-local" value={startAt} onChange={(event) => setStartAt(event.target.value)} /></label>
      <label>Ends<input required type="datetime-local" min={startAt} value={endAt} onChange={(event) => setEndAt(event.target.value)} /></label>
      <Button disabled={creation.isLoading || !delegateId}>Create delegation</Button>
    </form></section>
    <section className="approval-panel"><div className="approval-panel__heading"><h2>Your delegations</h2><span>{delegations.data?.total ?? 0} records</span></div>
      <FilterBar search={search} onSearch={(value) => { setSearch(value); setPage(1); }} label="Search people"><label>Status<select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All delegations</option><option value="ACTIVE">Active</option><option value="ENDED">Ended</option><option value="REVOKED">Revoked</option></select></label></FilterBar>
      {delegations.isLoading ? <LoadingState label="Loading delegations" /> : delegations.isError ? <ErrorState message="Delegations could not be loaded." onRetry={() => { void delegations.refetch(); }} /> : delegations.data?.items.length ? <div className="approval-list">{delegations.data.items.map((item) => {
        const owns = item.delegatorId === user?.id;
        return <article className="approval-card" key={item.id}><div className="approval-card__main"><div><span className="approval-eyebrow">{owns ? 'You delegated to' : 'Delegated to you'}</span><h3>{owns ? item.delegateName : item.delegatorName}</h3></div><span className={`approval-status${item.revokedAt ? ' approval-status--closed' : ''}`}>{item.revokedAt ? 'Revoked' : new Date(item.endAt) < new Date() ? 'Ended' : 'Scheduled'}</span></div><div className="approval-card__meta"><span>{new Date(item.startAt).toLocaleString()}</span><span>to {new Date(item.endAt).toLocaleString()}</span></div>{owns && !item.revokedAt && <Button tone="quiet" onClick={async () => { try { await revokeDelegation(item.id).unwrap(); } catch { /* shared API error toast */ } }}>Revoke</Button>}</article>;
      })}</div> : <EmptyState title="No delegations" message="There are no delegations matching these filters." />}
      <Pagination page={page} pages={delegations.data?.pages ?? 1} onChange={setPage} />
    </section>
  </section>;
}
