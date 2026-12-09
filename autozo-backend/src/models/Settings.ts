import { Schema, Types, model } from 'mongoose';

/**
 * One document of shop-wide switches the admin panel edits: the festival tab,
 * the "6 days delivery" aisles, aisles where cash on delivery is off, the
 * rider cash limit and the app download links.
 */
export interface ISettings {
  key: 'global';
  festival: {
    enabled: boolean;
    /** Menu label, e.g. "Rakhi", "Diwali" - changed per festival. */
    name: string;
    banner?: string;
    /** Rows on the festival page: a title and the aisle its products come from. */
    sections: { title: string; category: Types.ObjectId }[];
  };
  sixDay: {
    /** Delivery promise for these aisles, in days. */
    days: number;
    /** Sub categories (and everything under them) that ship in `days`. */
    categories: Types.ObjectId[];
  };
  cod: {
    /** Sub categories (and everything under them) where cash on delivery is off. */
    disabledCategories: Types.ObjectId[];
    message: string;
  };
  /** A rider is paused automatically once this much COD cash is unsettled. */
  riderCodLimit: number;
  /** How a rider earns per delivery, by distance. */
  riderPay: {
    enabled: boolean;
    /** Flat amount added to every delivery. */
    baseFare: number;
    /** Distance bands: a run up to `maxKm` pays `pay` (the base fare is added on top). First match wins, cheapest first. */
    slabs: { maxKm: number; pay: number }[];
    /** Each km beyond the last band pays this much. */
    perKmBeyond: number;
    /** A delivery never pays less than this (base + slab together). */
    minPerOrder: number;
    /** Smallest amount a rider may withdraw at once. */
    minWithdraw: number;
  };
  /** How much a seller earns: their item sales minus the super admin's commission. */
  sellerPay: {
    /** Commission the super admin keeps, as a percent of item sales (not delivery fee). */
    commissionPct: number;
    /** Smallest amount a seller may withdraw at once. */
    minWithdraw: number;
  };
  /** Service providers without a running plan pay a commission on each completed booking. */
  providerPay: {
    /** Percent of the booking price the super admin keeps (only when the provider has no plan). */
    commissionPct: number;
    /** Smallest amount a provider may withdraw at once. */
    minWithdraw: number;
    /** Unpaid commission above this stops new bookings until it is collected. 0 = any due stops them. */
    dueLimit: number;
  };
  /** Paid plans: when switched on, riders get no new orders and warehouses cannot add products or see orders without one. */
  subscriptions: { rider: boolean; seller: boolean; provider?: boolean };
  appLinks: { android?: string; ios?: string; rider?: string; warehouse?: string; provider?: string };
  /** Colours the super admin picked (#RRGGBB); empty = the built-in colours. Everything else is derived (utils/theme.ts). */
  theme?: { brand?: string; accent?: string; darkBrand?: string };
  /** Company details printed on every bill (logo, signature, seal, GSTIN, declaration...). */
  company: {
    name?: string; tagline?: string; address?: string; phone?: string; email?: string; website?: string; gstin?: string; fssai?: string;
    logo?: string; signature?: string; seal?: string; signatoryName?: string; signatoryTitle?: string; declaration?: string; footerNote?: string;
  };
  /** One logo per panel; empty = built-in logo. Written by white-label branding. */
  panelLogos?: { web?: string; admin?: string; customerApp?: string; rider?: string; provider?: string; warehouse?: string };
  /** Any other social / web pages the admin adds (name + link). */
  socialOther: { label: string; url: string }[];
  /** GST rules for the bills. */
  gst: { defaultRate: number; deliveryRate: number; homeState: string };
  /** Social media pages shown in the website footer and on every bill. */
  socialLinks: { facebook?: string; instagram?: string; youtube?: string; whatsapp?: string; x?: string; telegram?: string; linkedin?: string };
  /** Largest product photo (KB) the image tips recommend. */
  imageMaxKb: number;
  /** Shown in the cart header so a customer can call for help. */
  supportPhone?: string;
  /** The three delivery promises on the home page; each can be renamed or hidden. */
  deliverySlots: { key: 'instant' | 'twoHour' | 'nextDay'; label: string; enabled: boolean }[];
  /** Optional charge for the 2 hour slot. */
  twoHourCharge: { enabled: boolean; amount: number };
  /** Delivery pricing by distance from the warehouse. */
  pricing: {
    handlingFee: number;
    bands: { upToKm: number; minOrder: number; freeAbove: number; fee: number; nextDay: boolean; redOrder: boolean }[];
    /** Beyond the last band: delivery in this many days, COD off. */
    beyondDays: number;
    beyondMinOrder: number;
    /** One flat delivery charge (default Rs 99 up to 20 km) that replaces the bands and the 1/2/3 day slots while on. */
    standard?: { enabled: boolean; fee: number; maxKm: number; minOrder: number };
  };
  /** Filters shown on listing pages; the admin can rename, reorder and hide them. */
  filters: { key: string; label: string; kind: 'brand' | 'price' | 'discount' | 'rating' | 'diet' | 'stock'; enabled: boolean }[];
  priceSortEnabled: boolean;
  /** Where customers are sent to leave a Google review after delivery. */
  googleReviewUrl?: string;
  /** Hidden cart-points rule: checkout opens once the basket reaches `target`. */
  cartPoints: { enabled: boolean; target: number; suggestions: Types.ObjectId[] };
}

