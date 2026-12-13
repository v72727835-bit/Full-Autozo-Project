import * as device from '../controllers/device.controller';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as auth from '../controllers/auth.controller';
import adminRoutes from './admin';
import * as cart from '../controllers/cart.controller';
import * as catalog from '../controllers/catalog.controller';
import * as reseller from '../controllers/reseller.controller';
import * as orders from '../controllers/order.controller';
import * as invoices from '../controllers/invoice.controller';
import * as reviews from '../controllers/review.controller';
import * as me from '../controllers/user.controller';
import * as rider from '../controllers/rider.controller';
import * as wallet from '../controllers/riderWallet.controller';
import * as extra from '../controllers/adminExtra.controller';
import * as support from '../controllers/support.controller';
import * as serviceReq from '../controllers/serviceRequest.controller';
import * as seller from '../controllers/seller.controller';
import * as provider from '../controllers/provider.controller';
import * as providerWallet from '../controllers/providerWallet.controller';
import * as services from '../controllers/service.controller';
import * as plans from '../controllers/subscription.controller';
import * as dues from '../controllers/dues.controller';
import * as manualPay from '../controllers/manualPayment.controller';
import * as referral from '../controllers/referral.controller';
import * as geo from '../controllers/geo.controller';
import * as ads from '../controllers/ads.controller';
import * as pages from '../controllers/page.controller';
import * as walletCtl from '../controllers/wallet.controller';
import { requirePlan } from '../services/subscription.service';
import { authorize, customerOnly, protect } from '../middleware/auth';

import { catalogCache, invalidateOnWrite } from '../middleware/cache';
import { validate } from '../middleware/validate';
import * as uploads from '../controllers/upload.controller';
import { uploadHandoverProof, uploadProviderImages, uploadSellerImages, uploadSellerVideo } from '../middleware/upload';
import * as v from '../validators/schemas';

const router = Router();

// Stricter limit on credential endpoints (brute-force protection)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again later.' },
});

/* ============ Auth ============ */
/* Pin -> city / state / PIN / address (OpenStreetMap, cached). Public, so a registration form can use it before sign-in. */
const geoLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false, message: { success: false, message: 'Too many lookups. Please try again in a few minutes.' } });
router.get('/geo/reverse', geoLimiter, validate({ query: v.reverseGeoQuery }), geo.reverse);

router.get('/referral', protect, referral.mine);

router.post('/auth/register', authLimiter, validate({ body: v.registerBody }), auth.register);
router.post('/auth/login', authLimiter, validate({ body: v.loginBody }), auth.login);
router.post('/auth/reset-password', authLimiter, validate({ body: v.resetPasswordBody }), auth.resetPassword);
router.post('/auth/google', authLimiter, validate({ body: v.socialLoginBody }), auth.googleLogin);
router.post('/auth/facebook', authLimiter, validate({ body: v.socialLoginBody }), auth.facebookLogin);
router.post('/rider/auth/login', authLimiter, validate({ body: v.loginBody }), auth.riderLogin);
router.post('/auth/refresh', authLimiter, validate({ body: v.refreshBody }), auth.refresh);
router.post('/auth/logout', protect, auth.logout);
router.post('/devices', protect, validate({ body: v.deviceBody }), device.registerDevice);
router.delete('/devices', protect, validate({ body: v.deviceDeleteBody }), device.removeDevice);
router.post('/auth/delete-account', authLimiter, protect, validate({ body: v.deleteAccountBody }), auth.deleteMyAccount);
router.post('/auth/change-password', ...customerOnly, validate({ body: v.changePasswordBody }), auth.changePassword);

/* ============ Webhooks (no login; verified by re-fetching from the provider) ============ */
router.post('/webhooks/razorpayx', extra.razorpayxWebhook);

