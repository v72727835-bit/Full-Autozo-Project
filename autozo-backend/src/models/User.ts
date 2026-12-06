import bcrypt from 'bcryptjs';
import { HydratedDocument, Model, Schema, Types, model } from 'mongoose';

export interface IAddress {
  _id: Types.ObjectId;
  label: 'home' | 'work' | 'other';
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  location?: { lat: number; lng: number };
  isDefault: boolean;
}

export interface IUser {
  name: string;
  phone: string;
  email?: string;
  password: string;
  role: 'customer' | 'rider' | 'shop' | 'admin' | 'seller' | 'provider';
  /** Riders: the first warehouse (kept for old data). `warehouses` is the full list they deliver for. */
  warehouse?: Types.ObjectId;
  warehouses?: Types.ObjectId[];
  avatar?: string;
  isActive: boolean;
  deletedAt?: Date;
  /**
   * Admins only. A super admin (the default for every admin created before
   * role-based access) can do everything; a sub admin (`isSuperAdmin: false`)
   * is limited to the sections listed in `adminPermissions`.
   */
  isSuperAdmin?: boolean;
  adminPermissions?: string[];
  addresses: Types.DocumentArray<IAddress>;
  wishlist: Types.ObjectId[];
  refreshTokens: { hash: string; createdAt: Date }[];
  lastLoginAt?: Date;
  /** Riders: last request from the app; recent = online. Cleared on logout. */
  lastSeenAt?: Date | null;
  /** Riders: paused riders get no new orders until an admin resumes them. */
  riderPaused?: boolean;
  riderPausedAt?: Date | null;
  /** Riders: deliveries they accepted and then dropped. */
  riderCancelCount?: number;
  /** The one rider (or few) who receives orders beyond the last distance band. */
  riderLongDistance?: boolean;
  /** Customers who signed in with Google / Facebook. */
  /** The phone number was proven with a Firebase OTP. */
  phoneVerified?: boolean;
  /** Where a rider is paid their earnings. */
  payout?: { upi?: string; bankHolder?: string; bankNumber?: string; bankIfsc?: string; rzpContactId?: string; rzpFundAccountId?: string; rzpFundFingerprint?: string };
  /** Riders and sellers: their paid plan runs until this moment (see subscription.service). */
  subscriptionUntil?: Date | null;
  /** The expiry the "plan ends soon" reminder was last sent for, so it goes out once. */
  subscriptionRemindedFor?: Date | null;
  googleId?: string;
  facebookId?: string;
  /** Sellers: unique id shown on their dashboard and in the admin panel. */
  sellerId?: string;
  /** Sellers: the warehouses whose orders they see and where their listings are stocked. */
  sellerWarehouses?: Types.ObjectId[];
  /** Sellers: the one-time registration form. Once `locked`, only the admin can clear it. */
  sellerProfile?: {
    firm: string;
    address: string;
    mobile: string;
    aadhaar?: string;
    pan?: string;
    bankName: string;
    accountNumber: string;
    holderName: string;
    accountType: 'current' | 'savings';
    ifsc: string;
    locked: boolean;
    submittedAt: Date;
  };
  /** Sellers: orders placed before this moment have been seen (popup closed). */
  sellerAckAt?: Date;
  /** Warehouses that registered themselves: no login until the admin approves. Absent = admin-created (approved). */
  sellerStatus?: 'pending' | 'approved' | 'rejected';
  sellerRejectReason?: string;
  warehouseApplication?: {
    shopName: string;
    line1: string;
    city: string;
    state: string;
    pincode: string;
    lat: number;
    lng: number;
    gst?: string;
    note?: string;
    submittedAt: Date;
  };
  /* ---------- Service providers ---------- */
  /** Service providers: short public id shown on their dashboard and to the admin. */
  providerId?: string;
  /** Service providers that registered themselves: no login until the admin approves. */
  providerStatus?: 'pending' | 'approved' | 'rejected';
  providerRejectReason?: string;
  /** The one-time registration form a provider fills in when they sign up. */
  providerApplication?: {
    firm: string;
    category?: string;
    line1: string;
    city: string;
    state: string;
    pincode: string;
    lat: number;
    lng: number;
    about?: string;
    submittedAt: Date;
  };
  /** Where the provider is based: [lng, lat]. Used to ring the nearest providers. */
  providerLocation?: { type: 'Point'; coordinates: [number, number] };
  /** How far from providerLocation the provider serves, in km (1-100). Applied to every service they list. */
  providerRadiusKm?: number;
  /** Personal share code (lazily made); anyone who signs up with it is credited to this user. */
  referralCode?: string;
  referredBy?: Types.ObjectId;
  /** Last time the provider app checked in; recent = online and ringable. Cleared on logout. */
  providerOnlineAt?: Date | null;
  /** A provider busy on a job (or who turned themselves off) gets no new rings. */
  providerBusy?: boolean;
  providerPaused?: boolean;
  /** Unpaid commission on cash bookings (kept in step with the wallet ledger). Over the limit = no new bookings. */
  providerDue?: number;
  /** Customers: money kept in the autozo wallet (deposits and refunds), spent at checkout. Changed only with atomic $inc. */
  walletBalance?: number;
  /** Short lock while a provider spends wallet money, so two taps cannot spend the same balance. */
  walletLockAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface IUserMethods {
  comparePassword(candidate: string): Promise<boolean>;
}

export type UserDoc = HydratedDocument<IUser, IUserMethods>;
type UserModel = Model<IUser, {}, IUserMethods>;

/** A provider's base location, stored as GeoJSON so the nearest ones can be found. */
const pointSchema = new Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true }, // [lng, lat]
  },
  { _id: false },
);

