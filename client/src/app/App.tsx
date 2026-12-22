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
        <Route path="/requests" element={user ? <Suspense fallback={<LoadingPage />}><PlaceholderPage page="My Requests" milestone="Milestone 2" /></Suspense> : <Navigate to="/login" replace />} />
        <Route path="/requests/new" element={user ? <Suspense fallback={<LoadingPage />}><PlaceholderPage page="New Request" milestone="Milestone 2" /></Suspense> : <Navigate to="/login" replace />} />
        <Route path="/inbox" element={user ? <RolePage allowed={['MANAGER', 'HR']} page="Approval Inbox" milestone="Milestone 3" /> : <Navigate to="/login" replace />} />
        <Route path="/delegations" element={user ? <RolePage allowed={['MANAGER', 'HR']} page="Delegations" milestone="Milestone 3" /> : <Navigate to="/login" replace />} />
        <Route path="/workflows" element={user ? <RolePage allowed={['ADMIN']} page="Workflow Settings" milestone="Milestone 2" /> : <Navigate to="/login" replace />} />
        <Route path="/users" element={user ? <RolePage allowed={['ADMIN']} page="People & Roles" milestone="Milestone 2" /> : <Navigate to="/login" replace />} />
        <Route path="/manager-requests" element={user ? <RolePage allowed={['ADMIN']} page="Manager Requests" milestone="Milestone 2" /> : <Navigate to="/login" replace />} />
        <Route path="/all-requests" element={user ? <RolePage allowed={['HR', 'ADMIN']} page="All Requests" milestone="Milestone 4" /> : <Navigate to="/login" replace />} />
        <Route path="/audit" element={user ? <RolePage allowed={['HR', 'ADMIN']} page="Audit Explorer" milestone="Milestone 4" /> : <Navigate to="/login" replace />} />
        <Route path="/unauthorized" element={<Suspense fallback={<LoadingPage />}><PlaceholderPage page="Access restricted" milestone="You don't have permission to open this page." /></Suspense>} />
        <Route path="*" element={<Suspense fallback={<LoadingPage />}><PlaceholderPage page="Page not found" milestone="The link may be incorrect or the page may have moved." /></Suspense>} />
      </Route>
    </Routes>
    <ToastViewport />
  </>;
}

function RolePage({ allowed, page, milestone }: { allowed: import('../app/services/api').Role[]; page: string; milestone: string }) {
  const user = useAppSelector((state) => state.session.user);
  if (!user || !allowed.includes(user.role)) return <Navigate to="/unauthorized" replace />;
  return <Suspense fallback={<LoadingPage />}><PlaceholderPage page={page} milestone={milestone} /></Suspense>;
}