/* ============ Public catalog (no login needed) ============ */
router.get('/home', catalogCache, validate({ query: v.homeQuery }), catalog.home);
router.get('/coverage', catalogCache, validate({ query: v.coverageQuery }), catalog.coverage);
router.get('/categories', catalogCache, validate({ query: v.categoriesQuery }), catalog.listCategories);
router.get('/categories/tree', catalogCache, catalog.categoryTree);
router.get('/categories/:idOrSlug', catalogCache, validate({ params: v.idOrSlugParam }), catalog.getCategory);
router.get('/shops', catalogCache, validate({ query: v.shopsQuery }), catalog.listShops);
router.get('/shops/:idOrSlug', catalogCache, validate({ params: v.idOrSlugParam }), catalog.getShop);
router.get('/products', catalogCache, validate({ query: v.productsQuery }), catalog.listProducts);
router.get('/products/brands', catalogCache, catalog.listBrands);
router.get('/products/suggest', catalogCache, validate({ query: v.suggestQuery }), catalog.suggestProducts);
router.get('/products/:idOrSlug', catalogCache, validate({ params: v.idOrSlugParam }), catalog.getProduct);
router.get('/products/:id/reviews', catalogCache, validate({ params: v.idParam, query: v.pagination }), reviews.listReviews);

/* Services vertical: public catalog */
router.get('/service-categories', catalogCache, services.listCategories);
router.get('/services', catalogCache, validate({ query: v.servicesQuery }), services.listServices);
router.get('/services/:idOrSlug/quote', validate({ params: v.idOrSlugParam, query: v.serviceQuoteQuery }), services.quoteService);
router.get('/services/:idOrSlug', catalogCache, validate({ params: v.idOrSlugParam }), services.getService);

router.get('/settings/public', catalogCache, catalog.publicSettings);
router.get('/festival', catalogCache, validate({ query: v.homeQuery }), catalog.festival);
router.get('/notices', catalogCache, support.listNotices);
router.get('/gallery', catalogCache, extra.listMediaPublic('photo'));
router.get('/videos', catalogCache, extra.listMediaPublic('video'));
/* Third-party ads on the website. Not cached, so impressions are counted per view. */
router.get('/ads', validate({ query: v.publicAdsQuery }), ads.listPublicAds);
router.post('/ads/:id/click', validate({ params: v.idParam }), ads.clickAd);
/* Content pages (Terms, Privacy, …) written in the admin panel. */
router.get('/pages/:slug', catalogCache, validate({ params: v.slugParam }), pages.getPublicPage);
router.post('/enquiries', authLimiter, validate({ body: v.enquiryBody }), support.createEnquiry);
/* "Request a service": anyone can ask; the team follows up from the admin panel. */
router.post('/service-requests', authLimiter, validate({ body: v.serviceRequestBody }), serviceReq.createServiceRequest);
router.get('/service-requests/track', authLimiter, validate({ query: v.serviceRequestTrackQuery }), serviceReq.trackServiceRequest);
router.get('/me/service-requests', ...customerOnly, serviceReq.myServiceRequests);
router.post('/products/:id/notify', validate({ params: v.idParam, body: v.notifyMeBody }), support.notifyMe);

/* ============ Chat with customer care (login) ============ */
router.get('/me/tickets', ...customerOnly, support.listMyTickets);
router.get('/me/tickets/unread', ...customerOnly, support.myUnreadCount);
router.post('/me/tickets', ...customerOnly, validate({ body: v.ticketBody }), support.createTicket);
router.get('/me/tickets/:id', ...customerOnly, validate({ params: v.idParam }), support.getMyTicket);
router.post('/me/tickets/:id/messages', ...customerOnly, validate({ params: v.idParam, body: v.ticketMessageBody }), support.replyMyTicket);

/* ============ Seller panel ============ */
const sellerOnly = [protect, authorize('seller')];
/** Orders and new products need a running plan while warehouse plans are switched on. */
const sellerWithPlan = [...sellerOnly, requirePlan('seller')];
router.post('/seller/register', authLimiter, validate({ body: v.warehouseRegisterBody }), seller.registerWarehouse);
router.post('/seller/auth/login', authLimiter, validate({ body: v.loginBody }), seller.sellerLogin);
router.get('/seller/me', ...sellerOnly, seller.getMe);