const addressSchema = new Schema<IAddress>({
  label: { type: String, enum: ['home', 'work', 'other'], default: 'home' },
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  line1: { type: String, required: true, trim: true },
  line2: { type: String, trim: true },
  landmark: { type: String, trim: true },
  city: { type: String, required: true, trim: true },
  state: { type: String, required: true, trim: true },
  pincode: { type: String, required: true, trim: true },
  location: { lat: Number, lng: Number },
  isDefault: { type: Boolean, default: false },
});

const userSchema = new Schema<IUser, UserModel, IUserMethods>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    phone: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['customer', 'rider', 'shop', 'admin', 'seller', 'provider'],
      default: 'customer',
      index: true,
    },
    avatar: String,
    isSuperAdmin: { type: Boolean },
    adminPermissions: { type: [String], default: undefined },
    warehouse: { type: Schema.Types.ObjectId, ref: 'Shop', index: true },
    warehouses: { type: [{ type: Schema.Types.ObjectId, ref: 'Shop' }], default: undefined, index: true },
    isActive: { type: Boolean, default: true },
    deletedAt: Date,
    addresses: [addressSchema],
    wishlist: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    refreshTokens: {
      type: [{ hash: String, createdAt: { type: Date, default: Date.now }, _id: false }],
      select: false,
      default: [],
    },
    lastLoginAt: Date,
    lastSeenAt: { type: Date, default: null },
    riderPaused: { type: Boolean, default: false },
    riderPausedAt: { type: Date, default: null },
    riderCancelCount: { type: Number, default: 0 },
    riderLongDistance: { type: Boolean, default: false },
    phoneVerified: { type: Boolean, default: false },
    payout: {
      upi: { type: String, trim: true },
      bankHolder: { type: String, trim: true },
      bankNumber: { type: String, trim: true },
      bankIfsc: { type: String, trim: true, uppercase: true },
      // RazorpayX contact + fund account ids, cached so we don't recreate them on every payout.
      rzpContactId: { type: String, trim: true },
      rzpFundAccountId: { type: String, trim: true },
      rzpFundFingerprint: { type: String, trim: true },
    },
    subscriptionUntil: { type: Date, default: null },
    subscriptionRemindedFor: { type: Date, default: null },
    googleId: { type: String, unique: true, sparse: true },
    facebookId: { type: String, unique: true, sparse: true },
    sellerId: { type: String, unique: true, sparse: true },
    sellerWarehouses: { type: [{ type: Schema.Types.ObjectId, ref: 'Shop' }], default: undefined },
    sellerProfile: {
      type: {
        firm: String,
        address: String,
        mobile: String,
        aadhaar: String,
        pan: String,
        bankName: String,
        accountNumber: String,
        holderName: String,
        accountType: { type: String, enum: ['current', 'savings'] },
        ifsc: String,
        locked: { type: Boolean, default: true },
        submittedAt: Date,
        _id: false,
      },
      default: undefined,
    },
    sellerAckAt: Date,
    sellerStatus: { type: String, enum: ['pending', 'approved', 'rejected'], index: true },
    sellerRejectReason: String,
    warehouseApplication: {
      type: {
        shopName: String,
        line1: String,
        city: String,
        state: String,
        pincode: String,
        lat: Number,
        lng: Number,
        gst: String,
        note: String,
        submittedAt: Date,
        _id: false,
      },
      default: undefined,
    },
    providerId: { type: String, unique: true, sparse: true },
    providerStatus: { type: String, enum: ['pending', 'approved', 'rejected'], index: true },
    providerRejectReason: String,
    providerApplication: {
      type: {
        firm: String,
        category: String,
        line1: String,
        city: String,
        state: String,
        pincode: String,
        lat: Number,
        lng: Number,
        about: String,
        submittedAt: Date,
        _id: false,
      },
      default: undefined,
    },
    providerLocation: { type: pointSchema, default: undefined },
    providerRadiusKm: { type: Number, min: 1, max: 100 },
    referralCode: { type: String, unique: true, sparse: true },
    referredBy: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    providerOnlineAt: { type: Date, default: null },
    providerBusy: { type: Boolean, default: false },
    providerPaused: { type: Boolean, default: false },
    providerDue: { type: Number, default: 0, min: 0 },
    walletBalance: { type: Number, default: 0, min: 0 },
    walletLockAt: Date,
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret.password;
        delete ret.refreshTokens;
        delete ret.__v;
        return ret;
      },
    },
  },
);

// One phone number / email may be used once per kind of account: the same person can be a customer, a rider and a warehouse owner.
userSchema.index({ phone: 1, role: 1 }, { unique: true });
userSchema.index({ email: 1, role: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } });
// Ring the nearest approved providers to a booking.
userSchema.index({ providerLocation: '2dsphere' });

userSchema.pre('save', async function (next) {
  if (this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, 10);
  }
  next();
});

userSchema.methods.comparePassword = function (candidate: string) {
  return bcrypt.compare(candidate, this.password);
};

export const User = model<IUser, UserModel>('User', userSchema);

/** Every warehouse a rider delivers for: the new list, or the single old field. */
export function riderWarehouseIds(u: { warehouse?: Types.ObjectId | null; warehouses?: Types.ObjectId[] | null }): Types.ObjectId[] {
  if (u.warehouses?.length) return u.warehouses;
  return u.warehouse ? [u.warehouse] : [];
}
