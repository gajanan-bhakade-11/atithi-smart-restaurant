import mongoose, { Schema, Document, Types } from 'mongoose';
import { TableStatus } from '@atithi/shared';

export interface ITable extends Document {
  tableNumber: string;
  displayName: string;
  capacity: number;
  zone: string;
  status: TableStatus;
  activeOrderId?: Types.ObjectId | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const TableSchema = new Schema<ITable>(
  {
    tableNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    displayName: { type: String, required: true, trim: true },
    capacity: { type: Number, required: true, min: 1, max: 30, default: 4 },
    zone: { type: String, trim: true, default: 'Main Dining' },
    status: {
      type: String,
      enum: Object.values(TableStatus),
      default: TableStatus.AVAILABLE,
      index: true,
    },
    activeOrderId: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const Table = mongoose.model<ITable>('Table', TableSchema);