const settingsSchema = new Schema<ISettings>(
  {
    key: { type: String, default: 'global', unique: true },
    festival: {
      enabled: { type: Boolean, default: true },
      name: { type: String, default: 'Rakhi', trim: true },
      banner: String,
      sections: {
        type: [{ title: { type: String, trim: true }, category: { type: Schema.Types.ObjectId, ref: 'Category' }, _id: false }],
        default: [],
      },
    },
    sixDay: {
      days: { type: Number, default: 6, min: 1, max: 60 },
      categories: [{ type: Schema.Types.ObjectId, ref: 'Category' }],
    },
    cod: {
      disabledCategories: [{ type: Schema.Types.ObjectId, ref: 'Category' }],
      message: {
        type: String,
        default: 'Cash on delivery is not available for fruits and vegetables. You can buy other products with COD.',
      },
    },
    riderCodLimit: { type: Number, default: 2000, min: 0 },
    riderPay: {
      enabled: { type: Boolean, default: true },
      baseFare: { type: Number, default: 10, min: 0 },
      slabs: {
        type: [{ maxKm: { type: Number, min: 0 }, pay: { type: Number, min: 0 }, _id: false }],
        default: [{ maxKm: 2, pay: 15 }, { maxKm: 5, pay: 25 }, { maxKm: 10, pay: 40 }],
      },
      perKmBeyond: { type: Number, default: 6, min: 0 },
      minPerOrder: { type: Number, default: 15, min: 0 },
      minWithdraw: { type: Number, default: 100, min: 0 },
    },
    sellerPay: {
      commissionPct: { type: Number, default: 10, min: 0, max: 100 },
      minWithdraw: { type: Number, default: 500, min: 0 },
    },
    providerPay: {
      commissionPct: { type: Number, default: 10, min: 0, max: 100 },
      minWithdraw: { type: Number, default: 200, min: 0 },
      dueLimit: { type: Number, default: 0, min: 0 },
    },
    subscriptions: {
      rider: { type: Boolean, default: false },
      seller: { type: Boolean, default: false },
      provider: { type: Boolean, default: false },
    },
    appLinks: { android: String, ios: String, rider: String, warehouse: String, provider: String },
    theme: { brand: { type: String, trim: true }, accent: { type: String, trim: true }, darkBrand: { type: String, trim: true } },
    company: {
      name: { type: String, trim: true }, tagline: { type: String, trim: true }, address: { type: String, trim: true }, phone: { type: String, trim: true },
      email: { type: String, trim: true }, website: { type: String, trim: true }, gstin: { type: String, trim: true }, fssai: { type: String, trim: true },
      logo: String, signature: String, seal: String, signatoryName: { type: String, trim: true }, signatoryTitle: { type: String, trim: true },
      declaration: { type: String, trim: true }, footerNote: { type: String, trim: true },
    },
    gst: {
      defaultRate: { type: Number, default: 0, min: 0, max: 28 },
      deliveryRate: { type: Number, default: 18, min: 0, max: 28 },
      homeState: { type: String, default: 'Uttar Pradesh', trim: true },
    },
    panelLogos: { web: String, admin: String, customerApp: String, rider: String, provider: String, warehouse: String },
    socialOther: { type: [{ label: { type: String, trim: true }, url: { type: String, trim: true }, _id: false }], default: [] },
    socialLinks: { facebook: String, instagram: String, youtube: String, whatsapp: String, x: String, telegram: String, linkedin: String },
    imageMaxKb: { type: Number, default: 200 },
    supportPhone: { type: String, trim: true },
    deliverySlots: {
      type: [{ key: String, label: { type: String, trim: true }, enabled: { type: Boolean, default: true }, _id: false }],
      default: [
        { key: 'instant', label: '19 minutes', enabled: true },
        { key: 'twoHour', label: '2 hours', enabled: true },
        { key: 'nextDay', label: 'Next day delivery', enabled: true },
      ],
    },
    twoHourCharge: { enabled: { type: Boolean, default: false }, amount: { type: Number, default: 0, min: 0 } },
    pricing: {
      handlingFee: { type: Number, default: 2, min: 0 },
      bands: {
        type: [
          {
            upToKm: Number,
            minOrder: Number,
            freeAbove: Number,
            fee: Number,
            nextDay: { type: Boolean, default: false },
            redOrder: { type: Boolean, default: false },
            _id: false,
          },
        ],
        default: [
          { upToKm: 9, minOrder: 199, freeAbove: 199, fee: 39, nextDay: false, redOrder: false },
          { upToKm: 15, minOrder: 199, freeAbove: 999, fee: 39, nextDay: false, redOrder: true },
          { upToKm: 25, minOrder: 199, freeAbove: 699, fee: 39, nextDay: true, redOrder: false },
          { upToKm: 30, minOrder: 199, freeAbove: 1199, fee: 39, nextDay: true, redOrder: false },
        ],
      },
      beyondDays: { type: Number, default: 3, min: 1 },
      beyondMinOrder: { type: Number, default: 199, min: 0 },
      standard: {
        enabled: { type: Boolean, default: true },
        fee: { type: Number, default: 99, min: 0 },
        maxKm: { type: Number, default: 20, min: 1 },
        minOrder: { type: Number, default: 0, min: 0 },
      },
    },
    filters: {
      type: [{ key: String, label: { type: String, trim: true }, kind: String, enabled: { type: Boolean, default: true }, _id: false }],
      default: [
        { key: 'brand', label: 'Brand', kind: 'brand', enabled: true },
        { key: 'price', label: 'Price', kind: 'price', enabled: true },
        { key: 'discount', label: 'Discount', kind: 'discount', enabled: true },
        { key: 'rating', label: 'Customer rating', kind: 'rating', enabled: true },
        { key: 'diet', label: 'Veg / Non-veg', kind: 'diet', enabled: true },
        { key: 'stock', label: 'In stock only', kind: 'stock', enabled: true },
      ],
    },
    priceSortEnabled: { type: Boolean, default: true },
    googleReviewUrl: { type: String, trim: true },
    cartPoints: {
      enabled: { type: Boolean, default: false },
      target: { type: Number, default: 47, min: 1, max: 5000 },
      suggestions: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    },
  },
  { timestamps: true },
);

export const Settings = model<ISettings>('Settings', settingsSchema);
