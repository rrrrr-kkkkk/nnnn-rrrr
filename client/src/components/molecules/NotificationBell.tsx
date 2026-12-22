import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '../../features/shared/hooks';
import { useMarkNotificationReadMutation, useNotificationsQuery } from '../../app/services/api';
import './notificationBell.scss';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const { data, isLoading, refetch } = useNotificationsQuery({ page: 1, size: 8 }, { pollingInterval: 30_000 });
  const [markRead] = useMarkNotificationReadMutation();
  const user = useAppSelector((state) => state.session.user);
  const urlFor = (item: { entityType: string; entityId: string }) => item.entityType === 'REQUEST' ? `/requests/${item.entityId}` : item.entityType === 'DELEGATION' ? '/delegations' : user?.role === 'EMPLOYEE' ? '/my-manager' : user?.role === 'ADMIN' ? '/manager-requests' : '/dashboard';
  const toggle = () => { const next = !open; setOpen(next); if (next) void refetch(); };
  return <div className="notification-bell">
    <button className="notification-bell__trigger" aria-label={`Notifications${data?.unread ? `, ${data.unread} unread` : ''}`} aria-expanded={open} onClick={toggle}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" /></svg>
      {Boolean(data?.unread) && <span className="notification-bell__count">{data?.unread}</span>}
    </button>
    {open && <section className="notification-bell__panel" aria-label="Notifications">
      <header><b>Notifications</b><span>{data?.unread ?? 0} unread</span></header>
      {isLoading ? <p className="notification-bell__empty">Loading notifications…</p> : data?.items.length ? <ul>{data.items.map((item) => <li key={item.id} className={item.readAt ? '' : 'notification-bell__item--unread'}><Link to={urlFor(item)} onClick={() => { if (!item.readAt) void markRead(item.id); }}><span>{item.message}</span><time>{new Date(item.createdAt).toLocaleString()}</time>{!item.readAt && <small>Open notification</small>}</Link></li>)}</ul> : <p className="notification-bell__empty">You’re all caught up.</p>}
    </section>}
  </div>;
}
