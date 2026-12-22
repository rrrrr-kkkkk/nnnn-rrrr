import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../features/shared/hooks';
import { useLogoutMutation } from '../../app/services/api';
import { clearToken } from '../../app/services/token';
import { logout } from '../../features/auth/sessionSlice';
import { Brand } from '../atoms/Brand';
import { Button } from '../atoms/Button';
import { NotificationBell } from '../molecules/NotificationBell';
import './organisms.scss';

const linksByRole = {
  EMPLOYEE: [['Dashboard', '/dashboard', '⌂'], ['My Requests', '/requests', '▤'], ['New Request', '/requests/new', '+'], ['My Manager', '/my-manager', '⇄']],
  MANAGER: [['Dashboard', '/dashboard', '⌂'], ['Approval Inbox', '/inbox', '▣'], ['My Requests', '/requests', '▤'], ['New Request', '/requests/new', '+'], ['Delegations', '/delegations', '⇄']],
  HR: [['Dashboard', '/dashboard', '⌂'], ['Approval Inbox', '/inbox', '▣'], ['My Requests', '/requests', '▤'], ['New Request', '/requests/new', '+'], ['Delegations', '/delegations', '⇄'], ['All Requests', '/all-requests', '▤'], ['Audit', '/audit', '◷']],
  ADMIN: [['Dashboard', '/dashboard', '⌂'], ['Workflows', '/workflows', '⑂'], ['Users', '/users', '♙'], ['Manager Requests', '/manager-requests', '⇄'], ['All Requests', '/all-requests', '▤'], ['Audit', '/audit', '◷']],
} as const;

export function AppShell() {
  const user = useAppSelector((state) => state.session.user);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutRequest] = useLogoutMutation();
  const links = user ? linksByRole[user.role] : [];
  const signOut = async () => {
    try { await logoutRequest().unwrap(); } catch { /* Local sign-out still clears the session if the API is offline. */ }
    clearToken(); dispatch(logout()); setMenuOpen(false); navigate('/login', { replace: true });
  };

  return <div className="app-frame">
    <header className="topbar">
      <Link to="/dashboard" className="topbar__brand"><Brand /></Link>
      <nav className={`topbar__nav${menuOpen ? ' topbar__nav--open' : ''}`} aria-label="Main navigation">
        {links.map(([label, path, icon]) => <NavLink key={path} to={path} onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`}><span aria-hidden="true">{icon}</span>{label}</NavLink>)}
      </nav>
      <div className="topbar__right">
        {user && <><NotificationBell /><span className="topbar__role"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.2" /><path d="M5.5 20c.5-3.5 2.7-5.2 6.5-5.2s6 1.7 6.5 5.2" /></svg>{roleLabel(user.role)}</span><div className="profile-control"><button className="avatar profile-control__trigger" aria-label={`Open profile menu for ${user.name}`} aria-expanded={profileOpen} onClick={() => setProfileOpen((open) => !open)}>{initials(user.name)}</button>{profileOpen && <div className="profile-popover"><b>{user.name}</b><span>{user.email}</span><Button tone="quiet" onClick={signOut}>Sign out</Button></div>}</div></>}
        <button className="menu-toggle" aria-expanded={menuOpen} aria-label="Toggle navigation" onClick={() => setMenuOpen((value) => !value)}>{menuOpen ? '×' : '☰'}</button>
      </div>
    </header>
    <main className="main-content"><Outlet /></main>
  </div>;
}

export function initials(name: string) { return name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join(''); }
export function roleLabel(role: string) { return role.charAt(0) + role.slice(1).toLowerCase(); }
