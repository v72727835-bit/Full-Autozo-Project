import { ReactNode } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Card, Empty } from './components/ui';
import { canSee, logout, token, useDb, useStatus } from './services/admin';
import type { Section } from './types';
import { LoginPage } from './pages/Login';
import { DashboardPage } from './pages/Dashboard';
import { ReportsPage } from './pages/Reports';
import { CustomersPage } from './pages/Customers';
import { PartnersPage } from './pages/Partners';
import { RidersPage } from './pages/Riders';
import { InquiriesPage } from './pages/Inquiries';
import { OrdersPage } from './pages/Orders';
import { ComplaintsPage } from './pages/Complaints';
import { NotificationsPage } from './pages/Notifications';
import { PaymentsPage } from './pages/Payments';
import { RefundsPage } from './pages/Refunds';
import { SettlementsPage } from './pages/Settlements';
import { DuesPage } from './pages/Dues';
import { VehiclesPage } from './pages/Vehicles';
import { CategoriesPage } from './pages/Categories';
import { WhiteLabelPage } from './pages/WhiteLabel';
import { PlansPage } from './pages/Plans';
import { IntegrationsPage } from './pages/Integrations';
import { TeamPage } from './pages/Team';
import { SettingsPage } from './pages/Settings';

function Protected({ children }: { children: ReactNode }) {
  const status = useStatus();
  if (!token()) return <Navigate to="/login" replace />;
  if (status) {
    return (
      <div className="live-wait">
        <p>{status === 'loading' ? 'Opening the panel…' : status}</p>
        {status !== 'loading' && <button className="btn ghost" onClick={logout}>Log out</button>}
      </div>
    );
  }
  return <>{children}</>;
}

/** The server refuses closed sections too; this only explains it. */
function Open({ need, children }: { need: Section; children: ReactNode }) {
  return canSee(useDb(), need) ? <>{children}</> : <Card><Empty text="Your login does not open this section. Ask the owner if you need it." /></Card>;
}

export function App() {
  const page = (path: string, need: Section, el: ReactNode) => <Route path={path} element={<Open need={need}>{el}</Open>} />;
  return (
    // Hash routing so the build works from any static host or sub-folder.
    <HashRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<Protected><Layout /></Protected>}>
          <Route index element={<DashboardPage />} />
          {page('reports', 'orders', <ReportsPage />)}
          {page('customers', 'people', <CustomersPage />)}
          {page('partners', 'people', <PartnersPage />)}
          {page('riders', 'people', <RidersPage />)}
          {page('inquiries', 'orders', <InquiriesPage />)}
          {page('orders', 'orders', <OrdersPage />)}
          {page('complaints', 'support', <ComplaintsPage />)}
          <Route path="notifications" element={<NotificationsPage />} />
          {page('payments', 'money', <PaymentsPage />)}
          {page('refunds', 'money', <RefundsPage />)}
          {page('settlements', 'money', <SettlementsPage />)}
          {page('dues', 'money', <DuesPage />)}
          {page('white-label', 'stores', <WhiteLabelPage />)}
          {page('plans', 'stores', <PlansPage />)}
          {page('vehicles', 'master', <VehiclesPage />)}
          {page('categories', 'master', <CategoriesPage />)}
          {page('integrations', 'settings', <IntegrationsPage />)}
          {page('team', 'staff', <TeamPage />)}
          {page('settings', 'settings', <SettingsPage />)}
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