/* Rider and warehouse plans: see the plan, pay for it with Razorpay, confirm the payment */
const planUser = [protect, authorize('rider', 'seller', 'provider')];
router.get('/subscription', ...planUser, plans.myPlan);
router.get('/subscription/payments', ...planUser, plans.myPlanPayments);
router.post('/subscription/pay', ...planUser, validate({ body: v.startPlanBody }), plans.startPlanPayment);
router.post('/subscription/confirm', ...planUser, validate({ body: v.confirmPaymentBody }), plans.confirmPlanPayment);
router.post('/subscription/sync', ...planUser, plans.syncPlanPayments);

/* Riders and service providers pay the cash they owe the office online; it clears by itself */
const duesUser = [protect, authorize('rider', 'provider', 'seller')];
router.post('/dues/pay', ...duesUser, validate({ body: v.payDuesOnlineBody }), dues.payDues);
router.post('/dues/confirm', ...duesUser, validate({ body: v.confirmPaymentBody }), dues.confirmDues);
router.post('/dues/sync', ...duesUser, dues.syncDues);
/* Manual payment (UPI / QR / bank): where to pay, send a payment, my payments and their status */
router.get('/manual-payment/info', ...duesUser, manualPay.info);
router.get('/manual-payment/mine', ...duesUser, manualPay.mine);
router.post('/manual-payment', ...duesUser, validate({ body: v.manualPaymentBody }), manualPay.submit);
router.post('/seller/ack-orders', ...sellerOnly, seller.ackOrders);
router.put('/seller/profile', ...sellerOnly, validate({ body: v.sellerProfileBody }), seller.saveProfile);
router.post('/seller/uploads/images', ...sellerOnly, uploadSellerImages, uploads.uploadImages);
router.post('/seller/uploads/video', ...sellerOnly, uploadSellerVideo, uploads.uploadVideo);
router.get('/seller/categories', ...sellerOnly, seller.categoryTree);
router.get('/seller/products', ...sellerOnly, validate({ query: v.sellerProductsQuery }), seller.listMyProducts);
router.get('/seller/dashboard', ...sellerOnly, seller.warehouseDashboard);
router.get('/seller/shops', ...sellerOnly, seller.listMyShops);
router.patch('/seller/shops/:id', ...sellerOnly, validate({ params: v.idParam, body: v.sellerShopBody }), seller.updateMyShop);
router.get('/seller/customers', ...sellerOnly, validate({ query: v.sellerCustomersQuery }), seller.listMyCustomers);
router.post('/seller/change-password', ...sellerOnly, validate({ body: v.changePasswordBody }), seller.changeMyPassword);
router.post('/seller/products/bulk', ...sellerWithPlan, invalidateOnWrite, validate({ body: v.bulkProductsBody }), seller.bulkCreateMyProducts);
router.post('/seller/products', ...sellerWithPlan, invalidateOnWrite, validate({ body: v.sellerProductBody }), seller.createMyProduct);
router.delete('/seller/products/:id', ...sellerOnly, invalidateOnWrite, validate({ params: v.idParam }), seller.deleteMyProduct);
router.get('/seller/riders', ...sellerOnly, seller.listMyRiders);
router.post('/seller/riders', ...sellerOnly, validate({ body: v.sellerRiderBody }), seller.createMyRider);
router.post('/seller/orders/:id/invoice-link', ...sellerWithPlan, validate({ params: v.idParam }), invoices.sellerInvoiceLink);
router.get('/seller/orders', ...sellerWithPlan, validate({ query: v.sellerOrdersQuery }), seller.listMyOrders);
router.patch('/seller/orders/:id/status', ...sellerWithPlan, validate({ params: v.idParam, body: v.sellerOrderStatusBody }), seller.setMyOrderStatus);
router.get('/seller/orders/:id/riders', ...sellerWithPlan, validate({ params: v.idParam }), seller.myOrderRiders);
router.get('/seller/orders/:id/free-riders', ...sellerWithPlan, validate({ params: v.idParam }), seller.myOrderFreeRiders);
router.post('/seller/orders/:id/assign-rider', ...sellerWithPlan, validate({ params: v.idParam, body: v.assignRiderBody }), seller.assignRiderMyOrder);
router.post('/seller/orders/:id/assign-shiprocket', ...sellerWithPlan, validate({ params: v.idParam }), seller.assignShiprocketMyOrder);
router.get('/seller/wallet', ...sellerOnly, seller.getMyWallet);
router.get('/seller/wallet/txns', ...sellerOnly, validate({ query: v.walletTxnsQuery }), seller.listMyWalletTxns);
router.post('/seller/wallet/account', ...sellerOnly, validate({ body: v.walletAccountBody }), seller.saveMyAccount);
router.post('/seller/wallet/withdraw', ...sellerOnly, validate({ body: v.withdrawBody }), seller.requestMyWithdraw);
router.patch('/seller/products/:id', ...sellerOnly, invalidateOnWrite, validate({ params: v.idParam, body: v.sellerProductUpdateBody }), seller.updateMyProduct);

