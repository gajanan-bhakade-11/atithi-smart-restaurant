import mongoose, { Schema, Document, Types } from 'mongoose';
import { PaymentStatus } from '@atithi/shared';

export interface IPayment extends Document {
  orderId: Types.ObjectId;
  orderNumber: string;
  gateway: 'RAZORPAY' | 'COUNTER';
  mode: 'TEST' | 'LIVE' | 'COUNTER';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  amountInr: number;
  amountPaise: number;
  currency: string;
  status: PaymentStatus;
  methodDetail?: string;
  transactionId?: string;
  webhookEvents: Array<{
    eventId: string;
    eventType: string;
    receivedAt: Date;
    payloadSummary?: string;
  }>;
  refunds: Array<{
    refundId: string;
    amountInr: number;
    reason: string;
    status: string;
    initiatedBy?: Types.ObjectId;
    createdAt: Date;
  }>;
  idempotencyKey?: string;
  failureReason?: string;
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    orderNumber: { type: String, required: true, index: true },
    gateway: { type: String, enum: ['RAZORPAY', 'COUNTER'], required: true },
    mode: { type: String, enum: ['TEST', 'LIVE', 'COUNTER'], required: true },
    razorpayOrderId: { type: String, sparse: true, unique: true },
    razorpayPaymentId: { type: String, sparse: true, index: true },
    razorpaySignature: { type: String },
    amountInr: { type: Number, required: true, min: 0 },
    amountPaise: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    status: {
      type: String,
      enum: Object.values(PaymentStatus),
      default: PaymentStatus.PENDING,
      index: true,
    },
    methodDetail: { type: String },
    transactionId: { type: String, index: true },
    webhookEvents: [
      {
        eventId: { type: String, required: true },
        eventType: { type: String, required: true },
        receivedAt: { type: Date, default: Date.now },
        payloadSummary: { type: String },
      },
    ],
    refunds: [
      {
        refundId: { type: String, required: true },
        amountInr: { type: Number, required: true, min: 0 },
        reason: { type: String, required: true },
        status: { type: String, required: true },
        initiatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    idempotencyKey: { type: String, sparse: true, unique: true },
    failureReason: { type: String },
    paidAt: { type: Date },
  },
  { timestamps: true }
);

PaymentSchema.index({ 'webhookEvents.eventId': 1 });

export const Payment = mongoose.model<IPayment>('Payment', PaymentSchema);
