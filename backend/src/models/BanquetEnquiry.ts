import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IBanquetEnquiry extends Document {
  customerName: string;
  phone: string;
  email?: string;
  eventType: string;
  preferredDate: Date;
  guestCount: number;
  notes?: string;
  status: 'NEW' | 'CONTACTED' | 'CONFIRMED' | 'CLOSED';
  handledBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const BanquetEnquirySchema = new Schema<IBanquetEnquiry>(
  {
    customerName: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    eventType: { type: String, required: true, trim: true },
    preferredDate: { type: Date, required: true },
    guestCount: { type: Number, required: true, min: 1, max: 2000 },
    notes: { type: String, trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: ['NEW', 'CONTACTED', 'CONFIRMED', 'CLOSED'],
      default: 'NEW',
      index: true,
    },
    handledBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const BanquetEnquiry = mongoose.model<IBanquetEnquiry>(
  'BanquetEnquiry',
  BanquetEnquirySchema
);
