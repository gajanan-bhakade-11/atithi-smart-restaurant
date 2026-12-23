import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IOrderItem extends Document {
  orderId: Types.ObjectId;
  foodItemId: Types.ObjectId;
  nameSnapshot: string;
  imageUrlSnapshot?: string;
  unitPriceSnapshotInr: number;
  isVegSnapshot: boolean;
  quantity: number;
  selectedAddOnsSnapshot: Array<{
    addOnId: Types.ObjectId;
    name: string;
    priceInr: number;
  }>;
  customizationsSnapshot: Array<{
    groupName: string;
    optionLabel: string;
    extraPriceInr: number;
  }>;
  specialInstructions?: string;
  lineTotalInr: number;
  createdAt: Date;
  updatedAt: Date;
}

const OrderItemSchema = new Schema<IOrderItem>(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    foodItemId: { type: Schema.Types.ObjectId, ref: 'FoodItem', required: true, index: true },
    nameSnapshot: { type: String, required: true },
    imageUrlSnapshot: { type: String },
    unitPriceSnapshotInr: { type: Number, required: true, min: 0 },
    isVegSnapshot: { type: Boolean, default: true },
    quantity: { type: Number, required: true, min: 1 },
    selectedAddOnsSnapshot: [
      {
        addOnId: { type: Schema.Types.ObjectId, ref: 'AddOn' },
        name: { type: String, required: true },
        priceInr: { type: Number, required: true, min: 0 },
      },
    ],
    customizationsSnapshot: [
      {
        groupName: { type: String, required: true },
        optionLabel: { type: String, required: true },
        extraPriceInr: { type: Number, required: true, min: 0 },
      },
    ],
    specialInstructions: { type: String, trim: true, maxlength: 300 },
    lineTotalInr: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);

export const OrderItem = mongoose.model<IOrderItem>('OrderItem', OrderItemSchema);
