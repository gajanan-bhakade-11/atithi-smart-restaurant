import { Request, Response } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { AddOn, Cart, FoodItem, ICartItem } from '../models';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { verifyTableQrToken } from '../services/qrService';
import { calculateCartTotals, validateAndComputeCouponDiscount } from '../services/pricingService';
import { roundCurrency } from '../utilities/sanitize';

export const addCartItemSchema = z.object({
  sessionId: z.string().min(6).max(120).optional(),
  tableNumber: z.string().optional(),
  qrToken: z.string().optional(),
  foodItemId: z.string().min(1),
  quantity: z.number().int().min(1).max(50).default(1),
  selectedAddOnIds: z.array(z.string()).default([]),
  customizations: z
    .array(
      z.object({
        groupName: z.string().min(1),
        optionLabel: z.string().min(1),
      })
    )
    .default([]),
  specialInstructions: z.string().max(300).optional(),
});

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(0).max(50),
  specialInstructions: z.string().max(300).optional(),
});

function getSessionId(req: Request): string {
  const headerVal = req.headers['x-session-id'];
  const bodySession = (req.body as { sessionId?: string })?.sessionId;
  const querySession = req.query.sessionId;
  const sid =
    (typeof headerVal === 'string' && headerVal.trim()) ||
    (typeof bodySession === 'string' && bodySession.trim()) ||
    (typeof querySession === 'string' && querySession.trim());

  if (!sid || sid.length < 6) {
    throw new AppError(400, 'Valid session ID is required', 'SESSION_ID_REQUIRED');
  }
  return sid;
}

async function recalculateAndSaveCart(cart: InstanceType<typeof Cart>) {
  const totals = await calculateCartTotals(cart.items, cart.couponCode);
  cart.subtotalInr = totals.subtotalInr;
  cart.discountInr = totals.discountInr;
  cart.couponCode = totals.appliedCouponCode;
  cart.taxRatePercent = totals.taxRatePercent;
  cart.taxInr = totals.taxInr;
  cart.serviceChargeInr = totals.serviceChargeInr;
  cart.grandTotalInr = totals.grandTotalInr;
  cart.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await cart.save();
  return cart;
}

export const getCart = asyncHandler(async (req: Request, res: Response) => {
  const sessionId = getSessionId(req);
  let cart = await Cart.findOne({ sessionId });
  if (!cart) {
    cart = await Cart.create({ sessionId, items: [] });
  }
  await recalculateAndSaveCart(cart);
  res.json({ success: true, data: cart });
});

export const addCartItem = asyncHandler(async (req: Request, res: Response) => {
  const sessionId = getSessionId(req);
  const payload = req.body as z.infer<typeof addCartItemSchema>;

  const food = await FoodItem.findById(payload.foodItemId);
  if (!food) {
    throw new AppError(404, 'Dish not found', 'DISH_NOT_FOUND');
  }
  if (!food.isAvailable) {
    throw new AppError(400, `"${food.name}" is currently unavailable`, 'DISH_UNAVAILABLE');
  }

  let cart = await Cart.findOne({ sessionId });
  if (!cart) {
    cart = new Cart({ sessionId, items: [] });
  }

  if (payload.tableNumber && payload.qrToken) {
    const { table, qrToken } = await verifyTableQrToken({
      tableNumber: payload.tableNumber,
      token: payload.qrToken,
    });
    cart.tableId = table._id as Types.ObjectId;
    cart.tableNumber = table.tableNumber;
    cart.qrTokenId = qrToken._id as Types.ObjectId;
  }

  // Resolve add-ons from database (never trust client price)
  const selectedAddOns: ICartItem['selectedAddOns'] = [];
  if (payload.selectedAddOnIds.length > 0) {
    const addOnDocs = await AddOn.find({
      _id: { $in: payload.selectedAddOnIds },
      isAvailable: true,
    });
    for (const addOn of addOnDocs) {
      selectedAddOns.push({
        addOnId: addOn._id as Types.ObjectId,
        name: addOn.name,
        priceInr: addOn.priceInr,
      });
    }
  }

  // Resolve customization options from dish schema in DB
  const resolvedCustomizations: ICartItem['customizations'] = [];
  for (const cust of payload.customizations) {
    const group = food.customizationOptions.find((g) => g.name === cust.groupName);
    const option = group?.options.find((o) => o.label === cust.optionLabel);
    if (group && option) {
      resolvedCustomizations.push({
        groupName: group.name,
        optionLabel: option.label,
        extraPriceInr: option.extraPriceInr,
      });
    }
  }

  const addOnSum = selectedAddOns.reduce((s, a) => s + a.priceInr, 0);
  const customSum = resolvedCustomizations.reduce((s, c) => s + c.extraPriceInr, 0);
  const unitEffective = roundCurrency(food.priceInr + addOnSum + customSum);

  // Merge if identical dish + addOns + customizations + instructions exist
  const signatureKey = JSON.stringify({
    f: String(food._id),
    a: selectedAddOns.map((a) => String(a.addOnId)).sort(),
    c: resolvedCustomizations.map((c) => `${c.groupName}:${c.optionLabel}`).sort(),
    i: (payload.specialInstructions || '').trim(),
  });

  const existing = cart.items.find((item) => {
    const k = JSON.stringify({
      f: String(item.foodItemId),
      a: item.selectedAddOns.map((a) => String(a.addOnId)).sort(),
      c: item.customizations.map((c) => `${c.groupName}:${c.optionLabel}`).sort(),
      i: (item.specialInstructions || '').trim(),
    });
    return k === signatureKey;
  });

  if (existing) {
    existing.quantity = Math.min(50, existing.quantity + payload.quantity);
    existing.unitPriceInr = food.priceInr;
    existing.itemTotalInr = roundCurrency(unitEffective * existing.quantity);
  } else {
    cart.items.push({
      foodItemId: food._id as Types.ObjectId,
      name: food.name,
      imageUrl: food.imageUrl,
      isVeg: food.isVeg,
      unitPriceInr: food.priceInr,
      quantity: payload.quantity,
      selectedAddOns,
      customizations: resolvedCustomizations,
      specialInstructions: payload.specialInstructions?.trim(),
      itemTotalInr: roundCurrency(unitEffective * payload.quantity),
    });
  }

  await recalculateAndSaveCart(cart);
  res.status(201).json({ success: true, data: cart });
});

