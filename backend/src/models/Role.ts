import mongoose, { Schema, Document } from 'mongoose';
import { UserRole } from '@atithi/shared';

export interface IRole extends Document {
  name: UserRole;
  description: string;
  permissions: string[];
  createdAt: Date;
  updatedAt: Date;
}

const RoleSchema = new Schema<IRole>(
  {
    name: {
      type: String,
      enum: Object.values(UserRole),
      required: true,
      unique: true,
    },
    description: { type: String, required: true, trim: true },
    permissions: [{ type: String, trim: true }],
  },
  { timestamps: true }
);

export const Role = mongoose.model<IRole>('Role', RoleSchema);
