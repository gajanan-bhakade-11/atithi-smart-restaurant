import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IAddOn extends Document {
  name: string;
  description?: string;
  priceInr: number;
  isVeg: boolean;
  isAvailable: boolean;
  categoryIds: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const AddOnSchema = new Schema<IAddOn>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    description: { type: String, trim: true },
    priceInr: { type: Number, required: true, min: 0 },
    isVeg: { type: Boolean, default: true },
    isAvailable: { type: Boolean, default: true, index: true },
    categoryIds: [{ type: Schema.Types.ObjectId, ref: 'Category' }],
  },
  { timestamps: true }
);

export const AddOn = mongoose.model<IAddOn>('AddOn', AddOnSchema);
