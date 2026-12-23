import mongoose, { Types } from 'mongoose';
import {
  ALLOWED_ORDER_TRANSITIONS,
  OrderPriority,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  TableStatus,
} from '@atithi/shared';
import {
  Cart,
  Coupon,
  FoodItem,
  IOrder,
  Order,
  OrderItem,
  Payment,
  Table,
} from '../models';
import { AppError } from '../middleware/errorHandler';
import { generateOrderNumber, generateSecureToken } from '../utilities/crypto';
import { verifyTableQrToken } from './qrService';
import { calculateCartTotals, validateAndComputeCouponDiscount } from './pricingService';
import { emitOrderCreated, emitOrderStatusChanged, emitTableUpdated } from '../sockets/socketServer';
import { notifyOrderPlaced, notifyOrderStatusChange } from './notificationService';
import { roundCurrency } from '../utilities/sanitize';

export async function createOrderFromSession(params: {
  sessionId: string;
  tableNumber: string;
  qrToken: string;
  customerName: string;
  customerPhone: string;
  paymentMethod: PaymentMethod;
  specialInstructions?: string;
  couponCode?: string | null;
  userId?: Types.ObjectId | null;
}): Promise<IOrder> {
  // 1. Cryptographically verify QR token & table status on backend
  const { table, qrToken } = await verifyTableQrToken({
    tableNumber: params.tableNumber,
    token: params.qrToken,
  });

  // 2. Load cart and verify non-empty
  const cart = await Cart.findOne({ sessionId: params.sessionId });
  if (!cart || cart.items.length === 0) {
    throw new AppError(400, 'Your cart is empty. Add dishes before placing an order.', 'EMPTY_CART');
  }

  // 3. Re-verify every dish in DB (availability, live price, add-ons, customizations)
  const foodIds = cart.items.map((i) => i.foodItemId);
  const foodDocs = await FoodItem.find({ _id: { $in: foodIds } }).populate('addOns');
  const foodMap = new Map(foodDocs.map((f) => [String(f._id), f]));

  let maxPrepMins = 15;
  const verifiedItemsPayload: Array<{
    foodItemId: Types.ObjectId;
    nameSnapshot: string;
    imageUrlSnapshot?: string;
    unitPriceSnapshotInr: number;
    isVegSnapshot: boolean;
    quantity: number;
    selectedAddOnsSnapshot: Array<{ addOnId: Types.ObjectId; name: string; priceInr: number }>;
    customizationsSnapshot: Array<{ groupName: string; optionLabel: string; extraPriceInr: number }>;
    specialInstructions?: string;
    lineTotalInr: number;
  }> = [];

  for (const cartItem of cart.items) {
    const food = foodMap.get(String(cartItem.foodItemId));
    if (!food) {
      throw new AppError(400, `Dish "${cartItem.name}" no longer exists`, 'DISH_NOT_FOUND');
    }
    if (!food.isAvailable) {
      throw new AppError(
        400,
        `Dish "${food.name}" is currently unavailable`,
        'DISH_UNAVAILABLE'
      );
    }

    maxPrepMins = Math.max(maxPrepMins, food.preparationTimeMins || 15);

    const addOnTotal = cartItem.selectedAddOns.reduce((sum, a) => sum + a.priceInr, 0);
    const customTotal = cartItem.customizations.reduce((sum, c) => sum + c.extraPriceInr, 0);
    const unitEffectivePrice = roundCurrency(food.priceInr + addOnTotal + customTotal);
    const lineTotalInr = roundCurrency(unitEffectivePrice * cartItem.quantity);

    verifiedItemsPayload.push({
      foodItemId: food._id as Types.ObjectId,
      nameSnapshot: food.name,
      imageUrlSnapshot: food.imageUrl,
      unitPriceSnapshotInr: food.priceInr,
      isVegSnapshot: food.isVeg,
      quantity: cartItem.quantity,
      selectedAddOnsSnapshot: cartItem.selectedAddOns,
      customizationsSnapshot: cartItem.customizations,
      specialInstructions: cartItem.specialInstructions,
      lineTotalInr,
    });
  }

  // 4. Recompute totals strictly server-side
  const effectiveCoupon = params.couponCode !== undefined ? params.couponCode : cart.couponCode;
  if (effectiveCoupon) {
    const tempSubtotal = roundCurrency(
      verifiedItemsPayload.reduce((sum, i) => sum + i.lineTotalInr, 0)
    );
    await validateAndComputeCouponDiscount(effectiveCoupon, tempSubtotal);
  }

  const cartItemsNormalized = verifiedItemsPayload.map((v) => ({
    ...v,
    name: v.nameSnapshot,
    unitPriceInr: v.unitPriceSnapshotInr,
    isVeg: v.isVegSnapshot,
    selectedAddOns: v.selectedAddOnsSnapshot,
    customizations: v.customizationsSnapshot,
    itemTotalInr: v.lineTotalInr,
  }));

  const totals = await calculateCartTotals(cartItemsNormalized, effectiveCoupon);

  // 5. Generate atomically sequential, concurrency-safe order number and tracking token
  const now = new Date();
  const dateKey = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const counterResult = await mongoose.connection
    .collection('counters')
    .findOneAndUpdate(
      { _id: `order_${dateKey}` as unknown as mongoose.Types.ObjectId },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' }
    );
  const seqNum = Number((counterResult as { seq?: number } | null)?.seq || 1);
  let orderNumber = generateOrderNumber(seqNum);
  if (await Order.exists({ orderNumber })) {
    orderNumber = generateOrderNumber();
  }
  const trackingToken = generateSecureToken(16);

  // 6. Create Order and immutable OrderItem snapshots
  const order = await Order.create({
    orderNumber,
    trackingToken,
    tableId: table._id,
    tableNumber: table.tableNumber,
    qrTokenId: qrToken._id,
    customerName: params.customerName.trim(),
    customerPhone: params.customerPhone.trim(),
    userId: params.userId || null,
    items: [],
    status: OrderStatus.NEW,
    paymentMethod: params.paymentMethod,
    paymentStatus: PaymentStatus.PENDING,
    subtotalInr: totals.subtotalInr,
    taxRatePercent: totals.taxRatePercent,
    taxInr: totals.taxInr,
    serviceChargeInr: totals.serviceChargeInr,
    discountInr: totals.discountInr,
    couponCode: totals.appliedCouponCode,
    grandTotalInr: totals.grandTotalInr,
    estimatedPrepMins: maxPrepMins,
    priority: OrderPriority.NORMAL,
    specialInstructions: params.specialInstructions?.trim(),
    statusHistory: [
      {
        status: OrderStatus.NEW,
        role: 'CUSTOMER',
        note: `Order placed via QR (${params.paymentMethod})`,
        timestamp: new Date(),
      },
    ],
  });

  const createdOrderItems = await OrderItem.insertMany(
    verifiedItemsPayload.map((item) => ({
      ...item,
      orderId: order._id,
    }))
  );

  order.items = createdOrderItems.map((oi) => oi._id as Types.ObjectId);
  await order.save();

  if (totals.appliedCouponCode) {
    await Coupon.updateOne({ code: totals.appliedCouponCode }, { $inc: { usedCount: 1 } });
  }

  // 7. Create Counter payment record immediately for PAY_AT_COUNTER
  if (params.paymentMethod === PaymentMethod.PAY_AT_COUNTER) {
    await Payment.create({
      orderId: order._id,
      orderNumber: order.orderNumber,
      gateway: 'COUNTER',
      mode: 'COUNTER',
      amountInr: order.grandTotalInr,
      amountPaise: Math.round(order.grandTotalInr * 100),
      currency: 'INR',
      status: PaymentStatus.PENDING,
      methodDetail: 'pay_at_counter',
    });
  }

  // 8. Occupy table & clear cart
  table.status = TableStatus.OCCUPIED;
  table.activeOrderId = order._id as Types.ObjectId;
  await table.save();

  cart.items = [];
  cart.couponCode = null;
  cart.discountInr = 0;
  cart.subtotalInr = 0;
  cart.taxInr = 0;
  cart.serviceChargeInr = 0;
  cart.grandTotalInr = 0;
  await cart.save();

  const populatedOrder = await Order.findById(order._id).populate('items');
  const orderPlain = populatedOrder?.toObject() || order.toObject();

  emitOrderCreated(orderPlain as unknown as Record<string, unknown>);
  emitTableUpdated(table.toObject() as unknown as Record<string, unknown>);

  // For Pay at Counter, confirm kitchen & customer immediately; for Online payment, notify when payment verifies
  if (params.paymentMethod === PaymentMethod.PAY_AT_COUNTER) {
    await notifyOrderPlaced(order);
  }

  return populatedOrder || order;
}

