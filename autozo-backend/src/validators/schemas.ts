import { z } from 'zod';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

/** Indian mobile number. Accepts +91 / 91 prefix, spaces and dashes; stores 10 digits. */
export const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, '').replace(/^(\+91|91)(?=\d{10}$)/, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'));

const password = z.string().min(6, 'Password must be at least 6 characters').max(72);
const boolFromQuery = z.enum(['true', 'false']).transform((v) => v === 'true');

/* ---------- common ---------- */
export const idParam = z.object({ id: objectId });
export const pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/* ---------- auth ---------- */
export const registerBody = z.object({
  name: z.string().trim().min(2).max(80),
  phone,
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email()
    .optional()
    .or(z.literal('').transform(() => undefined)),
  password,
  /** Firebase ID token proving the phone number (sent once the OTP step is on). */
  firebaseIdToken: z.string().min(20).max(4000).optional(),
  /** Someone's share code; a wrong one never blocks the signup. */
  referralCode: z.string().max(40).optional(),
});

export const loginBody = z.object({
  identifier: z.string().trim().min(3), // phone or email
  password: z.string().min(1),
  firebaseIdToken: z.string().min(20).max(4000).optional(),
});

export const resetPasswordBody = z.object({
  phone,
  newPassword: password,
  firebaseIdToken: z.string().min(20).max(4000),
  role: z.enum(['customer', 'rider']).default('customer'),
});

export const deviceBody = z.object({
  token: z.string().min(20).max(4000),
  platform: z.enum(['web', 'android', 'ios']).default('android'),
  app: z.enum(['customer', 'rider', 'warehouse', 'web', 'provider']).default('customer'),
});
export const deviceDeleteBody = z.object({ token: z.string().min(20).max(4000) });

export const refreshBody = z.object({ refreshToken: z.string().min(10) });

export const changePasswordBody = z.object({
  currentPassword: z.string().min(1),
  newPassword: password,
});

export const deleteAccountBody = z.object({ password: z.string().min(1) });

/* ---------- profile / addresses ---------- */
export const updateProfileBody = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().toLowerCase().email(),
    avatar: z.string().url(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

const addressFields = {
  label: z.enum(['home', 'work', 'other']).default('home'),
  name: z.string().trim().min(2).max(80),
  phone,
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional(),
  landmark: z.string().trim().max(100).optional(),
  city: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Pincode must be 6 digits'),
  location: z
    .object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
    .optional(),
  isDefault: z.boolean().optional(),
};
export const addressBody = z.object(addressFields);
export const addressUpdateBody = z
  .object(addressFields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export const addressIdParam = z.object({ addressId: objectId });
export const productIdParam = z.object({ productId: objectId });

/* ---------- catalog ---------- */
export const geoQuery = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});

export const homeQuery = geoQuery.refine((v) => (v.lat === undefined) === (v.lng === undefined), {
  message: 'Send both lat and lng, or neither',
});

export const coverageQuery = z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) });

export const categoriesQuery = z.object({
  parent: objectId.optional(),
  level: z.coerce.number().int().min(1).max(3).optional(),
  all: boolFromQuery.optional(), // all=true -> flat list of every level
});

export const shopsQuery = pagination
  .merge(geoQuery)
  .extend({
    radiusKm: z.coerce.number().min(1).max(100).default(10),
    q: z.string().trim().max(60).optional(),
    isOpen: boolFromQuery.optional(),
  })
  .refine((v) => (v.lat === undefined) === (v.lng === undefined), {
    message: 'Send both lat and lng, or neither',
  });

export const PRODUCT_SORTS = ['relevance', 'newest', 'price_asc', 'price_desc', 'popular', 'rating', 'name'] as const;

export const productsQuery = pagination.extend({
  q: z.string().trim().max(60).optional(),
  category: z.string().trim().optional(), // id or slug
  shop: z.string().trim().optional(), // id or slug
  brand: z.string().trim().max(60).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  inStock: boolFromQuery.optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  minDiscount: z.coerce.number().min(0).max(100).optional(),
  foodType: z.enum(['veg', 'nonveg']).optional(),
  sort: z.enum(PRODUCT_SORTS).default('relevance'),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});

export const suggestQuery = z.object({
  q: z.string().trim().min(1).max(60),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});

export const serviceQuoteQuery = z.object({ km: z.coerce.number().positive().max(2000) });
export const idOrSlugParam = z.object({ idOrSlug: z.string().trim().min(1).max(120) });

/* ---------- reviews ---------- */
export const reviewBody = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
});

/* ---------- cart ---------- */
export const addCartItemBody = z.object({
  productId: objectId,
  quantity: z.number().int().min(1).max(20).default(1),
});
export const updateCartItemBody = z.object({ quantity: z.number().int().min(0).max(20) });

/* ---------- orders ---------- */
export const placeOrderBody = z.object({
  addressId: objectId,
  paymentMethod: z.enum(['cod', 'online', 'wallet']).default('cod'),
  note: z.string().trim().max(300).optional(),
  slot: z.enum(['instant', 'twoHour', 'nextDay']).default('instant'),
});

export const socialLoginBody = z.object({ accessToken: z.string().min(10).max(4000) });

export const confirmPaymentBody = z.object({
  razorpay_order_id: z.string().min(5).max(80),
  razorpay_payment_id: z.string().min(5).max(80),
  razorpay_signature: z.string().min(10).max(200),
});

export const ordersQuery = pagination.extend({
  status: z
    .enum(['placed', 'accepted', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'cancelled', 'rejected'])
    .optional(),
  active: boolFromQuery.optional(), // active=true -> only in-progress orders
});

export const cancelOrderBody = z.object({ reason: z.string().trim().max(200).optional() });
export const riderOrdersQuery = pagination.extend({
  status: z.enum(['ready_for_pickup', 'out_for_delivery', 'delivered']).optional(),
});

