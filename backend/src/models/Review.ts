import mongoose, { Schema, Document, Types } from 'mongoose';
import { ReviewStatus } from '@atithi/shared';

export interface IReview extends Document {
  orderId: Types.ObjectId;
  orderNumber: string;
  tableNumber: string;
  customerName: string;
  customerPhone: string;
  ratings: {
    foodQuality: number;
    taste: number;
    service: number;
    cleanliness: number;
    overall: number;
  };
  comment: string;
  status: ReviewStatus;
  adminReply?: string;
  repliedBy?: Types.ObjectId | null;
  repliedAt?: Date;
  reportReason?: string;
  isSampleData: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const RatingField = { type: Number, required: true, min: 1, max: 5 };

const ReviewSchema = new Schema<IReview>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
    orderNumber: { type: String, required: true, index: true },
    tableNumber: { type: String, required: true, uppercase: true },
    customerName: { type: String, required: true, trim: true, maxlength: 120 },
    customerPhone: { type: String, required: true, trim: true },
    ratings: {
      foodQuality: RatingField,
      taste: RatingField,
      service: RatingField,
      cleanliness: RatingField,
      overall: RatingField,
    },
    comment: { type: String, required: true, trim: true, maxlength: 1200 },
    status: {
      type: String,
      enum: Object.values(ReviewStatus),
      default: ReviewStatus.PENDING,
      index: true,
    },
    adminReply: { type: String, trim: true, maxlength: 1000 },
    repliedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    repliedAt: { type: Date },
    reportReason: { type: String, trim: true },
    isSampleData: { type: Boolean, default: false },
  },
  { timestamps: true }
);

ReviewSchema.index({ status: 1, 'ratings.overall': -1, createdAt: -1 });

export const Review = mongoose.model<IReview>('Review', ReviewSchema);
