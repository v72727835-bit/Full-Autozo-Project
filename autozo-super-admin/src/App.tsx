import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/Login';
import { DashboardPage } from './pages/Dashboard';
import { CustomersPage } from './pages/Customers';
import { PartnersPage } from './pages/Partners';
import { RidersPage } from './pages/Riders';
import { InquiriesPage } from './pages/Inquiries';
import { OrdersPage } from './pages/Orders';
import { ComplaintsPage } from './pages/Complaints';
import { NotificationsPage } from './pages/Notifications';
import { PaymentsPage } from './pages/Payments';
import { SettlementsPage } from './pages/Settlements';
import { VehiclesPage } from './pages/Vehicles';
import { CategoriesPage } from './pages/Categories';
import { WhiteLabelPage } from './pages/WhiteLabel';
import { SettingsPage } from './pages/Settings';
import { ReactNode } from 'react';

function Protected({ children }: { children: ReactNode }) {
  const { admin } = useAuth();
  return admin ? <>{children}</> : <Navigate to="/login" replace />;
}

export function App() {
  return (
    <AuthProvider>
      {/* Hash routing so the build works from any static host or sub-folder. */}
      <HashRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<Protected><Layout /></Protected>}>
            <Route index element={<DashboardPage />} />
            <Route path="customers" element={<CustomersPage />} />
            <Route path="partners" element={<PartnersPage />} />
            <Route path="riders" element={<RidersPage />} />
            <Route path="inquiries" element={<InquiriesPage />} />
            <Route path="orders" element={<OrdersPage />} />
            <Route path="complaints" element={<ComplaintsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="settlements" element={<SettlementsPage />} />
            <Route path="vehicles" element={<VehiclesPage />} />
            <Route path="categories" element={<CategoriesPage />} />
            <Route path="white-label" element={<WhiteLabelPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  );
}
