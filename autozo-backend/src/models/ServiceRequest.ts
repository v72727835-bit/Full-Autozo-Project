import { Schema, Types, model } from 'mongoose';

export const SERVICE_REQUEST_STATUSES = ['new', 'contacted', 'in_progress', 'completed', 'cancelled'] as const;
export type ServiceRequestStatus = (typeof SERVICE_REQUEST_STATUSES)[number];

export const SERVICE_REQUEST_STATUS_LABELS: Record<ServiceRequestStatus, string> = {
  new: 'New',
  contacted: 'Contacted',
  in_progress: 'Work in progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

/**
 * "Request a service" on the website: a visitor describes a service they need
 * (even one we don't list yet). The admin team calls / mails / WhatsApps them,
 * moves it through the statuses and closes it when the work is done. The
 * customer can follow the status with the request number and mobile.
 */
export interface IServiceRequest {
  requestNumber: string;
  user?: Types.ObjectId;
  fullName: string;
  mobile: string;
  email: string;
  otherPhone?: string;
  category?: Types.ObjectId;
  /** What the customer typed, e.g. "AC repair" - kept even if a category is picked. */
  serviceName: string;
  details: string;
  address?: string;
  city: string;
  pincode?: string;
  preferredDate?: Date;
  preferredTime?: string;
  budget?: number;
  contactBy: 'call' | 'whatsapp' | 'email';
  status: ServiceRequestStatus;
  /** Shown to the customer on the tracking screen. */
  customerNote?: string;
  /** Internal only. */
  adminNote?: string;
  quotedPrice?: number;
  assignedTo?: string;
  history: { status: ServiceRequestStatus; note?: string; by?: string; at: Date }[];
  /** Ways the admin reached the customer: call / whatsapp / email clicks. */
  contactLog: { via: 'call' | 'whatsapp' | 'email'; by?: string; at: Date }[];
  createdAt: Date;
  updatedAt: Date;
}

const serviceRequestSchema = new Schema<IServiceRequest>(
  {
    requestNumber: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    fullName: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true, index: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    otherPhone: { type: String, trim: true },
    category: { type: Schema.Types.ObjectId, ref: 'ServiceCategory' },
    serviceName: { type: String, required: true, trim: true },
    details: { type: String, required: true, trim: true },
    address: { type: String, trim: true },
    city: { type: String, required: true, trim: true },
    pincode: { type: String, trim: true },
    preferredDate: Date,
    preferredTime: { type: String, trim: true },
    budget: Number,
    contactBy: { type: String, enum: ['call', 'whatsapp', 'email'], default: 'call' },
    status: { type: String, enum: SERVICE_REQUEST_STATUSES, default: 'new', index: true },
    customerNote: { type: String, trim: true },
    adminNote: { type: String, trim: true },
    quotedPrice: Number,
    assignedTo: { type: String, trim: true },
    history: {
      type: [{ status: { type: String, enum: SERVICE_REQUEST_STATUSES }, note: String, by: String, at: { type: Date, default: Date.now }, _id: false }],
      default: [],
    },
    contactLog: {
      type: [{ via: { type: String, enum: ['call', 'whatsapp', 'email'] }, by: String, at: { type: Date, default: Date.now }, _id: false }],
      default: [],
    },
  },
  { timestamps: true },
);

serviceRequestSchema.index({ status: 1, createdAt: -1 });

export const ServiceRequest = model<IServiceRequest>('ServiceRequest', serviceRequestSchema);
