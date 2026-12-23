import mongoose, { Schema, Document } from 'mongoose';

export interface IInventoryItem extends Document {
  name: string;
  sku: string;
  unit: string;
  currentStock: number;
  minStockThreshold: number;
  costPerUnitInr: number;
  category: string;
  supplierName?: string;
  isLowStock: boolean;
  lastRestockedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const InventoryItemSchema = new Schema<IInventoryItem>(
  {
    name: { type: String, required: true, trim: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    unit: { type: String, required: true, trim: true, default: 'kg' },
    currentStock: { type: Number, required: true, min: 0 },
    minStockThreshold: { type: Number, required: true, min: 0, default: 5 },
    costPerUnitInr: { type: Number, required: true, min: 0, default: 0 },
    category: { type: String, required: true, trim: true, default: 'Kitchen Staples' },
    supplierName: { type: String, trim: true },
    isLowStock: { type: Boolean, default: false, index: true },
    lastRestockedAt: { type: Date },
  },
  { timestamps: true }
);

InventoryItemSchema.pre('save', function (next) {
  this.isLowStock = this.currentStock <= this.minStockThreshold;
  next();
});

export const InventoryItem = mongoose.model<IInventoryItem>('InventoryItem', InventoryItemSchema);
