import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LOCKED_SLUG } from './services/api';
import { DirectoryPage } from './pages/Directory';
import { StoreLayout } from './components/StoreLayout';
import { OwnerLayout } from './components/OwnerLayout';
import { ShopHomePage } from './pages/shop/Home';
import { CartPage } from './pages/shop/Cart';
import { MyOrdersPage } from './pages/shop/MyOrders';
import { OrderTrackPage } from './pages/shop/OrderTrack';
import { AboutPage } from './pages/shop/About';
import { OwnerLoginPage } from './pages/owner/Login';
import { OwnerDashboardPage } from './pages/owner/Dashboard';
import { OwnerOrdersPage } from './pages/owner/Orders';
import { BrandingPage } from './pages/owner/Branding';
import { PaymentsTaxPage } from './pages/owner/PaymentsTax';
import { DeliveryPage } from './pages/owner/Delivery';
import { BankPage } from './pages/owner/Bank';
import { CataloguePage } from './pages/owner/Catalogue';

export function App() {
  return (
    // Hash routing so the build works from any static host, sub-folder or app wrapper.
    <HashRouter>
      <Routes>
        <Route path="/" element={LOCKED_SLUG ? <Navigate to={`/s/${LOCKED_SLUG}`} replace /> : <DirectoryPage />} />
        <Route path="/s/:slug" element={<StoreLayout />}>
          <Route index element={<ShopHomePage />} />
          <Route path="cart" element={<CartPage />} />
          <Route path="orders" element={<MyOrdersPage />} />
          <Route path="orders/:id" element={<OrderTrackPage />} />
          <Route path="about" element={<AboutPage />} />
        </Route>
        <Route path="/owner/:slug/login" element={<OwnerLoginPage />} />
        <Route path="/owner/:slug" element={<OwnerLayout />}>
          <Route index element={<OwnerDashboardPage />} />
          <Route path="orders" element={<OwnerOrdersPage />} />
          <Route path="branding" element={<BrandingPage />} />
          <Route path="payments" element={<PaymentsTaxPage />} />
          <Route path="delivery" element={<DeliveryPage />} />
          <Route path="bank" element={<BankPage />} />
          <Route path="catalogue" element={<CataloguePage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </HashRouter>
  );
}
