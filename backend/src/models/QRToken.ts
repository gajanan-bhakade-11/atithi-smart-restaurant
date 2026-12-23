import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IQRToken extends Document {
  tableId: Types.ObjectId;
  tableNumber: string;
  token: string;
  tokenHash: string;
  status: 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  scanCount: number;
  lastScannedAt?: Date;
  createdBy?: Types.ObjectId;
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const QRTokenSchema = new Schema<IQRToken>(
  {
    tableId: { type: Schema.Types.ObjectId, ref: 'Table', required: true, index: true },
    tableNumber: { type: String, required: true, uppercase: true, trim: true, index: true },
    token: { type: String, required: true, unique: true },
    tokenHash: { type: String, required: true, unique: true, index: true },
    status: {
      type: String,
      enum: ['ACTIVE', 'REVOKED', 'EXPIRED'],
      default: 'ACTIVE',
      index: true,
    },
    scanCount: { type: Number, default: 0, min: 0 },
    lastScannedAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    expiresAt: { type: Date },
  },
  { timestamps: true }
);

QRTokenSchema.index({ tableId: 1, status: 1 });

export const QRToken = mongoose.model<IQRToken>('QRToken', QRTokenSchema);
