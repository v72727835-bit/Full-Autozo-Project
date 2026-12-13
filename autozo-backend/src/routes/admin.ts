import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as admin from '../controllers/admin.controller';
import * as uploads from '../controllers/upload.controller';
import * as extra from '../controllers/adminExtra.controller';
import * as invoices from '../controllers/invoice.controller';
import * as seller from '../controllers/seller.controller';
import * as provider from '../controllers/provider.controller';
import * as providerWallet from '../controllers/providerWallet.controller';
import * as plans from '../controllers/subscription.controller';
import * as dues from '../controllers/dues.controller';
import * as manualPay from '../controllers/manualPayment.controller';
import * as ads from '../controllers/ads.controller';
import * as pages from '../controllers/page.controller';
import * as purge from '../controllers/purge.controller';
import * as reseller from '../controllers/reseller.controller';
import * as walletCtl from '../controllers/wallet.controller';
import * as serviceReq from '../controllers/serviceRequest.controller';
import { adminOnly, permissionGate, superAdminOnly } from '../middleware/auth';
import { uploadProductImages, uploadProductVideo, uploadThumb } from '../middleware/upload';
import { validate } from '../middleware/validate';
import * as v from '../validators/schemas';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again later.' },
});

/* Public: log in to the admin panel */
router.post('/auth/login', authLimiter, validate({ body: v.adminLoginBody }), admin.login);

/* Everything below needs a valid admin session */
router.use(...adminOnly);
/* Sub admins are limited to the sections they were granted (super admins pass). */
router.use(permissionGate);

router.get('/stats', validate({ query: v.adminStatsQuery }), admin.stats);

/* ---- Team: role-based access (super admin only) ---- */
router.get('/permissions', admin.listPermissions);
/* Wipe every customer and their data: super admin only, previewed first, confirmed by typing DELETE. */
const purgeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
router.get('/customers/purge', superAdminOnly, purge.previewCustomerPurge);
router.post('/customers/purge', superAdminOnly, purgeLimiter, purge.purgeAllCustomers);
/* White-label reseller panel: clients, branding, domains, licences, hand-over files (super admin only) */
router.get('/reseller/enabled', reseller.enabled);
router.use('/reseller', reseller.masterOnly);
router.get('/reseller/clients', superAdminOnly, reseller.list);
router.get('/reseller/clients/:id', superAdminOnly, validate({ params: v.idParam }), reseller.getOne);
router.post('/reseller/clients', superAdminOnly, validate({ body: reseller.clientCreateBody }), reseller.create);
router.patch('/reseller/clients/:id', superAdminOnly, validate({ params: v.idParam, body: reseller.clientUpdateBody }), reseller.update);
router.delete('/reseller/clients/:id', superAdminOnly, validate({ params: v.idParam }), reseller.remove);
router.post('/reseller/clients/:id/rotate-key', superAdminOnly, validate({ params: v.idParam }), reseller.rotateKey);
router.get('/reseller/clients/:id/bundle', superAdminOnly, validate({ params: v.idParam }), reseller.bundle);
router.get('/admins', superAdminOnly, admin.listAdmins);
router.post('/admins', superAdminOnly, validate({ body: v.adminAdminBody }), admin.createAdmin);
router.patch('/admins/:id', superAdminOnly, validate({ params: v.idParam, body: v.adminAdminUpdateBody }), admin.updateAdmin);
router.delete('/admins/:id', superAdminOnly, validate({ params: v.idParam }), admin.deleteAdmin);

/* ---- Ads & campaigns ---- */
router.get('/ads', validate({ query: v.adminAdsQuery }), ads.listAdsAdmin);
router.post('/ads', validate({ body: v.adCampaignBody }), ads.createAd);
router.patch('/ads/:id', validate({ params: v.idParam, body: v.adCampaignUpdateBody }), ads.updateAd);
router.delete('/ads/:id', validate({ params: v.idParam }), ads.deleteAd);

/* ---- Website content pages (CMS) ---- */
router.get('/pages', pages.listPagesAdmin);
router.get('/pages/:id', validate({ params: v.idParam }), pages.getPageAdmin);
router.post('/pages', validate({ body: v.pageBody }), pages.createPage);
router.patch('/pages/:id', validate({ params: v.idParam, body: v.pageUpdateBody }), pages.updatePage);
router.delete('/pages/:id', validate({ params: v.idParam }), pages.deletePage);