export const updateCartItem = asyncHandler(async (req: Request, res: Response) => {
  const sessionId = getSessionId(req);
  const payload = req.body as z.infer<typeof updateCartItemSchema>;
  const cart = await Cart.findOne({ sessionId });
  if (!cart) {
    throw new AppError(404, 'Cart not found', 'CART_NOT_FOUND');
  }

  const itemIndex = cart.items.findIndex((i) => String(i._id) === req.params.itemId);
  if (itemIndex === -1) {
    throw new AppError(404, 'Cart item not found', 'CART_ITEM_NOT_FOUND');
  }

  if (payload.quantity <= 0) {
    cart.items.splice(itemIndex, 1);
  } else {
    const item = cart.items[itemIndex];
    const food = await FoodItem.findById(item.foodItemId);
    const basePrice = food ? food.priceInr : item.unitPriceInr;
    item.unitPriceInr = basePrice;
    item.quantity = payload.quantity;
    if (payload.specialInstructions !== undefined) {
      item.specialInstructions = payload.specialInstructions.trim();
    }
    const addOnSum = item.selectedAddOns.reduce((s, a) => s + a.priceInr, 0);
    const customSum = item.customizations.reduce((s, c) => s + c.extraPriceInr, 0);
    item.itemTotalInr = roundCurrency((basePrice + addOnSum + customSum) * item.quantity);
  }

  await recalculateAndSaveCart(cart);
  res.json({ success: true, data: cart });
});

export const removeCartItem = asyncHandler(async (req: Request, res: Response) => {
  const sessionId = getSessionId(req);
  const cart = await Cart.findOne({ sessionId });
  if (!cart) {
    throw new AppError(404, 'Cart not found', 'CART_NOT_FOUND');
  }
  cart.items = cart.items.filter((i) => String(i._id) !== req.params.itemId);
  await recalculateAndSaveCart(cart);
  res.json({ success: true, data: cart });
});

export const applyCartCoupon = asyncHandler(async (req: Request, res: Response) => {
  const sessionId = getSessionId(req);
  const { couponCode } = z.object({ couponCode: z.string().nullable() }).parse(req.body);
  const cart = await Cart.findOne({ sessionId });
  if (!cart || cart.items.length === 0) {
    throw new AppError(400, 'Add items to your cart before applying a coupon', 'EMPTY_CART');
  }

  if (!couponCode) {
    cart.couponCode = null;
    await recalculateAndSaveCart(cart);
    return res.json({ success: true, data: cart });
  }

  const subtotal = roundCurrency(cart.items.reduce((s, i) => s + i.itemTotalInr, 0));
  const { normalizedCode } = await validateAndComputeCouponDiscount(couponCode, subtotal);
  cart.couponCode = normalizedCode;
  await recalculateAndSaveCart(cart);

  res.json({ success: true, data: cart });
});

export const clearCart = asyncHandler(async (req: Request, res: Response) => {
  const sessionId = getSessionId(req);
  const cart = await Cart.findOne({ sessionId });
  if (cart) {
    cart.items = [];
    cart.couponCode = null;
    await recalculateAndSaveCart(cart);
  }
  res.json({ success: true, data: cart || { sessionId, items: [], grandTotalInr: 0 } });
});
