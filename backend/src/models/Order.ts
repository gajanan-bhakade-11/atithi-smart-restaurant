import mongoose, { Schema, Document, Types } from 'mongoose';
import { OrderPriority, OrderStatus, PaymentMethod, PaymentStatus } from '@atithi/shared';

export interface IOrderStatusHistoryEntry {
  status: OrderStatus;
  changedBy?: Types.ObjectId | null;
  role: string;
  note?: string;
  timestamp: Date;
}

export interface IOrder extends Document {
  orderNumber: string;
  trackingToken: string;
  tableId: Types.ObjectId;
  tableNumber: string;
  qrTokenId: Types.ObjectId;
  customerName: string;
  customerPhone: string;
  userId?: Types.ObjectId | null;
  items: Types.ObjectId[];
  status: OrderStatus;
  rejectionReason?: string;
  cancellationReason?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  subtotalInr: number;
  taxRatePercent: number;
  taxInr: number;
  serviceChargeInr: number;
  discountInr: number;
  couponCode?: string | null;
  grandTotalInr: number;
  estimatedPrepMins: number;
  priority: OrderPriority;
  specialInstructions?: string;
  statusHistory: IOrderStatusHistoryEntry[];
  feedbackEligible: boolean;
  reviewSubmitted: boolean;
  acceptedAt?: Date;
  preparingAt?: Date;
  readyAt?: Date;
  servedAt?: Date;
  cancelledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const OrderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    trackingToken: { type: String, required: true, index: true },
    tableId: { type: Schema.Types.ObjectId, ref: 'Table', required: true, index: true },
    tableNumber: { type: String, required: true, uppercase: true, trim: true, index: true },
    qrTokenId: { type: Schema.Types.ObjectId, ref: 'QRToken', required: true },
    customerName: { type: String, required: true, trim: true, maxlength: 120 },
    customerPhone: { type: String, required: true, trim: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    items: [{ type: Schema.Types.ObjectId, ref: 'OrderItem' }],
    status: {
      type: String,
      enum: Object.values(OrderStatus),
      default: OrderStatus.NEW,
      index: true,
    },
    rejectionReason: { type: String, trim: true },
    cancellationReason: { type: String, trim: true },
    paymentMethod: {
      type: String,
      enum: Object.values(PaymentMethod),
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: Object.values(PaymentStatus),
      default: PaymentStatus.PENDING,
      index: true,
    },
    subtotalInr: { type: Number, required: true, min: 0 },
    taxRatePercent: { type: Number, required: true, min: 0 },
    taxInr: { type: Number, required: true, min: 0 },
    serviceChargeInr: { type: Number, required: true, min: 0, default: 0 },
    discountInr: { type: Number, required: true, min: 0, default: 0 },
    couponCode: { type: String, uppercase: true, trim: true, default: null },
    grandTotalInr: { type: Number, required: true, min: 0 },
    estimatedPrepMins: { type: Number, default: 20, min: 1 },
    priority: {
      type: String,
      enum: Object.values(OrderPriority),
      default: OrderPriority.NORMAL,
    },
    specialInstructions: { type: String, trim: true, maxlength: 500 },
    statusHistory: [
      {
        status: { type: String, enum: Object.values(OrderStatus), required: true },
        changedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
        role: { type: String, required: true },
        note: { type: String },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    feedbackEligible: { type: Boolean, default: false },
    reviewSubmitted: { type: Boolean, default: false },
    acceptedAt: { type: Date },
    preparingAt: { type: Date },
    readyAt: { type: Date },
    servedAt: { type: Date },
    cancelledAt: { type: Date },
  },
  { timestamps: true }
);

OrderSchema.index({ createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });
OrderSchema.index({ tableId: 1, status: 1 });

export const Order = mongoose.model<IOrder>('Order', OrderSchema);
