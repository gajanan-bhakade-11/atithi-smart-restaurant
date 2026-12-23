import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ICartItem {
  _id?: Types.ObjectId;
  foodItemId: Types.ObjectId;
  name: string;
  imageUrl?: string;
  isVeg: boolean;
  unitPriceInr: number;
  quantity: number;
  selectedAddOns: Array<{
    addOnId: Types.ObjectId;
    name: string;
    priceInr: number;
  }>;
  customizations: Array<{
    groupName: string;
    optionLabel: string;
    extraPriceInr: number;
  }>;
  specialInstructions?: string;
  itemTotalInr: number;
}

export interface ICart extends Document {
  sessionId: string;
  tableId?: Types.ObjectId | null;
  tableNumber?: string | null;
  qrTokenId?: Types.ObjectId | null;
  items: ICartItem[];
  couponCode?: string | null;
  discountInr: number;
  subtotalInr: number;
  taxRatePercent: number;
  taxInr: number;
  serviceChargeInr: number;
  grandTotalInr: number;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const CartItemSchema = new Schema<ICartItem>(
  {
    foodItemId: { type: Schema.Types.ObjectId, ref: 'FoodItem', required: true },
    name: { type: String, required: true },
    imageUrl: { type: String },
    isVeg: { type: Boolean, default: true },
    unitPriceInr: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, max: 50 },
    selectedAddOns: [
      {
        addOnId: { type: Schema.Types.ObjectId, ref: 'AddOn', required: true },
        name: { type: String, required: true },
        priceInr: { type: Number, required: true, min: 0 },
      },
    ],
    customizations: [
      {
        groupName: { type: String, required: true },
        optionLabel: { type: String, required: true },
        extraPriceInr: { type: Number, required: true, min: 0 },
      },
    ],
    specialInstructions: { type: String, trim: true, maxlength: 300 },
    itemTotalInr: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

const CartSchema = new Schema<ICart>(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    tableId: { type: Schema.Types.ObjectId, ref: 'Table', default: null },
    tableNumber: { type: String, uppercase: true, trim: true, default: null },
    qrTokenId: { type: Schema.Types.ObjectId, ref: 'QRToken', default: null },
    items: [CartItemSchema],
    couponCode: { type: String, uppercase: true, trim: true, default: null },
    discountInr: { type: Number, default: 0, min: 0 },
    subtotalInr: { type: Number, default: 0, min: 0 },
    taxRatePercent: { type: Number, default: 5, min: 0 },
    taxInr: { type: Number, default: 0, min: 0 },
    serviceChargeInr: { type: Number, default: 0, min: 0 },
    grandTotalInr: { type: Number, default: 0, min: 0 },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 24 * 60 * 60 * 1000),
      index: { expireAfterSeconds: 0 },
    },
  },
  { timestamps: true }
);

export const Cart = mongoose.model<ICart>('Cart', CartSchema);
