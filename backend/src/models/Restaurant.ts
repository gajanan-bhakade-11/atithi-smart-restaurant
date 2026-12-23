import mongoose, { Schema, Document } from 'mongoose';

export interface IRestaurant extends Document {
  slug: string;
  name: string;
  tagline: string;
  city: string;
  state: string;
  country: string;
  address: string;
  phone: string;
  email: string;
  openingHours: Array<{ day: string; hours: string; isOpen: boolean }>;
  gstRatePercent: number;
  serviceChargePercent: number;
  currency: string;
  aboutSummary: string;
  whyChoosePoints: Array<{ title: string; description: string }>;
  galleryImages: Array<{ url: string; caption: string }>;
  isContactConfigured: boolean;
  isSampleData: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const RestaurantSchema = new Schema<IRestaurant>(
  {
    slug: { type: String, required: true, unique: true, default: 'atithi-latur' },
    name: { type: String, required: true, trim: true },
    tagline: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true, default: 'India' },
    address: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    openingHours: [
      {
        day: { type: String, required: true },
        hours: { type: String, required: true },
        isOpen: { type: Boolean, default: true },
      },
    ],
    gstRatePercent: { type: Number, required: true, min: 0, max: 28, default: 5 },
    serviceChargePercent: { type: Number, required: true, min: 0, max: 20, default: 0 },
    currency: { type: String, default: 'INR' },
    aboutSummary: { type: String, required: true },
    whyChoosePoints: [
      {
        title: { type: String, required: true },
        description: { type: String, required: true },
      },
    ],
    galleryImages: [
      {
        url: { type: String, required: true },
        caption: { type: String, required: true },
      },
    ],
    isContactConfigured: { type: Boolean, default: false },
    isSampleData: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Restaurant = mongoose.model<IRestaurant>('Restaurant', RestaurantSchema);