export const walletAccountBody = z.object({
  upi: z.string().trim().max(80).optional().or(z.literal('')),
  bankHolder: z.string().trim().max(80).optional().or(z.literal('')),
  bankNumber: z.string().trim().max(30).optional().or(z.literal('')),
  bankIfsc: z.string().trim().toUpperCase().max(15).optional().or(z.literal('')),
});
export const withdrawBody = z.object({ amount: z.coerce.number().positive().max(1_000_000), method: z.enum(['upi', 'bank']) });
export const cashSubmitBody = z.object({ amount: z.coerce.number().min(0).max(1_000_000).optional(), note: z.string().trim().max(200).optional() });
export const walletTxnsQuery = pagination.extend({ kind: z.enum(['earning', 'bonus', 'adjustment', 'withdrawal', 'cash_submit']).optional() });
export const withdrawalsQuery = pagination.extend({ status: z.enum(['pending', 'paid', 'rejected', 'all']).optional() });
export const markWithdrawalBody = z.object({ status: z.enum(['paid', 'rejected']), reference: z.string().trim().max(120).optional() });
export const walletAdjustBody = z.object({ amount: z.coerce.number().positive().max(1_000_000), note: z.string().trim().max(200).optional() });
export const riderLocationBody = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const riderDeliveryBody = z.object({ otp: z.string().trim().regex(/^\d{4}$/, 'Enter the 4-digit delivery OTP') });

/* ---------- admin ---------- */
export const adminLoginBody = z.object({
  identifier: z.string().trim().min(3),
  password: z.string().min(1),
});

/** A GST rate (%), or null to go back to the shop-wide default. */
const gstRateField = z.preprocess((v) => (v === '' ? undefined : v), z.union([z.null(), z.coerce.number().min(0).max(28)]).optional());

const paymentModeField = z.enum(['both', 'cod', 'online']);

const geoPoint = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });

export const adminProductBody = z.object({
  shop: objectId,
  shops: z.array(objectId).min(1).max(50).optional(),
  category: objectId,
  name: z.string().trim().min(2).max(150),
  brand: z.string().trim().max(60).optional(),
  description: z.string().trim().max(2000).optional(),
  images: z.array(z.string().url()).max(10).default([]),
  video: z.string().trim().url('The video must be a full link').max(500).optional().or(z.literal('')),
  icon: z.string().trim().max(80).optional(),
  price: z.number().min(0),
  mrp: z.number().min(0),
  unit: z.string().trim().min(1).max(30).default('1 pc'),
  stock: z.number().int().min(0).default(0),
  attributes: z.array(z.string().trim().max(40)).max(10).default([]),
  foodType: z.enum(['veg', 'nonveg', '']).default(''),
  tags: z.array(z.string().trim().max(40)).max(10).default([]),
  hsn: z.string().trim().max(10).optional().or(z.literal('')),
  gstRate: gstRateField,
  paymentMode: paymentModeField.default('both'),
  isActive: z.boolean().default(true),
  ratingLabel: z.string().trim().max(20).optional(),
  variantGroup: z.string().trim().max(60).optional(),
  variantLabel: z.string().trim().max(30).optional(),
  nameHi: z.string().trim().max(150).optional(),
  /** Hidden cart-points value (0-50) for this size; never shown to customers. */
  points: z.coerce.number().int().min(0).max(50).optional(),
  /** Admin-only ordering; lower comes first. Empty = alphabetical. */
  sortCode: z.preprocess((v) => (v === null || v === '' ? 1_000_000 : v), z.coerce.number().int().min(0).max(1_000_000)).optional(),
  /** Home-screen rows (Standard categories) this product is shown in. */
  standardCategories: z.array(objectId).max(10).optional(),
});
export const adminProductUpdateBody = adminProductBody.partial();

export const adminProductGroupBody = z.object({
  ids: z.array(objectId).min(1).max(50),
  patch: adminProductBody.omit({ shop: true, shops: true }).partial(),
});

export const adminProductsQuery = pagination.extend({
  q: z.string().trim().max(60).optional(),
  category: objectId.optional(),
  shop: objectId.optional(),
  isActive: boolFromQuery.optional(),
});

export const adminCategoryBody = z.object({
  name: z.string().trim().min(1).max(80),
  nameHi: z.string().trim().max(80).optional(),
  parent: objectId.nullable().default(null),
  level: z.coerce.number().int().min(1).max(3),
  icon: z.string().trim().max(80).optional(),
  image: z.string().trim().max(300).optional(),
  tint: z.string().trim().max(20).optional(),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});
export const adminCategoryUpdateBody = z
  .object({
    name: z.string().trim().min(1).max(80),
    nameHi: z.string().trim().max(80),
    parent: objectId.nullable(),
    icon: z.string().trim().max(80),
    image: z.string().trim().max(300),
    tint: z.string().trim().max(20),
    sortOrder: z.coerce.number().int(),
    isActive: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const adminShopBody = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000).optional(),
  logo: z.string().trim().max(300).optional(),
  banner: z.string().trim().max(300).optional(),
  phone: z.string().trim().max(20).optional(),
  address: z.object({
    line1: z.string().trim().max(200).optional(),
    city: z.string().trim().max(60).optional(),
    state: z.string().trim().max(60).optional(),
    pincode: z.string().trim().max(10).optional(),
  }).default({}),
  location: geoPoint.default({ lat: 24.7, lng: 83.07 }), // Robertsganj, Sonbhadra
  isOpen: z.boolean().default(true),
  isActive: z.boolean().default(true),
  deliveryRadiusKm: z.number().finite().min(1).default(10),
  minOrderAmount: z.number().min(0).default(0),
  deliveryFee: z.number().min(0).default(30),
  gstin: z.string().trim().toUpperCase().max(15).optional().or(z.literal('')),
});
export const adminShopUpdateBody = adminShopBody.partial();

export const adminOrderStatusBody = z.object({
  status: z.enum(['placed', 'accepted', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'cancelled', 'rejected']),
  note: z.string().trim().max(300).optional(),
});

export const adminOrdersQuery = pagination.extend({
  rider: z.string().trim().max(60).optional(),
  status: z
    .enum(['placed', 'accepted', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'cancelled', 'rejected'])
    .optional(),
  q: z.string().trim().max(60).optional(),
});

export const adminUsersQuery = pagination.extend({
  role: z.enum(['customer', 'rider', 'shop', 'admin']).optional(),
  q: z.string().trim().max(60).optional(),
});