/* ============ Service provider panel ============ */
const providerOnly = [protect, authorize('provider')];
/** Adding services and taking bookings need a running plan while provider plans are switched on. */
const providerWithPlan = [...providerOnly, requirePlan('provider')];
router.post('/provider/register', authLimiter, validate({ body: v.providerRegisterBody }), provider.registerProvider);
router.post('/provider/auth/login', authLimiter, validate({ body: v.loginBody }), provider.providerLogin);
router.get('/provider/me', ...providerOnly, provider.getMe);
router.get('/provider/dashboard', ...providerOnly, provider.dashboard);
router.patch('/provider/service-radius', ...providerOnly, invalidateOnWrite, validate({ body: v.providerRadiusBody }), provider.setServiceRadius);
router.post('/provider/availability', ...providerOnly, validate({ body: v.providerAvailabilityBody }), provider.setAvailability);
router.get('/provider/services', ...providerOnly, provider.listMyServices);
router.post('/provider/uploads/images', ...providerOnly, uploadProviderImages, uploads.uploadImages);
router.post('/provider/uploads/video', ...providerOnly, uploadSellerVideo, uploads.uploadVideo);
router.post('/provider/services', ...providerWithPlan, invalidateOnWrite, validate({ body: v.providerServiceBody }), provider.createService);
router.patch('/provider/services/:id', ...providerOnly, invalidateOnWrite, validate({ params: v.idParam, body: v.providerServiceUpdateBody }), provider.updateService);
router.delete('/provider/services/:id', ...providerOnly, invalidateOnWrite, validate({ params: v.idParam }), provider.deleteService);
router.post('/provider/location', ...providerOnly, validate({ body: v.riderLocationBody }), provider.updateProviderLocation);
router.get('/provider/bookings', ...providerOnly, validate({ query: v.providerBookingsQuery }), provider.listMyBookings);
router.get('/provider/bookings/:id', ...providerOnly, validate({ params: v.idParam }), provider.getMyBooking);
router.patch('/provider/bookings/:id/status', ...providerOnly, validate({ params: v.idParam, body: v.providerBookingStatusBody }), provider.setBookingStatus);
router.post('/provider/bookings/:id/proof', ...providerOnly, validate({ params: v.idParam }), uploadHandoverProof, provider.addProof);
router.post('/provider/bookings/:id/cancel', ...providerOnly, validate({ params: v.idParam, body: v.cancelBookingBody }), provider.cancelMyBooking);
/* Persistent ring: poll, accept, decline */
/* Provider wallet: online earnings, commission dues, withdrawals */
router.get('/provider/wallet', ...providerOnly, providerWallet.getWallet);
router.get('/provider/wallet/txns', ...providerOnly, validate({ query: v.providerTxnsQuery }), providerWallet.listTxns);
router.post('/provider/wallet/account', ...providerOnly, validate({ body: v.walletAccountBody }), providerWallet.saveAccount);
router.post('/provider/wallet/withdraw', ...providerOnly, validate({ body: v.withdrawBody }), providerWallet.requestWithdraw);
router.post('/provider/wallet/pay-dues', ...providerOnly, validate({ body: v.providerPayDuesBody }), providerWallet.payDues);

