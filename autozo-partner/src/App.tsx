import { ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { useDb } from './services/db';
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
  const { partner } = useDb();
  return partner ? <>{children}</> : <Navigate to="/login" replace />;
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
