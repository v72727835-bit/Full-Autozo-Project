import { ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { refresh, useDb, useStatus } from './services/db';
import { logout } from './services/rider.service';
import { LoginPage } from './pages/Login';
import { RegisterPage } from './pages/Register';
import { HomePage } from './pages/Home';
import { JobsPage } from './pages/Jobs';
import { JobDetailPage } from './pages/JobDetail';
import { MessagesPage } from './pages/Messages';
import { EarningsPage } from './pages/Earnings';
import { ProfilePage } from './pages/Profile';

function Protected({ children }: { children: ReactNode }) {
  const { rider, isNew } = useDb();
  const status = useStatus();
  if (status) return <Wait status={status} />;
  if (rider) return <>{children}</>;
  return <Navigate to={isNew ? '/register' : '/login'} replace />;
}

/** Shown only until the first answer from the server. */
export function Wait({ status }: { status: string }) {
  if (status === 'loading') return <div className="live-wait" role="status"><span className="muted">Loading your account…</span></div>;
  return (
    <div className="live-wait">
      <h2>We could not load your account</h2>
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
          <Route index element={<HomePage />} />
          <Route path="jobs" element={<JobsPage />} />
          <Route path="jobs/:id" element={<JobDetailPage />} />
          <Route path="messages" element={<MessagesPage />} />
          <Route path="earnings" element={<EarningsPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
