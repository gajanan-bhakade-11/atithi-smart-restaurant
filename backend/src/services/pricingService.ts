import { CouponType } from '@atithi/shared';
import { Coupon, ICoupon, ICartItem, Restaurant } from '../models';
import { roundCurrency } from '../utilities/sanitize';
import { AppError } from '../middleware/errorHandler';

export async function getTaxConfiguration(): Promise<{
  gstRatePercent: number;
  serviceChargePercent: number;
}> {
  const restaurant = await Restaurant.findOne({ slug: 'atithi-latur' })
    .select('gstRatePercent serviceChargePercent')
    .lean();
  return {
    gstRatePercent: restaurant?.gstRatePercent ?? 5,
    serviceChargePercent: restaurant?.serviceChargePercent ?? 0,
  };
}

export async function validateAndComputeCouponDiscount(
  couponCode: string | null | undefined,
  subtotalInr: number
): Promise<{ coupon: ICoupon | null; discountInr: number; normalizedCode: string | null }> {
  if (!couponCode || !couponCode.trim()) {
    return { coupon: null, discountInr: 0, normalizedCode: null };
  }

  const normalizedCode = couponCode.trim().toUpperCase();
  const coupon = await Coupon.findOne({ code: normalizedCode });
  if (!coupon || !coupon.isActive) {
    throw new AppError(400, `Coupon code "${normalizedCode}" is invalid or inactive`, 'INVALID_COUPON');
  }

  const now = new Date();
  if (now < coupon.startDate || now > coupon.endDate) {
    throw new AppError(400, `Coupon "${normalizedCode}" is expired or not yet active`, 'COUPON_EXPIRED');
  }

  if (coupon.usageLimit !== null && coupon.usageLimit !== undefined && coupon.usedCount >= coupon.usageLimit) {
    throw new AppError(400, `Coupon "${normalizedCode}" usage limit reached`, 'COUPON_EXHAUSTED');
  }

  if (subtotalInr < coupon.minOrderAmountInr) {
    throw new AppError(
      400,
      `Minimum order amount of ₹${coupon.minOrderAmountInr} required for coupon "${normalizedCode}"`,
      'COUPON_MIN_ORDER_NOT_MET'
    );
  }

  let discountInr = 0;
  if (coupon.discountType === CouponType.PERCENTAGE) {
    discountInr = roundCurrency((subtotalInr * coupon.discountValue) / 100);
    if (coupon.maxDiscountInr !== null && coupon.maxDiscountInr !== undefined) {
      discountInr = Math.min(discountInr, coupon.maxDiscountInr);
    }
  } else {
    discountInr = roundCurrency(coupon.discountValue);
  }

  discountInr = Math.min(discountInr, subtotalInr);
  return { coupon, discountInr, normalizedCode };
}

export async function calculateCartTotals(
  items: ICartItem[],
  couponCode?: string | null
): Promise<{
  subtotalInr: number;
  discountInr: number;
  appliedCouponCode: string | null;
  taxRatePercent: number;
  taxInr: number;
  serviceChargeInr: number;
  grandTotalInr: number;
}> {
  const subtotalInr = roundCurrency(
    items.reduce((sum, item) => sum + item.itemTotalInr, 0)
  );

  let discountInr = 0;
  let appliedCouponCode: string | null = null;

  if (couponCode && items.length > 0) {
    try {
      const couponResult = await validateAndComputeCouponDiscount(couponCode, subtotalInr);
      discountInr = couponResult.discountInr;
      appliedCouponCode = couponResult.normalizedCode;
    } catch {
      discountInr = 0;
      appliedCouponCode = null;
    }
  }

  const taxableBase = Math.max(0, roundCurrency(subtotalInr - discountInr));
  const { gstRatePercent, serviceChargePercent } = await getTaxConfiguration();
  const taxInr = roundCurrency((taxableBase * gstRatePercent) / 100);
  const serviceChargeInr = roundCurrency((taxableBase * serviceChargePercent) / 100);
  const grandTotalInr = roundCurrency(taxableBase + taxInr + serviceChargeInr);

  return {
    subtotalInr,
    discountInr,
    appliedCouponCode,
    taxRatePercent: gstRatePercent,
    taxInr,
    serviceChargeInr,
    grandTotalInr,
  };
}
