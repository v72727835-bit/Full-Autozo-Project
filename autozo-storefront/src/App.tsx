import { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { slugOfHost } from './services/shop';
import { DirectoryPage } from './pages/Directory';
import { StoreLayout } from './components/StoreLayout';
import { OwnerLayout } from './components/OwnerLayout';
import { ShopHomePage } from './pages/shop/Home';
import { CartPage } from './pages/shop/Cart';
import { MyOrdersPage } from './pages/shop/MyOrders';
import { OrderTrackPage } from './pages/shop/OrderTrack';
import { AboutPage } from './pages/shop/About';
import { NewStorePage, OwnerLoginPage } from './pages/owner/Login';
import { OwnerDashboardPage } from './pages/owner/Dashboard';
import { OwnerOrdersPage } from './pages/owner/Orders';
import { OwnerMessagesPage } from './pages/owner/Messages';
import { BrandingPage } from './pages/owner/Branding';
import { PaymentsTaxPage } from './pages/owner/PaymentsTax';
import { DeliveryPage } from './pages/owner/Delivery';
import { BankPage } from './pages/owner/Bank';
import { CataloguePage } from './pages/owner/Catalogue';
import { RefundsPage } from './pages/owner/Refunds';
import { ReportsPage } from './pages/owner/Reports';
import { RidersPage } from './pages/owner/Riders';
import { SetupPage } from './pages/owner/Setup';
import { TeamPage } from './pages/owner/Team';

/** A store's own address opens that store at once. The main address shows all stores. */
function FirstPage() {
  const [slug, setSlug] = useState<string>();
  const [err, setErr] = useState('');
  const look = () => { setErr(''); slugOfHost(window.location.hostname).then(setSlug, (e) => setErr((e as Error).message)); };
  useEffect(look, []);
  if (err) return <div className="live-wait"><h2>The page did not open</h2><p className="muted">{err}</p><button className="btn primary" onClick={look}>Try again</button></div>;
  if (slug === undefined) return <div className="live-wait" role="status"><span className="muted">Opening…</span></div>;
  return slug ? <Navigate to={`/s/${slug}`} replace /> : <DirectoryPage />;
}

export function App() {
  return (
    // Hash routing so the build works from any static host, sub-folder or app wrapper.
    <HashRouter>
      <Routes>
        <Route path="/" element={<FirstPage />} />
        <Route path="/s/:slug" element={<StoreLayout />}>
          <Route index element={<ShopHomePage />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="orders" element={<MyOrdersPage />} />
          <Route path="orders/:id" element={<OrderTrackPage />} />
          <Route path="about" element={<AboutPage />} />
        </Route>
        <Route path="/owner/login" element={<OwnerLoginPage />} />
        <Route path="/owner/new" element={<NewStorePage />} />
        <Route path="/owner/:slug/login" element={<OwnerLoginPage />} />
        <Route path="/owner/:slug" element={<OwnerLayout />}>
          <Route index element={<OwnerDashboardPage />} />
          <Route path="orders" element={<OwnerOrdersPage />} />
          <Route path="messages" element={<OwnerMessagesPage />} />
          <Route path="branding" element={<BrandingPage />} />
          <Route path="payments" element={<PaymentsTaxPage />} />
          <Route path="delivery" element={<DeliveryPage />} />
          <Route path="bank" element={<BankPage />} />
          <Route path="catalogue" element={<CataloguePage />} />
          <Route path="refunds" element={<RefundsPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="riders" element={<RidersPage />} />
          <Route path="setup" element={<SetupPage />} />
          <Route path="team" element={<TeamPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