router.get('/me', admin.me);
router.get('/integrations', extra.getIntegrationsAdmin);
router.put('/integrations', validate({ body: v.integrationsBody }), extra.updateIntegrationsAdmin);
router.post('/integrations/razorpay/test', extra.testRazorpayAdmin);
router.post('/integrations/firebase/test', extra.testFirebaseAdmin);
router.post('/integrations/shiprocket/test', extra.testShiprocketAdmin);
router.post('/integrations/razorpayx/test', extra.testRazorpayxAdmin);
router.get('/subscriptions', plans.adminSubscriptionOverview);
router.put('/subscriptions/switches', validate({ body: v.planSwitchesBody }), plans.adminSetSwitches);
router.post('/subscriptions/plans', validate({ body: v.planBody }), plans.adminCreatePlan);
router.patch('/subscriptions/plans/:id', validate({ params: v.idParam, body: v.planUpdateBody }), plans.adminUpdatePlan);
router.delete('/subscriptions/plans/:id', validate({ params: v.idParam }), plans.adminDeletePlan);
router.get('/subscriptions/members', validate({ query: v.subscribersQuery }), plans.adminSubscribers);
router.post('/subscriptions/members/:id/grant', validate({ params: v.idParam, body: v.grantDaysBody }), plans.adminGrantDays);
router.post('/subscriptions/members/:id/end', validate({ params: v.idParam }), plans.adminEndPlan);
router.get('/subscriptions/payments', validate({ query: v.planPaymentsQuery }), plans.adminPlanPayments);
router.get('/standard-categories', extra.listStandardCategories);
router.post('/standard-categories', validate({ body: v.standardCategoryBody }), extra.createStandardCategory);
router.patch('/standard-categories/:id', validate({ params: v.idParam, body: v.standardCategoryUpdateBody }), extra.updateStandardCategory);
router.delete('/standard-categories/:id', validate({ params: v.idParam }), extra.deleteStandardCategory);
router.patch('/me', validate({ body: v.adminProfileBody }), admin.updateMe);
router.post('/me/password', validate({ body: v.adminPasswordBody }), admin.changeMyPassword);

router.post('/uploads/images', uploadProductImages, uploads.uploadImages);
router.post('/uploads/video', uploadProductVideo, uploads.uploadVideo);
router.get('/uploads/thumbless', uploads.listThumbless);
router.post('/uploads/thumbs/:name', uploadThumb, uploads.saveOldThumb);

router.get('/products', validate({ query: v.adminProductsQuery }), admin.listProductsAdmin);
router.get('/products/:id', validate({ params: v.idParam }), admin.getProductAdmin);
router.post('/products/bulk', validate({ body: v.bulkProductsBody }), admin.bulkCreateProducts);
router.post('/products', validate({ body: v.adminProductBody }), admin.createProduct);
router.patch('/products/group', validate({ body: v.adminProductGroupBody }), admin.updateProductGroup);
router.delete('/products/group', validate({ body: v.adminProductGroupBody.pick({ ids: true }) }), admin.deleteProductGroup);
router.patch('/products/:id', validate({ params: v.idParam, body: v.adminProductUpdateBody }), admin.updateProduct);
router.delete('/products/:id', validate({ params: v.idParam }), admin.deleteProduct);

router.get('/categories', admin.listCategoriesAdmin);
router.post('/categories', validate({ body: v.adminCategoryBody }), admin.createCategory);
router.patch('/categories/:id', validate({ params: v.idParam, body: v.adminCategoryUpdateBody }), admin.updateCategory);
router.delete('/categories/:id', validate({ params: v.idParam }), admin.deleteCategory);

router.get('/banners', admin.listBannersAdmin);
router.post('/banners', validate({ body: v.adminBannerBody }), admin.createBanner);
router.patch('/banners/:id', validate({ params: v.idParam, body: v.adminBannerUpdateBody }), admin.updateBanner);
router.delete('/banners/:id', validate({ params: v.idParam }), admin.deleteBanner);

router.get('/orders', validate({ query: v.adminOrdersQuery }), admin.listOrdersAdmin);
router.get('/orders/:id', validate({ params: v.idParam }), admin.getOrderAdmin);
router.post('/orders/:id/invoice-link', validate({ params: v.idParam }), invoices.adminInvoiceLink);
router.get('/orders/:id/free-riders', validate({ params: v.idParam }), admin.freeRidersAdmin);
router.post('/orders/:id/assign-rider', validate({ params: v.idParam, body: v.assignRiderBody }), admin.assignRiderAdmin);
router.post('/orders/:id/assign-shiprocket', validate({ params: v.idParam }), admin.assignShiprocketAdmin);
router.post('/orders/:id/refund', validate({ params: v.idParam }), admin.refundOrderAdmin);
router.patch('/orders/:id/status', validate({ params: v.idParam, body: v.adminOrderStatusBody }), admin.updateOrderStatus);

router.get('/shops', validate({ query: v.pagination }), admin.listShopsAdmin);
router.get('/shops/logins', seller.adminListWarehouseLogins);
router.put('/shops/:id/login', validate({ params: v.idParam, body: v.warehouseLoginBody }), seller.adminSetWarehouseLogin);
router.post('/shops', validate({ body: v.adminShopBody }), admin.createShop);
router.patch('/shops/:id', validate({ params: v.idParam, body: v.adminShopUpdateBody }), admin.updateShop);
router.delete('/shops/:id', validate({ params: v.idParam }), admin.deleteShop);

