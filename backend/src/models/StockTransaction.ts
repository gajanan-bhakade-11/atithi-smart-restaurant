import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IStockTransaction extends Document {
  inventoryItemId: Types.ObjectId;
  type: 'RESTOCK' | 'USAGE' | 'ADJUSTMENT' | 'WASTE';
  quantity: number;
  previousStock: number;
  newStock: number;
  notes?: string;
  performedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const StockTransactionSchema = new Schema<IStockTransaction>(
  {
    inventoryItemId: {
      type: Schema.Types.ObjectId,
      ref: 'InventoryItem',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['RESTOCK', 'USAGE', 'ADJUSTMENT', 'WASTE'],
      required: true,
    },
    quantity: { type: Number, required: true },
    previousStock: { type: Number, required: true, min: 0 },
    newStock: { type: Number, required: true, min: 0 },
    notes: { type: String, trim: true },
    performedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export const StockTransaction = mongoose.model<IStockTransaction>(
  'StockTransaction',
  StockTransactionSchema
);
