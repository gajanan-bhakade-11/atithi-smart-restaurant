import mongoose, { Schema, Document } from 'mongoose';
import { CouponType } from '@atithi/shared';

export interface ICoupon extends Document {
  code: string;
  title: string;
  description?: string;
  discountType: CouponType;
  discountValue: number;
  maxDiscountInr?: number | null;
  minOrderAmountInr: number;
  startDate: Date;
  endDate: Date;
  usageLimit?: number | null;
  usedCount: number;
  isActive: boolean;
  isSampleData: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CouponSchema = new Schema<ICoupon>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    discountType: {
      type: String,
      enum: Object.values(CouponType),
      required: true,
    },
    discountValue: { type: Number, required: true, min: 0 },
    maxDiscountInr: { type: Number, min: 0, default: null },
    minOrderAmountInr: { type: Number, default: 0, min: 0 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    usageLimit: { type: Number, min: 1, default: null },
    usedCount: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
    isSampleData: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Coupon = mongoose.model<ICoupon>('Coupon', CouponSchema);
