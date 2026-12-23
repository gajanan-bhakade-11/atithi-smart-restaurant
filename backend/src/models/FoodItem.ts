import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IFoodItem extends Document {
  name: string;
  slug: string;
  description: string;
  categoryId: Types.ObjectId;
  priceInr: number;
  imageUrl: string;
  cloudinaryPublicId?: string;
  isVeg: boolean;
  isAvailable: boolean;
  preparationTimeMins: number;
  isPopular: boolean;
  isRecommended: boolean;
  spiceLevel: 'MILD' | 'MEDIUM' | 'SPICY' | 'NONE';
  addOns: Types.ObjectId[];
  customizationOptions: Array<{
    name: string;
    required: boolean;
    multiSelect: boolean;
    options: Array<{ label: string; extraPriceInr: number }>;
  }>;
  tags: string[];
  isSampleData: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const FoodItemSchema = new Schema<IFoodItem>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true, unique: true },
    description: { type: String, required: true, trim: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    priceInr: { type: Number, required: true, min: 0 },
    imageUrl: { type: String, required: true, trim: true },
    cloudinaryPublicId: { type: String, trim: true },
    isVeg: { type: Boolean, default: true, index: true },
    isAvailable: { type: Boolean, default: true, index: true },
    preparationTimeMins: { type: Number, required: true, min: 1, max: 180, default: 15 },
    isPopular: { type: Boolean, default: false, index: true },
    isRecommended: { type: Boolean, default: false, index: true },
    spiceLevel: {
      type: String,
      enum: ['MILD', 'MEDIUM', 'SPICY', 'NONE'],
      default: 'MEDIUM',
    },
    addOns: [{ type: Schema.Types.ObjectId, ref: 'AddOn' }],
    customizationOptions: [
      {
        name: { type: String, required: true, trim: true },
        required: { type: Boolean, default: false },
        multiSelect: { type: Boolean, default: false },
        options: [
          {
            label: { type: String, required: true, trim: true },
            extraPriceInr: { type: Number, required: true, min: 0, default: 0 },
          },
        ],
      },
    ],
    tags: [{ type: String, trim: true }],
    isSampleData: { type: Boolean, default: false },
  },
  { timestamps: true }
);

FoodItemSchema.index({ name: 'text', description: 'text', tags: 'text' });
FoodItemSchema.index({ categoryId: 1, isAvailable: 1, priceInr: 1 });

export const FoodItem = mongoose.model<IFoodItem>('FoodItem', FoodItemSchema);