router.get('/provider/ring', ...providerOnly, provider.myRing);
router.post('/provider/ring/:dispatchId/accept', ...providerWithPlan, validate({ params: v.dispatchIdParam }), provider.acceptRing);
router.post('/provider/ring/:dispatchId/decline', ...providerOnly, validate({ params: v.dispatchIdParam }), provider.declineRing);

/* Provider wallet: money added online, and a plan bought from the wallet */
router.post('/provider/wallet/buy-plan', ...providerOnly, validate({ body: v.startPlanBody }), walletCtl.providerBuyPlan);

/* ============ Wallet (customers and service providers) ============ */
const walletUser = [protect, authorize('customer', 'provider')];
router.get('/wallet', ...customerOnly, walletCtl.myWallet);
router.post('/wallet/deposit', ...walletUser, validate({ body: v.walletDepositBody }), walletCtl.deposit);
router.post('/wallet/deposit/confirm', ...walletUser, validate({ body: v.confirmPaymentBody }), walletCtl.confirm);
router.post('/wallet/deposit/sync', ...walletUser, walletCtl.sync);

/* ============ Service bookings (customer) ============ */
router.post('/bookings', ...customerOnly, validate({ body: v.createBookingBody }), services.createBooking);
router.post('/bookings/online/confirm', ...customerOnly, validate({ body: v.confirmPaymentBody }), services.confirmBookingPayment);
router.get('/bookings', ...customerOnly, validate({ query: v.bookingsQuery }), services.listMyBookings);
router.get('/bookings/:id', ...customerOnly, validate({ params: v.idParam }), services.getMyBooking);
router.post('/bookings/:id/cancel', ...customerOnly, validate({ params: v.idParam, body: v.cancelBookingBody }), services.cancelBooking);
router.post('/bookings/:id/rate', ...customerOnly, validate({ params: v.idParam, body: v.rateBookingBody }), services.rateBooking);

/* ============ Reviews (login) ============ */
router.put('/products/:id/reviews', ...customerOnly, invalidateOnWrite, validate({ params: v.idParam, body: v.reviewBody }), reviews.upsertReview);
router.delete('/reviews/:id', ...customerOnly, invalidateOnWrite, validate({ params: v.idParam }), reviews.deleteReview);

/* ============ Profile, addresses, wishlist (login) ============ */
router.get('/me', ...customerOnly, me.getMe);
router.patch('/me', ...customerOnly, validate({ body: v.updateProfileBody }), me.updateMe);

router.get('/me/addresses', ...customerOnly, me.listAddresses);
router.post('/me/addresses', ...customerOnly, validate({ body: v.addressBody }), me.addAddress);
router.patch('/me/addresses/:addressId', ...customerOnly, validate({ params: v.addressIdParam, body: v.addressUpdateBody }), me.updateAddress);
router.patch('/me/addresses/:addressId/default', ...customerOnly, validate({ params: v.addressIdParam }), me.setDefaultAddress);
router.delete('/me/addresses/:addressId', ...customerOnly, validate({ params: v.addressIdParam }), me.deleteAddress);

router.get('/me/wishlist', ...customerOnly, me.getWishlist);
router.post('/me/wishlist/:productId', ...customerOnly, validate({ params: v.productIdParam }), me.addToWishlist);
router.delete('/me/wishlist/:productId', ...customerOnly, validate({ params: v.productIdParam }), me.removeFromWishlist);

