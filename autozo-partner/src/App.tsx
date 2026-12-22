import { ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { refresh, useDb, useStatus } from './services/db';
import { logout } from './services/partner.service';
import { LoginPage } from './pages/Login';
import { RegisterPage } from './pages/Register';
import { DashboardPage } from './pages/Dashboard';
import { RequestsPage } from './pages/Requests';
import { OrdersPage } from './pages/Orders';
import { CatalogPage } from './pages/Catalog';
import { MessagesPage } from './pages/Messages';
import { ComplaintsPage } from './pages/Complaints';
import { EarningsPage } from './pages/Earnings';
import { ProfilePage } from './pages/Profile';

function Protected({ children }: { children: ReactNode }) {
  const { partner, isNew } = useDb();
  const status = useStatus();
  if (status) return <Wait status={status} />;
  if (partner) return <>{children}</>;
  return <Navigate to={isNew ? '/register' : '/login'} replace />;
}

/** Shown only until the first answer from the server. */
export function Wait({ status }: { status: string }) {
  if (status === 'loading') return <div className="live-wait" role="status"><span className="muted">Loading your business…</span></div>;
  return (
    <div className="live-wait">
      <h2>We could not load your business</h2>
      <p className="muted">{status}</p>
      <div className="row gap"><button className="btn ghost" onClick={logout}>Log out</button><button className="btn primary" onClick={() => void refresh()}>Try again</button></div>
    </div>
  );
}

export function App() {
  return (
    // Hash routing so the build works from any static host, sub-folder or app wrapper.
    <HashRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route element={<Protected><Layout /></Protected>}>
          <Route index element={<DashboardPage />} />
          <Route path="requests" element={<RequestsPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="catalog" element={<CatalogPage />} />
          <Route path="messages" element={<MessagesPage />} />
          <Route path="complaints" element={<ComplaintsPage />} />
          <Route path="earnings" element={<EarningsPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
