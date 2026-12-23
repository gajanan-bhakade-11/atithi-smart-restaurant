import { Request, Response } from 'express';
import { z } from 'zod';
import { CouponType } from '@atithi/shared';
import { Coupon } from '../models';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { validateAndComputeCouponDiscount } from '../services/pricingService';
import { recordAuditLog } from '../services/auditService';

export const couponSchema = z.object({
  code: z.string().min(3).max(32),
  title: z.string().min(2).max(100),
  description: z.string().max(300).optional(),
  discountType: z.enum([CouponType.PERCENTAGE, CouponType.FIXED]),
  discountValue: z.number().positive(),
  maxDiscountInr: z.number().positive().nullable().optional(),
  minOrderAmountInr: z.number().min(0).default(0),
  startDate: z.string().or(z.date()),
  endDate: z.string().or(z.date()),
  usageLimit: z.number().int().positive().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const listActiveCoupons = asyncHandler(async (_req: Request, res: Response) => {
  const now = new Date();
  const coupons = await Coupon.find({
    isActive: true,
    startDate: { $lte: now },
    endDate: { $gte: now },
  })
    .sort({ createdAt: -1 })
    .lean();
  res.json({ success: true, data: coupons });
});

export const listAllCoupons = asyncHandler(async (_req: Request, res: Response) => {
  const coupons = await Coupon.find().sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: coupons });
});

export const validateCoupon = asyncHandler(async (req: Request, res: Response) => {
  const { code, subtotalInr } = z
    .object({
      code: z.string().min(1),
      subtotalInr: z.number().min(0),
    })
    .parse(req.body);

  const result = await validateAndComputeCouponDiscount(code, subtotalInr);
  res.json({
    success: true,
    data: {
      valid: true,
      code: result.normalizedCode,
      discountInr: result.discountInr,
      coupon: result.coupon,
    },
  });
});

export const createCoupon = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof couponSchema>;
  const coupon = await Coupon.create({
    ...payload,
    code: payload.code.trim().toUpperCase(),
    startDate: new Date(payload.startDate),
    endDate: new Date(payload.endDate),
    isSampleData: false,
  });

  await recordAuditLog({
    actorId: req.user?._id as never,
    actorRole: req.user?.roleName || 'ADMIN',
    action: 'CREATE_COUPON',
    resourceType: 'Coupon',
    resourceId: String(coupon._id),
    details: { code: coupon.code },
  });

  res.status(201).json({ success: true, data: coupon });
});

export const updateCoupon = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as Partial<z.infer<typeof couponSchema>>;
  const updates: Record<string, unknown> = { ...payload, isSampleData: false };
  if (payload.code) updates.code = payload.code.trim().toUpperCase();
  if (payload.startDate) updates.startDate = new Date(payload.startDate);
  if (payload.endDate) updates.endDate = new Date(payload.endDate);

  const coupon = await Coupon.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!coupon) {
    throw new AppError(404, 'Coupon not found', 'COUPON_NOT_FOUND');
  }
  res.json({ success: true, data: coupon });
});

export const deleteCoupon = asyncHandler(async (req: Request, res: Response) => {
  const deleted = await Coupon.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError(404, 'Coupon not found', 'COUPON_NOT_FOUND');
  }
  res.json({ success: true, message: 'Coupon deleted' });
});
