/**
 * API switch. With VITE_API_BASE_URL empty (the default) every service
 * works on the demo data in src/mocks. When the backend is ready, set
 * VITE_API_BASE_URL and fill in the endpoint paths below; screens do not
 * need to change because they only call src/services/store.service.ts.
 */
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? '';
export const USE_MOCK = !API_BASE_URL;

/** One build can be locked to one business (its slug). Empty = demo list of stores. */
export const LOCKED_SLUG: string = import.meta.env.VITE_STORE_SLUG ?? '';

/** Planned backend routes (same backend as the customer app, Partner, Rider and Super Admin). */
export const ENDPOINTS = {
  store: '/wl/stores/:slug', // public: logo, colours, area, tax, gateway public key
  catalog: '/wl/stores/:slug/catalog',
  vehicleByPlate: '/vehicles/plate/:plate', // licensed vehicle data provider
  serviceCheck: '/wl/stores/:slug/serviceable?pincode=', // 5-50 km check
  customerOtp: '/wl/stores/:slug/auth/otp',
  customerVerify: '/wl/stores/:slug/auth/verify',
  createOrder: '/wl/stores/:slug/orders', // creates the order on the store's own gateway
  paymentVerify: '/wl/stores/:slug/orders/:id/payment', // gateway webhook / signature check
  myOrders: '/wl/stores/:slug/orders/mine',
  orderDocs: '/wl/stores/:slug/orders/:id/documents',
  ownerOtp: '/wl/owner/auth/otp',
  ownerVerify: '/wl/owner/auth/verify',
  ownerOrders: '/wl/owner/orders',
  ownerOrderStep: '/wl/owner/orders/:id/step', // status engine, same steps as partner panel
  ownerProof: '/wl/owner/orders/:id/proof', // washing photo / video
  ownerBranding: '/wl/owner/branding',
  ownerGateway: '/wl/owner/gateway', // keys stored encrypted on the server, never in the browser
  ownerTax: '/wl/owner/tax',
  ownerDelivery: '/wl/owner/delivery', // radius 5-50 km and rider payment
  ownerBank: '/wl/owner/bank', // auto update pushes the change to the gateway settlement account
  ownerCatalog: '/wl/owner/catalog',
} as const;

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = localStorage.getItem('azwl_token');
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json() as Promise<T>;
}