/* ============ Cart (login) ============ */
router.get('/cart', ...customerOnly, cart.getCart);
router.get('/cart/quote', ...customerOnly, validate({ query: v.quoteQuery }), cart.quote);
router.post('/cart/items', ...customerOnly, validate({ body: v.addCartItemBody }), cart.addItem);
router.patch('/cart/items/:productId', ...customerOnly, validate({ params: v.productIdParam, body: v.updateCartItemBody }), cart.updateItem);
router.delete('/cart/items/:productId', ...customerOnly, validate({ params: v.productIdParam }), cart.removeItem);
router.delete('/cart', ...customerOnly, cart.clearCart);

/* ============ Orders (login) ============ */
router.post('/orders', ...customerOnly, validate({ body: v.placeOrderBody }), orders.placeOrder);
router.post('/orders/online/confirm', ...customerOnly, validate({ body: v.confirmPaymentBody }), orders.confirmOnlinePayment);
router.get('/orders', ...customerOnly, validate({ query: v.ordersQuery }), orders.listOrders);
router.post('/orders/:id/invoice-link', ...customerOnly, validate({ params: v.idParam }), invoices.customerInvoiceLink);
router.get('/invoices/:id', validate({ params: v.idParam }), invoices.renderInvoice);
router.get('/orders/:id', ...customerOnly, validate({ params: v.idParam }), orders.getOrder);
router.post('/orders/:id/cancel', ...customerOnly, validate({ params: v.idParam, body: v.cancelOrderBody }), orders.cancelOrder);
router.post('/orders/:id/reorder', ...customerOnly, validate({ params: v.idParam }), orders.reorder);
/* ============ Rider delivery ============ */
router.get('/rider/me', protect, authorize('rider'), rider.touchRider, rider.getProfile);
router.get('/rider/orders', protect, authorize('rider'), rider.touchRider, validate({ query: v.riderOrdersQuery }), rider.listOrders);
router.post('/rider/orders/:id/accept', protect, authorize('rider'), validate({ params: v.idParam }), rider.acceptOrder);
router.post('/rider/location', protect, authorize('rider'), rider.touchRider, validate({ body: v.riderLocationBody }), rider.updateLocation);
router.post('/rider/orders/:id/cancel', protect, authorize('rider'), validate({ params: v.idParam, body: v.cancelOrderBody }), rider.cancelOrder);
router.post('/rider/orders/:id/proof', protect, authorize('rider'), validate({ params: v.idParam }), uploadHandoverProof, rider.addProof);
router.post('/rider/orders/:id/deliver', protect, authorize('rider'), validate({ params: v.idParam, body: v.riderDeliveryBody }), rider.deliverOrder);
router.get('/rider/wallet', protect, authorize('rider'), rider.touchRider, wallet.getWallet);
router.get('/rider/wallet/txns', protect, authorize('rider'), validate({ query: v.walletTxnsQuery }), wallet.listWalletTxns);
router.get('/rider/earnings', protect, authorize('rider'), wallet.earningsSummary);
router.post('/rider/wallet/account', protect, authorize('rider'), validate({ body: v.walletAccountBody }), wallet.saveAccount);
router.post('/rider/wallet/withdraw', protect, authorize('rider'), validate({ body: v.withdrawBody }), wallet.requestWithdraw);
router.post('/rider/wallet/cash-submit', protect, authorize('rider'), validate({ body: v.cashSubmitBody }), wallet.submitCash);
/* Rider persistent ring: poll which deliveries are ringing, and dismiss one. */
router.get('/rider/ring', protect, authorize('rider'), rider.touchRider, rider.myRing);
router.post('/rider/ring/:dispatchId/decline', protect, authorize('rider'), validate({ params: v.dispatchIdParam }), rider.declineRing);

/* ============ Admin panel ============ */
/* A white-label client's server checks its licence here (limited, reveals only active/why-not) */
router.get('/reseller/license/:key', rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false }), reseller.licenseCheck);
router.use('/admin', invalidateOnWrite, adminRoutes);

export default router;
