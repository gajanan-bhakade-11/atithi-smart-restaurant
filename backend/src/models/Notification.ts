import mongoose, { Schema, Document, Types } from 'mongoose';
import { NotificationChannel } from '@atithi/shared';

export interface INotification extends Document {
  channel: NotificationChannel;
  recipientType: 'CUSTOMER' | 'ADMIN' | 'KITCHEN';
  recipientPhone?: string;
  templateName?: string;
  eventType: string;
  orderId?: Types.ObjectId | null;
  payload: Record<string, unknown>;
  status: 'QUEUED' | 'SENT' | 'FAILED' | 'MOCK_LOGGED';
  providerMessageId?: string;
  errorMessage?: string;
  mode: 'LIVE' | 'DEVELOPMENT_ADAPTER';
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    channel: {
      type: String,
      enum: Object.values(NotificationChannel),
      required: true,
      index: true,
    },
    recipientType: {
      type: String,
      enum: ['CUSTOMER', 'ADMIN', 'KITCHEN'],
      required: true,
    },
    recipientPhone: { type: String, trim: true },
    templateName: { type: String, trim: true },
    eventType: { type: String, required: true, index: true },
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', default: null, index: true },
    payload: { type: Schema.Types.Mixed, required: true },
    status: {
      type: String,
      enum: ['QUEUED', 'SENT', 'FAILED', 'MOCK_LOGGED'],
      default: 'QUEUED',
      index: true,
    },
    providerMessageId: { type: String },
    errorMessage: { type: String },
    mode: {
      type: String,
      enum: ['LIVE', 'DEVELOPMENT_ADAPTER'],
      default: 'DEVELOPMENT_ADAPTER',
    },
  },
  { timestamps: true }
);

NotificationSchema.index({ createdAt: -1 });

export const Notification = mongoose.model<INotification>('Notification', NotificationSchema);