router.post('/riders', validate({ body: v.adminRiderBody }), admin.createRider);
router.get('/users', validate({ query: v.adminUsersQuery }), admin.listUsersAdmin);
router.patch('/users/:id', validate({ params: v.idParam, body: v.adminUserUpdateBody }), admin.updateUserAdmin);
router.delete('/users/:id', validate({ params: v.idParam }), admin.deleteUserAdmin);

router.get('/settings', extra.getSettings);
router.patch('/settings', validate({ body: v.adminSettingsBody }), extra.updateSettings);

router.get('/media', validate({ query: v.mediaQuery }), extra.listMediaAdmin);
router.post('/media', validate({ body: v.mediaBody }), extra.createMedia);
router.patch('/media/:id', validate({ params: v.idParam, body: v.mediaUpdateBody }), extra.updateMedia);
router.delete('/media/:id', validate({ params: v.idParam }), extra.deleteMedia);
router.get('/notices', extra.listNoticesAdmin);
router.post('/notices', validate({ body: v.noticeBody }), extra.createNotice);
router.delete('/notices/:id', validate({ params: v.idParam }), extra.deleteNotice);

router.get('/tickets', validate({ query: v.adminTicketsQuery }), extra.listTicketsAdmin);
router.get('/tickets/:id', validate({ params: v.idParam }), extra.getTicketAdmin);
router.post('/tickets/:id/reply', validate({ params: v.idParam, body: v.ticketMessageBody }), extra.replyTicketAdmin);
router.patch('/tickets/:id', validate({ params: v.idParam, body: v.ticketStatusBody }), extra.setTicketStatus);

router.get('/stock-alerts', validate({ query: v.pagination }), extra.listStockAlerts);
router.patch('/stock-alerts/:id', validate({ params: v.idParam, body: v.stockAlertUpdateBody }), extra.updateStockAlert);
router.delete('/stock-alerts/:id', validate({ params: v.idParam }), extra.deleteStockAlert);

router.get('/riders', validate({ query: v.adminRidersQuery }), extra.listRidersAdmin);
router.patch('/riders/:id/pause', validate({ params: v.idParam, body: v.riderPauseBody }), extra.setRiderPaused);
router.patch('/riders/:id/long-distance', validate({ params: v.idParam, body: v.riderLongDistanceBody }), extra.setRiderLongDistance);
router.get('/warehouse-applications', validate({ query: v.warehouseApplicationsQuery }), seller.adminListWarehouseApplications);
router.post('/warehouse-applications/:id/approve', validate({ params: v.idParam }), seller.adminApproveWarehouse);
router.post('/warehouse-applications/:id/reject', validate({ params: v.idParam, body: v.warehouseRejectBody }), seller.adminRejectWarehouse);

/* Service providers: approval gate (same pattern as warehouses) */
router.get('/providers', validate({ query: v.providersQuery }), provider.adminListProviders);
router.post('/providers', validate({ body: v.adminProviderBody }), provider.adminCreateProvider);
router.patch('/providers/:id', validate({ params: v.idParam, body: v.adminProviderUpdateBody }), provider.adminUpdateProvider);
router.delete('/providers/:id', validate({ params: v.idParam }), provider.adminDeleteProvider);
router.post('/providers/:id/approve', validate({ params: v.idParam }), provider.adminApproveProvider);
router.post('/providers/:id/reject', validate({ params: v.idParam, body: v.providerRejectBody }), provider.adminRejectProvider);
/* Service categories shown on the public Services page */
/* Provider money: commission dues and withdrawals (Payouts permission) */
router.get('/provider-payouts/dues', validate({ query: v.providerDuesQuery }), providerWallet.adminDues);
router.post('/provider-payouts/dues/:id/mark', validate({ params: v.idParam, body: v.markDuesPaymentBody }), providerWallet.adminMarkDuesPayment);
router.post('/provider-payouts/providers/:id/collect', validate({ params: v.idParam, body: v.collectDuesBody }), providerWallet.adminCollectDues);
router.get('/provider-payouts/providers/:id', validate({ params: v.idParam }), providerWallet.adminProviderWallet);
router.get('/provider-payouts/withdrawals', validate({ query: v.withdrawalsQuery }), providerWallet.adminListWithdrawals);
router.post('/provider-payouts/withdrawals/:id/mark', validate({ params: v.idParam, body: v.markWithdrawalBody }), providerWallet.adminMarkWithdrawal);
router.post('/provider-payouts/withdrawals/:id/pay', validate({ params: v.idParam }), providerWallet.adminPayWithdrawal);

