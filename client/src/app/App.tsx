import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { getToken } from './services/token';
import { useMeQuery } from './services/api';
import { useAppDispatch, useAppSelector } from '../features/shared/hooks';
import { setUser } from '../features/auth/sessionSlice';
import { ToastViewport } from '../components/molecules/ToastViewport';
import { AppShell } from '../components/organisms/AppShell';
import { LoadingPage } from '../components/organisms/LoadingPage';
import { LoginPage } from '../features/auth/LoginPage';
import { RegisterPage } from '../features/auth/RegisterPage';

const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage'));
const PlaceholderPage = lazy(() => import('../features/shell/PlaceholderPage'));
const ApprovalWorkspacePage = lazy(() => import('../features/approvalWorkspace/ApprovalWorkspacePage').then((module) => ({ default: module.ApprovalWorkspacePage })));
const ApprovalInboxPage = lazy(() => import('../features/approvals/ApprovalInboxPage').then((module) => ({ default: module.ApprovalInboxPage })));
const DelegationsPage = lazy(() => import('../features/approvals/DelegationsPage').then((module) => ({ default: module.DelegationsPage })));
const AllRequestsPage = lazy(() => import('../features/oversight/AllRequestsPage').then((module) => ({ default: module.AllRequestsPage })));
const AuditExplorerPage = lazy(() => import('../features/oversight/AuditExplorerPage').then((module) => ({ default: module.AuditExplorerPage })));

export function App() {
  const dispatch = useAppDispatch();
  const location = useLocation();
  const user = useAppSelector((state) => state.session.user);
  const token = getToken();
  const { data, isLoading, isError } = useMeQuery(undefined, { skip: !token });
  useEffect(() => { if (data) dispatch(setUser(data)); }, [data, dispatch]);

  const restoring = Boolean(token) && !user && isLoading;
  if (restoring) return <><LoadingPage label="Restoring your session" /><ToastViewport /></>;
  if (token && !user && (isError || !isLoading)) return <><Navigate to="/login" replace state={{ from: location.pathname }} /><ToastViewport /></>;

  return <>
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
      <Route path="/register" element={user ? <Navigate to="/dashboard" replace /> : <RegisterPage />} />
      <Route element={<AppShell />}>
        <Route index element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
        <Route path="/dashboard" element={user ? <Suspense fallback={<LoadingPage />}><DashboardPage /></Suspense> : <Navigate to="/login" replace state={{ from: location }} />} />
        <Route path="/requests" element={user && user.role !== 'ADMIN' ? <Suspense fallback={<LoadingPage />}><ApprovalWorkspacePage kind="requests" /></Suspense> : user ? <Navigate to="/unauthorized" replace /> : <Navigate to="/login" replace />} />
        <Route path="/requests/new" element={user && user.role !== 'ADMIN' ? <Suspense fallback={<LoadingPage />}><ApprovalWorkspacePage kind="new-request" /></Suspense> : user ? <Navigate to="/unauthorized" replace /> : <Navigate to="/login" replace />} />
        <Route path="/requests/:id" element={user ? <Suspense fallback={<LoadingPage />}><ApprovalWorkspacePage kind="requests" /></Suspense> : <Navigate to="/login" replace />} />
        <Route path="/my-manager" element={user?.role === 'EMPLOYEE' ? <Suspense fallback={<LoadingPage />}><ApprovalWorkspacePage kind="my-manager" /></Suspense> : <Navigate to="/unauthorized" replace />} />
        <Route path="/inbox" element={user && ['MANAGER', 'HR', 'ADMIN'].includes(user.role) ? <Suspense fallback={<LoadingPage />}><ApprovalInboxPage /></Suspense> : user ? <Navigate to="/unauthorized" replace /> : <Navigate to="/login" replace />} />
        <Route path="/delegations" element={user?.role === 'MANAGER' ? <Suspense fallback={<LoadingPage />}><DelegationsPage /></Suspense> : user ? <Navigate to="/unauthorized" replace /> : <Navigate to="/login" replace />} />
        <Route path="/workflows" element={user?.role === 'ADMIN' ? <Suspense fallback={<LoadingPage />}><ApprovalWorkspacePage kind="workflows" /></Suspense> : user ? <Navigate to="/unauthorized" replace /> : <Navigate to="/login" replace />} />
        <Route path="/users" element={user?.role === 'ADMIN' ? <Suspense fallback={<LoadingPage />}><ApprovalWorkspacePage kind="users" /></Suspense> : user ? <Navigate to="/unauthorized" replace /> : <Navigate to="/login" replace />} />
        <Route path="/manager-requests" element={user?.role === 'ADMIN' ? <Suspense fallback={<LoadingPage />}><ApprovalWorkspacePage kind="manager-requests" /></Suspense> : user ? <Navigate to="/unauthorized" replace /> : <Navigate to="/login" replace />} />
        <Route path="/all-requests" element={user && ['HR', 'ADMIN'].includes(user.role) ? <Suspense fallback={<LoadingPage />}><AllRequestsPage /></Suspense> : user ? <Navigate to="/unauthorized" replace /> : <Navigate to="/login" replace />} />
        <Route path="/audit" element={user && ['HR', 'ADMIN'].includes(user.role) ? <Suspense fallback={<LoadingPage />}><AuditExplorerPage /></Suspense> : user ? <Navigate to="/unauthorized" replace /> : <Navigate to="/login" replace />} />
        <Route path="/unauthorized" element={<Suspense fallback={<LoadingPage />}><PlaceholderPage page="Access restricted" milestone="You don't have permission to open this page." /></Suspense>} />
        <Route path="*" element={<Suspense fallback={<LoadingPage />}><PlaceholderPage page="Page not found" milestone="The link may be incorrect or the page may have moved." /></Suspense>} />
      </Route>
    </Routes>
    <ToastViewport />
  </>;
}
