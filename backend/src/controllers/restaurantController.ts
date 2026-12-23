import { Request, Response } from 'express';
import { z } from 'zod';
import { Restaurant } from '../models';
import { env, getIntegrationStatus } from '../config/env';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { recordAuditLog } from '../services/auditService';

export const updateRestaurantSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  tagline: z.string().min(2).max(200).optional(),
  address: z.string().min(3).max(400).optional(),
  phone: z.string().min(5).max(80).optional(),
  email: z.string().email().optional(),
  openingHours: z
    .array(
      z.object({
        day: z.string().min(2),
        hours: z.string().min(2),
        isOpen: z.boolean(),
      })
    )
    .optional(),
  gstRatePercent: z.number().min(0).max(28).optional(),
  serviceChargePercent: z.number().min(0).max(20).optional(),
  aboutSummary: z.string().min(10).max(2000).optional(),
  whyChoosePoints: z
    .array(
      z.object({
        title: z.string().min(2),
        description: z.string().min(2),
      })
    )
    .optional(),
  galleryImages: z
    .array(
      z.object({
        url: z.string().min(1),
        caption: z.string().min(1),
      })
    )
    .optional(),
  isContactConfigured: z.boolean().optional(),
  isSampleData: z.boolean().optional(),
});

export const getRestaurantConfig = asyncHandler(async (_req: Request, res: Response) => {
  const restaurant = await Restaurant.findOne({ slug: 'atithi-latur' }).lean();
  const integrations = getIntegrationStatus();

  if (!restaurant) {
    return res.json({
      success: true,
      data: {
        name: 'Atithi Restaurant',
        tagline: 'Warm Indian Hospitality in Latur',
        city: 'Latur',
        state: 'Maharashtra',
        country: 'India',
        address: 'Configurable in Admin Settings, Latur, Maharashtra',
        phone: 'Configure in Admin Settings',
        email: 'configure@atithi.example',
        openingHours: [],
        gstRatePercent: 5,
        serviceChargePercent: 0,
        currency: 'INR',
        aboutSummary: 'Configure restaurant introduction in Admin Settings.',
        whyChoosePoints: [],
        galleryImages: [],
        isContactConfigured: false,
        isSampleData: true,
        razorpayMode: env.razorpayMode,
        whatsappConnected: integrations.whatsapp.configured,
      },
    });
  }

  res.json({
    success: true,
    data: {
      ...restaurant,
      razorpayMode: env.razorpayMode,
      whatsappConnected: integrations.whatsapp.configured,
    },
  });
});

export const updateRestaurantConfig = asyncHandler(async (req: Request, res: Response) => {
  const updates = req.body as z.infer<typeof updateRestaurantSchema>;
  const restaurant = await Restaurant.findOneAndUpdate(
    { slug: 'atithi-latur' },
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!restaurant) {
    throw new AppError(404, 'Restaurant profile not found', 'RESTAURANT_NOT_FOUND');
  }

  await recordAuditLog({
    actorId: req.user?._id as never,
    actorRole: req.user?.roleName || 'ADMIN',
    action: 'UPDATE_RESTAURANT_CONFIG',
    resourceType: 'Restaurant',
    resourceId: String(restaurant._id),
    details: { updatedFields: Object.keys(updates) },
  });

  res.json({
    success: true,
    data: restaurant,
  });
});