export async function transitionOrderStatus(params: {
  orderId: string;
  nextStatus: OrderStatus;
  actorId?: Types.ObjectId | string;
  actorRole: string;
  note?: string;
  priority?: OrderPriority;
}): Promise<IOrder> {
  const order = await Order.findById(params.orderId);
  if (!order) {
    throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
  }

  if (params.priority && params.nextStatus === order.status) {
    order.priority = params.priority;
    await order.save();
    const populated = await Order.findById(order._id).populate('items');
    emitOrderStatusChanged((populated || order).toObject() as unknown as Record<string, unknown>);
    return populated || order;
  }

  const allowed = ALLOWED_ORDER_TRANSITIONS[order.status] || [];
  if (!allowed.includes(params.nextStatus)) {
    throw new AppError(
      400,
      `Cannot transition order from ${order.status} to ${params.nextStatus}`,
      'INVALID_STATUS_TRANSITION'
    );
  }

  if (params.nextStatus === OrderStatus.REJECTED && !params.note?.trim()) {
    throw new AppError(400, 'Rejection reason is required', 'REJECTION_REASON_REQUIRED');
  }

  order.status = params.nextStatus;
  if (params.priority) {
    order.priority = params.priority;
  }

  const now = new Date();
  if (params.nextStatus === OrderStatus.ACCEPTED) order.acceptedAt = now;
  if (params.nextStatus === OrderStatus.PREPARING) order.preparingAt = now;
  if (params.nextStatus === OrderStatus.READY) order.readyAt = now;
  if (params.nextStatus === OrderStatus.SERVED) {
    order.servedAt = now;
    order.feedbackEligible = true;
  }
  if (params.nextStatus === OrderStatus.REJECTED) order.rejectionReason = params.note?.trim();
  if (params.nextStatus === OrderStatus.CANCELLED) {
    order.cancelledAt = now;
    order.cancellationReason = params.note?.trim() || 'Cancelled by staff';
  }

  order.statusHistory.push({
    status: params.nextStatus,
    changedBy: params.actorId ? new Types.ObjectId(String(params.actorId)) : null,
    role: params.actorRole,
    note: params.note?.trim(),
    timestamp: now,
  });

  await order.save();

  // Release table if terminal state and no other active order on that table
  if (
    [OrderStatus.SERVED, OrderStatus.CANCELLED, OrderStatus.REJECTED].includes(params.nextStatus)
  ) {
    const otherActive = await Order.findOne({
      tableId: order.tableId,
      _id: { $ne: order._id },
      status: {
        $in: [OrderStatus.NEW, OrderStatus.ACCEPTED, OrderStatus.PREPARING, OrderStatus.READY],
      },
    });
    const table = await Table.findById(order.tableId);
    if (table && table.status !== TableStatus.DISABLED) {
      table.activeOrderId = otherActive ? (otherActive._id as Types.ObjectId) : null;
      table.status = otherActive ? TableStatus.OCCUPIED : TableStatus.AVAILABLE;
      await table.save();
      emitTableUpdated(table.toObject() as unknown as Record<string, unknown>);
    }
  }

  const populated = await Order.findById(order._id).populate('items');
  emitOrderStatusChanged((populated || order).toObject() as unknown as Record<string, unknown>);
  await notifyOrderStatusChange(order);

  return populated || order;
}