router.get('/service-categories', provider.adminListCategories);
router.post('/service-categories', validate({ body: v.serviceCategoryBody }), provider.adminCreateCategory);
router.patch('/service-categories/:id', validate({ params: v.idParam, body: v.serviceCategoryUpdateBody }), provider.adminUpdateCategory);
router.delete('/service-categories/:id', validate({ params: v.idParam }), provider.adminDeleteCategory);
/* Customer wallets and deposits (customers and providers) */
router.get('/wallets', validate({ query: v.adminWalletsQuery }), walletCtl.adminWallets);
router.get('/wallets/customers/:id', validate({ params: v.idParam }), walletCtl.adminCustomerWallet);
router.post('/wallets/customers/:id/adjust', superAdminOnly, validate({ params: v.idParam, body: v.adminWalletAdjustBody }), walletCtl.adminAdjustWallet);

/* All service bookings across the platform */
router.get('/service-bookings', validate({ query: v.bookingsQuery }), provider.adminListBookings);
router.get('/sellers', validate({ query: v.adminSellersQuery }), seller.adminListSellers);
router.post('/sellers', validate({ body: v.adminSellerBody }), seller.adminCreateSeller);
router.patch('/sellers/:id/warehouses', validate({ params: v.idParam, body: v.sellerWarehousesBody }), seller.adminSetSellerWarehouses);
router.delete('/sellers/:id/profile', validate({ params: v.idParam }), seller.adminClearSellerProfile);
router.patch('/sellers/:id/active', validate({ params: v.idParam, body: v.activeBody }), seller.adminSetSellerActive);
router.get('/enquiries', validate({ query: v.adminEnquiriesQuery }), extra.listEnquiries);
router.delete('/enquiries/:id', validate({ params: v.idParam }), extra.deleteEnquiry);
router.get('/service-requests', validate({ query: v.adminServiceRequestsQuery }), serviceReq.adminListServiceRequests);
router.get('/service-requests/:id', validate({ params: v.idParam }), serviceReq.adminGetServiceRequest);
router.patch('/service-requests/:id', validate({ params: v.idParam, body: v.adminServiceRequestUpdateBody }), serviceReq.adminUpdateServiceRequest);
router.post('/service-requests/:id/contact', validate({ params: v.idParam, body: v.adminServiceRequestContactBody }), serviceReq.adminLogServiceRequestContact);
router.delete('/service-requests/:id', validate({ params: v.idParam }), serviceReq.adminDeleteServiceRequest);
router.post('/riders/:id/settle-cod', validate({ params: v.idParam }), extra.settleRiderCod);
router.get('/riders/:id/profile', validate({ params: v.idParam }), extra.getRiderProfileAdmin);
router.get('/withdrawals', validate({ query: v.withdrawalsQuery }), extra.listWithdrawals);
router.post('/withdrawals/:id/mark', validate({ params: v.idParam, body: v.markWithdrawalBody }), extra.markWithdrawal);
router.post('/withdrawals/:id/pay', validate({ params: v.idParam }), extra.payWithdrawalAdmin);
router.get('/seller-withdrawals', validate({ query: v.withdrawalsQuery }), extra.listSellerWithdrawals);
router.post('/seller-withdrawals/:id/mark', validate({ params: v.idParam, body: v.markWithdrawalBody }), extra.markSellerWithdrawal);
router.post('/seller-withdrawals/:id/pay', validate({ params: v.idParam }), extra.paySellerWithdrawalAdmin);
router.get('/dues-payments', dues.adminDuesPayments);
router.get('/manual-payment/config', manualPay.getConfig);
router.put('/manual-payment/config', validate({ body: v.manualPaymentConfigBody }), manualPay.putConfig);
router.get('/manual-payments', validate({ query: v.manualPaymentsQuery }), manualPay.list);
router.post('/manual-payments/:id/confirm', validate({ params: v.idParam, body: v.manualDecisionBody }), manualPay.confirm);
router.post('/manual-payments/:id/reject', validate({ params: v.idParam, body: v.manualDecisionBody }), manualPay.reject);
router.post('/cash-submits/:id/confirm', validate({ params: v.idParam }), extra.confirmCashSubmit);
router.post('/riders/:id/bonus', validate({ params: v.idParam, body: v.walletAdjustBody }), extra.adjustRiderWallet);

router.get('/alerts', extra.listAdminAlerts);
router.post('/alerts/read', extra.readAdminAlerts);

router.get('/coupons', validate({ query: v.adminCouponsQuery }), admin.listCouponsAdmin);
router.post('/coupons', validate({ body: v.adminCouponBody }), admin.createCoupon);
router.patch('/coupons/:id', validate({ params: v.idParam, body: v.adminCouponUpdateBody }), admin.updateCoupon);
router.delete('/coupons/:id', validate({ params: v.idParam }), admin.deleteCoupon);

export default router;