export const adminUserUpdateBody = z
  .object({
    isActive: z.boolean(),
    role: z.enum(['customer', 'rider', 'shop', 'admin']),
    warehouse: objectId.nullable(),
    warehouses: z.array(objectId).min(1, 'Choose at least one warehouse').max(30),
    name: z.string().trim().min(2).max(80),
    phone,
    email: z.string().trim().toLowerCase().email().or(z.literal('')),
    /** A new password the admin sets for the person (they are signed out everywhere). */
    password: z.string().min(6, 'Password must be at least 6 characters').max(72),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const adminRiderBody = z
  .object({
    name: z.string().trim().min(2).max(80),
    phone,
    email: z.string().trim().toLowerCase().email().optional().or(z.literal('').transform(() => undefined)),
    password: password,
    /** One or more warehouses the rider delivers for (`warehouse` still works for old clients). */
    warehouses: z.array(objectId).min(1, 'Choose at least one warehouse').max(30).optional(),
    warehouse: objectId.optional(),
  })
  .refine((v) => (v.warehouses?.length ?? 0) > 0 || !!v.warehouse, { message: 'Choose at least one warehouse', path: ['warehouses'] });

/* ---------- admin: banners ---------- */

// Same list as BANNER_PLACEMENTS in models/Banner.ts.
const bannerPlacement = z.enum(['top', 'between', 'middle', 'category']);

export const adminBannerBody = z.object({
  title: z.string().trim().max(80).optional(),
  subtitle: z.string().trim().max(140).optional(),
  cta: z.string().trim().max(30).optional(),
  image: z.string().trim().min(1, 'Upload a banner image').max(300),
  category: objectId.nullable().default(null),
  placement: bannerPlacement.default('top'),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
}).refine((v) => v.placement !== 'category' || !!v.category, { message: 'Choose the category page this banner shows on', path: ['category'] });
export const adminBannerUpdateBody = z
  .object({
    title: z.string().trim().max(80),
    subtitle: z.string().trim().max(140),
    cta: z.string().trim().max(30),
    image: z.string().trim().min(1).max(300),
    category: objectId.nullable(),
    placement: bannerPlacement,
    sortOrder: z.coerce.number().int(),
    isActive: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

/* ---------- admin: coupons & account ---------- */

export const adminCouponBody = z.object({
  code: z.string().trim().min(3).max(24).transform((s) => s.toUpperCase()),
  description: z.string().trim().max(200).optional(),
  discountType: z.enum(['percent', 'flat']).default('percent'),
  value: z.coerce.number().min(0),
  maxDiscount: z.coerce.number().min(0).default(0),
  minOrderAmount: z.coerce.number().min(0).default(0),
  startsAt: z.coerce.date().nullable().optional(),
  expiresAt: z.coerce.date().nullable().optional(),
  usageLimit: z.coerce.number().int().min(0).default(0),
  perUserLimit: z.coerce.number().int().min(0).default(1),
  shops: z.array(objectId).default([]),
  isActive: z.boolean().default(true),
});
export const adminCouponUpdateBody = adminCouponBody.partial().refine(
  (v) => Object.keys(v).length > 0,
  'Nothing to update',
);

export const adminCouponsQuery = pagination.extend({
  q: z.string().trim().max(40).optional(),
  isActive: z.coerce.boolean().optional(),
});

export const adminStatsQuery = z.object({
  days: z.coerce.number().int().min(7).max(90).optional(),
});

export const adminProfileBody = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(120),
    phone: z.string().trim().min(10).max(15),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const adminPasswordBody = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(72),
});

/* ---------- settings, notices, care chat, stock alerts, riders ---------- */

/** A #RRGGBB colour, or '' to clear it (back to the built-in colour). */
const themeColor = z.union([z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a colour like #0E8A3E'), z.literal('')]);
export const adminSettingsBody = z
  .object({
    theme: z.object({ brand: themeColor, accent: themeColor, darkBrand: themeColor }).partial(),
    festival: z
      .object({
        enabled: z.boolean(),
        name: z.string().trim().min(1).max(30),
        banner: z.string().trim().max(300),
        sections: z.array(z.object({ title: z.string().trim().max(60), category: objectId })).max(20),
      })
      .partial(),
    sixDay: z.object({ days: z.coerce.number().int().min(1).max(60), categories: z.array(objectId).max(100) }).partial(),
    cod: z.object({ disabledCategories: z.array(objectId).max(100), message: z.string().trim().max(300) }).partial(),
    riderCodLimit: z.coerce.number().min(0).max(1_000_000),
    riderPay: z
      .object({
        enabled: z.boolean(),
        baseFare: z.coerce.number().min(0).max(10_000),
        slabs: z.array(z.object({ maxKm: z.coerce.number().min(0).max(500), pay: z.coerce.number().min(0).max(100_000) })).max(20),
        perKmBeyond: z.coerce.number().min(0).max(10_000),
        minPerOrder: z.coerce.number().min(0).max(100_000),
        minWithdraw: z.coerce.number().min(0).max(100_000),
      })
      .partial(),
    sellerPay: z
      .object({
        commissionPct: z.coerce.number().min(0).max(100),
        minWithdraw: z.coerce.number().min(0).max(1_000_000),
      })
      .partial(),
    providerPay: z
      .object({
        commissionPct: z.coerce.number().min(0).max(100),
        minWithdraw: z.coerce.number().min(0).max(1_000_000),
        dueLimit: z.coerce.number().min(0).max(1_000_000),
      })
      .partial(),
    appLinks: z
      .object({ android: z.string().trim().max(500), ios: z.string().trim().max(500), rider: z.string().trim().max(500), warehouse: z.string().trim().max(500) })
      .partial(),
    gst: z.object({ defaultRate: z.coerce.number().min(0).max(28), deliveryRate: z.coerce.number().min(0).max(28), homeState: z.string().trim().max(60) }).partial(),
    company: z
      .object({
        name: z.string().trim().max(80), tagline: z.string().trim().max(120), address: z.string().trim().max(300), phone: z.string().trim().max(30),
        email: z.string().trim().max(120), website: z.string().trim().max(200), gstin: z.string().trim().max(20), fssai: z.string().trim().max(20),
        logo: z.string().trim().max(500), signature: z.string().trim().max(500), seal: z.string().trim().max(500),
        signatoryName: z.string().trim().max(80), signatoryTitle: z.string().trim().max(80), declaration: z.string().trim().max(600), footerNote: z.string().trim().max(300),
      })
      .partial(),
    socialOther: z.array(z.object({ label: z.string().trim().min(1).max(30), url: z.string().trim().max(300).refine((u) => /^https?:\/\//i.test(u), 'Enter the full link, starting with https://') })).max(12),
    socialLinks: z
      .object(Object.fromEntries(['facebook', 'instagram', 'youtube', 'whatsapp', 'x', 'telegram', 'linkedin'].map((k) => [k, z.string().trim().max(300).refine((u) => u === '' || /^https?:\/\//i.test(u), 'Enter the full link, starting with https://')])) as Record<'facebook' | 'instagram' | 'youtube' | 'whatsapp' | 'x' | 'telegram' | 'linkedin', z.ZodEffects<z.ZodString, string, string>>)
      .partial(),
    imageMaxKb: z.coerce.number().int().min(20).max(5000),
    supportPhone: z.string().trim().max(20),
    deliverySlots: z
      .array(z.object({ key: z.enum(['instant', 'twoHour', 'nextDay']), label: z.string().trim().min(1).max(30), enabled: z.boolean() }))
      .max(3),
    twoHourCharge: z.object({ enabled: z.boolean(), amount: z.coerce.number().min(0).max(1000) }).partial(),
    pricing: z
      .object({
        handlingFee: z.coerce.number().min(0).max(500),
        bands: z
          .array(
            z.object({
              upToKm: z.coerce.number().min(1).max(500),
              minOrder: z.coerce.number().min(0).max(100000),
              freeAbove: z.coerce.number().min(0).max(100000),
              fee: z.coerce.number().min(0).max(1000),
              nextDay: z.boolean().default(false),
              redOrder: z.boolean().default(false),
            }),
          )
          .max(10),
        beyondDays: z.coerce.number().int().min(1).max(30),
        beyondMinOrder: z.coerce.number().min(0).max(100000),
        standard: z
          .object({
            enabled: z.boolean(),
            fee: z.coerce.number().min(0).max(5000),
            maxKm: z.coerce.number().min(1).max(500),
            minOrder: z.coerce.number().min(0).max(100000),
          })
          .partial(),
      })
      .partial(),
    filters: z
      .array(
        z.object({
          key: z.string().trim().min(1).max(30),
          label: z.string().trim().min(1).max(30),
          kind: z.enum(['brand', 'price', 'discount', 'rating', 'diet', 'stock']),
          enabled: z.boolean(),
        }),
      )
      .max(20),
    priceSortEnabled: z.boolean(),
    googleReviewUrl: z.string().trim().max(500),
    cartPoints: z
      .object({ enabled: z.boolean(), target: z.coerce.number().int().min(1).max(5000), suggestions: z.array(objectId).max(60) })
      .partial(),
  })
  .partial();

export const noticeBody = z.object({ message: z.string().trim().min(1).max(500) });

const indianPhone = z
  .string()
  .trim()
  .transform((s) => s.replace(/[\s-]/g, '').replace(/^(\+91|91)(?=\d{10}$)/, ''))
  .refine((s) => /^[6-9]\d{9}$/.test(s), 'Enter a valid 10-digit mobile number');

export const notifyMeBody = z.object({ phone: indianPhone });
export const ticketBody = z.object({ query: z.string().trim().min(3).max(1000), phone: indianPhone });
export const ticketMessageBody = z.object({ text: z.string().trim().min(1).max(1000) });
export const ticketStatusBody = z.object({ status: z.enum(['open', 'closed']) });
export const adminTicketsQuery = pagination.extend({ status: z.enum(['open', 'closed']).optional() });
export const stockAlertUpdateBody = z.object({ notified: z.boolean() });
export const adminRidersQuery = z.object({ q: z.string().trim().max(60).optional(), online: boolFromQuery.optional() });
export const riderPauseBody = z.object({ paused: z.boolean() });

/* ---------- enquiry forms ---------- */
export const ENQUIRY_KINDS = ['city_manager', 'invest', 'delivery_partner', 'seller', 'advertise', 'complaint'] as const;
export const enquiryBody = z.object({
  kind: z.enum(ENQUIRY_KINDS),
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(120),
  mobile: indianPhone,
  otherPhone: z.string().trim().max(20).optional(),
  reason: z.string().trim().min(3).max(2000),
});
export const adminEnquiriesQuery = pagination.extend({ kind: z.enum(ENQUIRY_KINDS).optional() });

/* ---------- "Request a service" ---------- */
export const SERVICE_REQUEST_STATUSES = ['new', 'contacted', 'in_progress', 'completed', 'cancelled'] as const;
const optionalText = (max: number) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), z.string().trim().max(max).optional());
export const serviceRequestBody = z.object({
  fullName: z.string().trim().min(2).max(100),
  mobile: indianPhone,
  email: z.string().trim().toLowerCase().email().max(120),
  otherPhone: optionalText(20),
  category: z.preprocess((v) => (v === '' || v === 'other' ? undefined : v), objectId.optional()),
  serviceName: z.string().trim().min(2).max(120),
  details: z.string().trim().min(5).max(3000),
  address: optionalText(300),
  city: z.string().trim().min(2).max(80),
  pincode: z.preprocess((v) => (v === '' ? undefined : v), z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit pincode').optional()),
  preferredDate: z.preprocess((v) => (v === '' ? undefined : v), z.coerce.date().optional()),
  preferredTime: optionalText(40),
  budget: z.preprocess((v) => (v === '' || v === null ? undefined : v), z.coerce.number().min(0).max(10_000_000).optional()),
  contactBy: z.enum(['call', 'whatsapp', 'email']).default('call'),
});
export const serviceRequestTrackQuery = z.object({
  number: z.string().trim().min(4).max(30),
  mobile: indianPhone,
});
export const adminServiceRequestsQuery = pagination.extend({
  status: z.enum(SERVICE_REQUEST_STATUSES).optional(),
  q: z.string().trim().max(80).optional(),
});
export const adminServiceRequestUpdateBody = z
  .object({
    status: z.enum(SERVICE_REQUEST_STATUSES).optional(),
    note: z.string().trim().max(1000).optional(),
    customerNote: z.string().trim().max(1000).optional(),
    adminNote: z.string().trim().max(3000).optional(),
    quotedPrice: z.number().min(0).max(10_000_000).nullable().optional(),
    assignedTo: z.string().trim().max(120).optional(),
  })
  .refine((b) => Object.keys(b).length > 0, 'Nothing to update');
export const adminServiceRequestContactBody = z.object({ via: z.enum(['call', 'whatsapp', 'email']) });
export const riderLongDistanceBody = z.object({ longDistance: z.boolean() });
export const quoteQuery = z.object({
  addressId: z.string().trim().optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  slot: z.enum(['instant', 'twoHour', 'nextDay']).default('instant'),
  paymentMethod: z.enum(['cod', 'online', 'wallet']).default('cod'),
});

/* ---------- sellers ---------- */
export const sellerProfileBody = z.object({
  firm: z.string().trim().min(2).max(120),
  address: z.string().trim().min(5).max(300),
  mobile: indianPhone,
  aadhaar: z.string().trim().regex(/^\d{12}$/, 'Aadhaar must be 12 digits').optional().or(z.literal('').transform(() => undefined)),
  pan: z.string().trim().toUpperCase().regex(/^[A-Z]{5}\d{4}[A-Z]$/, 'Enter a valid PAN').optional().or(z.literal('').transform(() => undefined)),
  bankName: z.string().trim().min(2).max(80),
  accountNumber: z.string().trim().regex(/^\d{6,20}$/, 'Enter a valid account number'),
  accountType: z.enum(['current', 'savings']),
  ifsc: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Enter a valid IFSC code'),
});
export const sellerProductBody = z.object({
  category: objectId,
  warehouse: objectId.optional(),
  name: z.string().trim().min(2).max(150),
  nameHi: z.string().trim().max(150).optional(),
  brand: z.string().trim().max(60).optional(),
  description: z.string().trim().max(2000).optional(),
  images: z.array(z.string().url()).max(10).default([]),
  video: z.string().trim().url('The video must be a full link').max(500).optional().or(z.literal('')),
  price: z.number().min(0),
  mrp: z.number().min(0),
  unit: z.string().trim().min(1).max(30).default('1 pc'),
  stock: z.number().int().min(0).default(0),
  attributes: z.array(z.string().trim().max(40)).max(10).default([]),
  foodType: z.enum(['veg', 'nonveg', '']).default(''),
  tags: z.array(z.string().trim().max(40)).max(15).default([]),
  variantGroup: z.string().trim().max(60).optional(),
  variantLabel: z.string().trim().max(30).optional(),
  hsn: z.string().trim().max(10).optional().or(z.literal('')),
  gstRate: gstRateField,
  paymentMode: paymentModeField.default('both'),
});
export const sellerProductUpdateBody = z
  .object({
    stock: z.number().int().min(0),
    isActive: z.boolean(),
    price: z.number().min(0),
    mrp: z.number().min(0),
    name: z.string().trim().min(2).max(150),
    nameHi: z.string().trim().max(150),
    brand: z.string().trim().max(60),
    description: z.string().trim().max(2000),
    unit: z.string().trim().min(1).max(30),
    images: z.array(z.string().url()).max(10),
    video: z.string().trim().url('The video must be a full link').max(500).optional().or(z.literal('')),
    category: objectId,
    foodType: z.enum(['veg', 'nonveg', '']),
    attributes: z.array(z.string().trim().max(40)).max(10),
    tags: z.array(z.string().trim().max(40)).max(15),
    variantGroup: z.string().trim().max(60),
    variantLabel: z.string().trim().max(30),
    hsn: z.string().trim().max(10),
    gstRate: gstRateField,
    paymentMode: paymentModeField,
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export const adminSellerBody = z.object({
  name: z.string().trim().min(2).max(80),
  phone,
  email: z.string().trim().toLowerCase().email().optional().or(z.literal('').transform(() => undefined)),
  password: password,
  warehouses: z.array(objectId).min(1, 'Select at least one warehouse').max(50),
});
export const sellerWarehousesBody = z.object({ warehouses: z.array(objectId).min(1, 'Select at least one warehouse').max(50) });
export const assignRiderBody = z.object({ rider: objectId });
export const sellerOrderStatusBody = z.object({
  status: z.enum(['accepted', 'rejected', 'preparing', 'ready_for_pickup', 'cancelled']),
  note: z.string().trim().max(300).optional(),
});
export const sellerOrdersQuery = pagination.extend({
  q: z.string().trim().max(40).optional(),
  status: z.enum(['placed', 'accepted', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'delivered', 'cancelled', 'rejected']).optional(),
});
export const adminSellersQuery = pagination.extend({ q: z.string().trim().max(60).optional() });
export const activeBody = z.object({ isActive: z.boolean() });

export const warehouseLoginBody = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone,
  password: password.optional(),
  isActive: z.boolean().optional(),
});
export const sellerRiderBody = z.object({
  name: z.string().trim().min(2).max(80),
  phone,
  password: password,
  warehouse: objectId.optional(),
  warehouses: z.array(objectId).min(1).max(30).optional(),
});

export const standardCategoryBody = z.object({
  name: z.string().trim().min(2).max(60),
  nameHi: z.string().trim().max(60).optional(),
  position: z.enum(['top', 'bottom']).default('top'),
  sortOrder: z.coerce.number().int().min(0).max(100000).default(0),
  isActive: z.boolean().default(true),
});
export const standardCategoryUpdateBody = standardCategoryBody.partial();

/** Secrets are only changed when a new value is sent; `clear...` removes a saved one. */
export const integrationsBody = z.object({
  googleClientId: z.string().trim().max(300).optional(),
  facebookAppId: z.string().trim().max(100).optional(),
  facebookAppSecret: z.string().trim().max(200).optional(),
  clearFacebookSecret: z.boolean().optional(),
  razorpayKeyId: z.string().trim().max(100).optional(),
  razorpayKeySecret: z.string().trim().max(200).optional(),
  clearRazorpaySecret: z.boolean().optional(),
  razorpayEnabled: z.boolean().optional(),
  firebaseWeb: z
    .object({
      apiKey: z.string().trim().max(200).optional(),
      authDomain: z.string().trim().max(200).optional(),
      projectId: z.string().trim().max(100).optional(),
      appId: z.string().trim().max(200).optional(),
      messagingSenderId: z.string().trim().max(60).optional(),
      storageBucket: z.string().trim().max(200).optional(),
      vapidKey: z.string().trim().max(300).optional(),
    })
    .optional(),
  firebaseServiceAccount: z.string().trim().max(10000).optional(),
  clearFirebaseServiceAccount: z.boolean().optional(),
  firebaseOtpOnSignup: z.boolean().optional(),
  firebaseOtpOnLogin: z.boolean().optional(),
  firebasePushEnabled: z.boolean().optional(),
  shiprocketEmail: z.string().trim().max(200).optional(),
  shiprocketPassword: z.string().trim().max(200).optional(),
  clearShiprocketPassword: z.boolean().optional(),
  shiprocketPickupLocation: z.string().trim().max(120).optional(),
  shiprocketChannelId: z.string().trim().max(60).optional(),
  shiprocketEnabled: z.boolean().optional(),
  razorpayxAccountNumber: z.string().trim().max(40).optional(),
  razorpayxKeyId: z.string().trim().max(100).optional(),
  razorpayxKeySecret: z.string().trim().max(200).optional(),
  clearRazorpayxSecret: z.boolean().optional(),
  razorpayxEnabled: z.boolean().optional(),
  razorpayxAutoPayout: z.boolean().optional(),
});

/* ---------- warehouse self-registration ---------- */
export const warehouseRegisterBody = z.object({
  name: z.string().trim().min(2).max(80),
  phone: indianPhone,
  email: z.string().trim().toLowerCase().email().max(120).optional(),
  password,
  shopName: z.string().trim().min(2).max(100),
  line1: z.string().trim().min(5).max(200),
  city: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit PIN code'),
  location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
  gst: z.string().trim().max(20).optional(),
  note: z.string().trim().max(500).optional(),
});
export const warehouseApplicationsQuery = pagination.extend({ status: z.enum(['pending', 'approved', 'rejected']).optional() });
export const warehouseRejectBody = z.object({ reason: z.string().trim().min(3).max(300) });

/* ---------- warehouse panel ---------- */
export const sellerProductsQuery = pagination.extend({
  q: z.string().trim().max(60).optional(),
  status: z.enum(['live', 'off', 'out', 'low']).optional(),
  category: objectId.optional(),
});
export const sellerShopBody = z
  .object({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(500),
    phone: z.string().trim().max(20),
    logo: z.string().url().or(z.literal('')),
    banner: z.string().url().or(z.literal('')),
    isOpen: z.boolean(),
    deliveryRadiusKm: z.number().finite().min(0),
    minOrderAmount: z.number().min(0).max(100000),
    deliveryFee: z.number().min(0).max(5000),
    gstin: z.string().trim().toUpperCase().max(15),
    address: z.object({ line1: z.string().trim().max(200), city: z.string().trim().max(60), state: z.string().trim().max(60), pincode: z.string().trim().max(10) }).partial(),
    location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export const sellerCustomersQuery = pagination.extend({ q: z.string().trim().max(60).optional() });

/* ---------- gallery and videos ---------- */
import { videoInfo } from '../services/media.service';
const mediaBase = z.object({
  kind: z.enum(['photo', 'video']),
  title: z.string().trim().min(1, 'Add a title').max(100),
  caption: z.string().trim().max(300).optional(),
  url: z.string().trim().url('Paste a full link starting with https://').max(500),
  thumbnail: z.string().trim().url('The cover must be a full link').max(500).optional().or(z.literal('')),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});
export const mediaBody = mediaBase.refine((m) => m.kind !== 'video' || videoInfo(m.url) !== null, {
  path: ['url'],
  message: 'Paste a YouTube or Vimeo link, or a direct .mp4 / .webm file link',
});
export const mediaUpdateBody = mediaBase.partial().refine((m) => m.kind !== 'video' || !m.url || videoInfo(m.url) !== null, {
  path: ['url'],
  message: 'Paste a YouTube or Vimeo link, or a direct .mp4 / .webm file link',
});
export const mediaQuery = z.object({ kind: z.enum(['photo', 'video']).optional() });

/* ---------- bulk product upload ---------- */
export const bulkProductsBody = z.object({
  rows: z.array(z.record(z.unknown())).min(1, 'The file has no product rows').max(300, 'Upload at most 300 products at a time'),
  /** Check everything and report, but save nothing. */
  dryRun: z.boolean().optional(),
});

/* ---------- rider / warehouse plans ---------- */
const audience = z.enum(['rider', 'seller', 'provider']);
export const startPlanBody = z.object({ planId: objectId });
/** A blank value must not turn into 0 (the sea off Africa), so it is refused before it becomes a number. */
const coord = (limit: number) => z.string().trim().min(1).transform(Number).pipe(z.number().min(-limit).max(limit));
export const reverseGeoQuery = z.object({ lat: coord(90), lng: coord(180) });
export const payDuesOnlineBody = z.object({ amount: z.coerce.number().min(1).max(1_000_000).optional() });
export const planSwitchesBody = z.object({ rider: z.boolean().optional(), seller: z.boolean().optional(), provider: z.boolean().optional() });
export const planBody = z.object({
  audience,
  name: z.string().trim().min(2).max(60),
  price: z.coerce.number().min(1, 'Price must be at least ₹1').max(1_000_000),
  days: z.coerce.number().int().min(1).max(3650),
  description: z.string().trim().max(200).optional(),
  active: z.boolean().optional(),
  sort: z.coerce.number().int().min(0).max(1000).optional(),
});
export const planUpdateBody = planBody.omit({ audience: true }).partial();
export const subscribersQuery = pagination.extend({
  audience,
  status: z.enum(['active', 'expired', 'never']).optional(),
  q: z.string().trim().max(80).optional(),
});
export const grantDaysBody = z.object({ days: z.coerce.number().int().min(1).max(3650), note: z.string().trim().max(200).optional() });
export const planPaymentsQuery = pagination.extend({ audience: audience.optional(), user: objectId.optional() });

/* ---------- team: sub-admins & role-based access ---------- */
const permissionKey = z.string().trim().min(1).max(40);
export const adminAdminBody = z.object({
  name: z.string().trim().min(2).max(80),
  phone,
  email: z.string().trim().toLowerCase().email().optional().or(z.literal('').transform(() => undefined)),
  password,
  permissions: z.array(permissionKey).max(40).default([]),
});
export const adminAdminUpdateBody = z
  .object({
    name: z.string().trim().min(2).max(80),
    phone,
    email: z.string().trim().toLowerCase().email().or(z.literal('')),
    password: z.string().min(6, 'Password must be at least 6 characters').max(72),
    permissions: z.array(permissionKey).max(40),
    isActive: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

/* ---------- ads & campaigns ---------- */
// Same list as AD_PLACEMENTS in models/AdCampaign.ts.
const adPlacement = z.enum(['home_top', 'home_mid', 'home_bottom', 'category', 'sidebar']);
const httpUrl = z.string().trim().max(500).refine((u) => /^https?:\/\//i.test(u), 'Enter the full link, starting with https://');
export const adCampaignBody = z.object({
  advertiser: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(140),
  image: z.string().trim().min(1, 'Upload an ad image').max(500),
  targetUrl: httpUrl,
  placement: adPlacement.default('home_mid'),
  startAt: z.coerce.date().nullable().optional(),
  endAt: z.coerce.date().nullable().optional(),
  sortOrder: z.coerce.number().int().default(0),
  isActive: z.boolean().default(true),
});
export const adCampaignUpdateBody = adCampaignBody.partial().refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export const adminAdsQuery = pagination.extend({
  q: z.string().trim().max(60).optional(),
  placement: adPlacement.optional(),
  isActive: boolFromQuery.optional(),
});
export const publicAdsQuery = z.object({ placement: adPlacement.optional() });

/* ---------- content pages (CMS) ---------- */
const slug = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes only');
const pageBlock = z
  .object({
    type: z.enum(['heading', 'text', 'image']),
    text: z.string().trim().max(20000).optional(),
    image: z.string().trim().max(500).optional(),
    alt: z.string().trim().max(200).optional(),
  })
  .refine((b) => (b.type === 'image' ? !!b.image : !!b.text), { message: 'Each block needs its text or image' });
export const pageBody = z.object({
  slug,
  title: z.string().trim().min(1).max(140),
  blocks: z.array(pageBlock).max(200).default([]),
  metaDescription: z.string().trim().max(300).optional(),
  isPublished: z.boolean().default(true),
});
export const pageUpdateBody = z
  .object({
    slug,
    title: z.string().trim().min(1).max(140),
    blocks: z.array(pageBlock).max(200),
    metaDescription: z.string().trim().max(300),
    isPublished: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export const slugParam = z.object({ slug: z.string().trim().min(1).max(80) });

/* ============ Services vertical ============ */

const latLng = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24h)');
const availabilitySlot = z.object({
  day: z.enum(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']),
  open: hhmm,
  close: hhmm,
});

/* ---- provider auth ---- */
export const providerRegisterBody = z.object({
  name: z.string().trim().min(2).max(80),
  phone,
  email: z.string().trim().toLowerCase().email().optional(),
  password,
  firm: z.string().trim().min(2).max(120),
  category: z.string().trim().max(80).optional(),
  line1: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Pincode must be 6 digits'),
  location: latLng,
  about: z.string().trim().max(1000).optional(),
});

/* ---- provider service listings ---- */
const providerServiceShape = z.object({
  category: objectId,
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(4000).optional(),
  images: z.array(z.string().trim().max(500)).max(8).optional(),
  video: z.string().trim().max(500).optional(),
  price: z.number().min(0).max(10_000_000),
  mrp: z.number().min(0).max(10_000_000).optional(),
  priceUnit: z.enum(['fixed', 'hourly', 'visit', 'per_km']).default('fixed'),
  includedKm: z.number().min(0).max(1000).optional(),
  perKmRate: z.number().min(0).max(100000).optional(),
  durationMins: z.number().int().min(5).max(1440).default(60),
  availability: z.array(availabilitySlot).max(21).optional(),
  serviceRadiusKm: z.number().min(1).max(100).optional(),
  city: z.string().trim().max(60).optional(),
  tags: z.array(z.string().trim().max(40)).max(20).optional(),
  isActive: z.boolean().optional(),
});
export const providerServiceBody = providerServiceShape.refine(
  (v) => v.priceUnit !== 'per_km' || (v.perKmRate ?? 0) > 0,
  { message: 'Enter the price per km for a per-km service', path: ['perKmRate'] },
);
export const providerServiceUpdateBody = providerServiceShape
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

/** One radius (km from their own location) for everything a provider offers. */
export const providerRadiusBody = z.object({ serviceRadiusKm: z.number().min(1).max(100) });
export const providerAvailabilityBody = z.object({ available: z.boolean() });
export const providerBookingsQuery = pagination.extend({
  status: z.enum(['requested', 'accepted', 'on_the_way', 'in_progress', 'completed', 'cancelled', 'rejected', 'expired']).optional(),
});
export const providerBookingStatusBody = z.object({
  status: z.enum(['on_the_way', 'in_progress', 'completed']),
  /** Real trip length, confirmed on completion for a pay-after-service per-km booking. */
  distanceKm: z.number().gt(0).max(2000).optional(),
  // Accept "12 34", " 1234" or a number from any client; only the four digits matter.
  otp: z.preprocess(
    (v) => (v == null || v === '' ? undefined : String(v).replace(/\D/g, '')),
    z.string().regex(/^\d{4}$/, 'Enter the 4-digit completion OTP').optional(),
  ),
});
export const dispatchIdParam = z.object({ dispatchId: objectId });
export const providerTxnsQuery = pagination.extend({ kind: z.enum(['earning', 'commission', 'commission_paid', 'withdrawal', 'adjustment', 'deposit', 'purchase']).optional() });

/* ---------- wallet (customers and service providers) ---------- */
export const walletDepositBody = z.object({ amount: z.coerce.number().min(1).max(1_000_000) });
export const adminWalletsQuery = pagination.extend({ q: z.string().trim().max(80).optional() });
export const adminWalletAdjustBody = z.object({
  amount: z.coerce.number().min(-100_000).max(100_000).refine((n) => n !== 0, 'Enter an amount (use minus to take money back).'),
  note: z.string().trim().max(200).optional(),
});
export const providerPayDuesBody = z.object({
  method: z.enum(['wallet', 'cash', 'upi']),
  amount: z.coerce.number().positive().max(1_000_000).optional(),
  reference: z.string().trim().max(120).optional(),
  note: z.string().trim().max(200).optional(),
});
export const markDuesPaymentBody = z.object({ status: z.enum(['confirmed', 'rejected']), reference: z.string().trim().max(120).optional() });
export const collectDuesBody = z.object({ amount: z.coerce.number().positive().max(1_000_000).optional(), note: z.string().trim().max(200).optional() });
export const providerDuesQuery = z.object({ q: z.string().trim().max(80).optional() });

/* ---- admin: providers ---- */
export const providersQuery = pagination.extend({ status: z.enum(['pending', 'approved', 'rejected']).optional() });
export const providerRejectBody = z.object({ reason: z.string().trim().min(3).max(300) });
export const adminProviderUpdateBody = z
  .object({
    name: z.string().trim().min(2).max(80),
    phone,
    email: z.union([z.string().trim().toLowerCase().email(), z.literal('')]),
    password,
    isActive: z.boolean(),
    firm: z.string().trim().min(2).max(120),
    category: z.string().trim().max(80),
    line1: z.string().trim().max(200),
    city: z.string().trim().max(60),
    state: z.string().trim().max(60),
    pincode: z.union([z.string().trim().regex(/^\d{6}$/, 'Pincode must be 6 digits'), z.literal('')]),
    about: z.string().trim().max(1000),
    location: latLng,
    serviceRadiusKm: z.number().min(1).max(100),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export const adminProviderBody = z.object({
  name: z.string().trim().min(2).max(80),
  phone,
  email: z.string().trim().toLowerCase().email().optional(),
  password,
  firm: z.string().trim().min(2).max(120),
  category: z.string().trim().max(80).optional(),
  line1: z.string().trim().max(200).optional(),
  city: z.string().trim().max(60).optional(),
  state: z.string().trim().max(60).optional(),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Pincode must be 6 digits').optional(),
  location: latLng.optional(),
});

/* ---- admin: service categories ---- */
export const serviceCategoryBody = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional(),
  icon: z.string().trim().max(200).optional(),
  image: z.string().trim().max(500).optional(),
  isActive: z.boolean().optional(),
  sort: z.number().int().optional(),
});
export const serviceCategoryUpdateBody = serviceCategoryBody
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

/* ---- public + customer ---- */
export const servicesQuery = pagination.extend({
  category: z.string().trim().max(120).optional(),
  q: z.string().trim().max(80).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  maxKm: z.coerce.number().min(1).max(100).optional(),
});
export const createBookingBody = z.object({
  serviceId: objectId,
  scheduledAt: z.string().datetime().optional(),
  note: z.string().trim().max(500).optional(),
  /** Trip length for a per-km service (towing etc.); ignored for other prices. */
  distanceKm: z.number().gt(0).max(2000).optional(),
  paymentMethod: z.enum(['cod', 'online', 'wallet']).default('cod'),
  address: z.object({
    name: z.string().trim().min(2).max(80),
    phone,
    line1: z.string().trim().min(3).max(200),
    line2: z.string().trim().max(200).optional(),
    landmark: z.string().trim().max(100).optional(),
    city: z.string().trim().min(2).max(60),
    state: z.string().trim().min(2).max(60),
    pincode: z.string().trim().regex(/^\d{6}$/, 'Pincode must be 6 digits'),
    location: latLng.optional(),
  }),
});
export const bookingsQuery = pagination.extend({
  status: z.enum(['requested', 'accepted', 'on_the_way', 'in_progress', 'completed', 'cancelled', 'rejected', 'expired']).optional(),
});
export const cancelBookingBody = z.object({ reason: z.string().trim().max(300).optional() });
export const rateBookingBody = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().max(1000).optional() });

/* ---- manual payment (QR / UPI / bank) ---- */
const upiId = z.string().trim().regex(/^[a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9.-]{1,30}$/, 'Enter a valid UPI id like name@bank');
export const manualPaymentConfigBody = z.object({
  enabled: z.boolean(),
  payeeName: z.string().trim().max(80).optional(),
  upiId: z.union([upiId, z.literal('')]).optional(),
  qrImage: z.string().trim().max(500).optional(),
  bankHolder: z.string().trim().max(80).optional(),
  bankName: z.string().trim().max(80).optional(),
  bankNumber: z.union([z.string().trim().regex(/^\d{6,22}$/, 'Account number must be digits only'), z.literal('')]).optional(),
  bankIfsc: z.union([z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Enter a valid IFSC like SBIN0001234'), z.literal('')]).optional(),
  note: z.string().trim().max(300).optional(),
});
export const manualPaymentBody = z.object({
  purpose: z.enum(['rider_cash', 'provider_dues', 'subscription']),
  amount: z.coerce.number().positive().max(1_000_000),
  method: z.enum(['upi', 'bank', 'qr']),
  /** The transaction id (UTR) from the UPI app or the bank. */
  reference: z.string().trim().min(6, 'Enter the transaction id (at least 6 characters)').max(60),
  proof: z.string().trim().max(500).optional(),
  note: z.string().trim().max(200).optional(),
  planId: z.string().trim().optional(),
});
export const manualPaymentsQuery = pagination.extend({ status: z.enum(['pending', 'confirmed', 'rejected']).optional() });
export const manualDecisionBody = z.object({ note: z.string().trim().max(200).optional(), reason: z.string().trim().max(200).optional() }).optional();
