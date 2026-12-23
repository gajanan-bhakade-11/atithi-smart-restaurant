import { Request, Response } from 'express';
import { z } from 'zod';
import { OrderPriority, OrderStatus, PaymentMethod } from '@atithi/shared';
import { Order, Payment } from '../models';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { formatPaginatedResult, getPagination } from '../utilities/pagination';
import { createOrderFromSession, transitionOrderStatus } from '../services/orderService';
import { recordAuditLog } from '../services/auditService';

export const placeOrderSchema = z.object({
  sessionId: z.string().min(6),
  tableNumber: z.string().min(2).max(16),
  qrToken: z.string().min(10),
  customerName: z.string().min(2).max(120),
  customerPhone: z
    .string()
    .regex(/^[0-9+\-\s]{8,16}$/, 'Enter a valid 10-digit Indian mobile number'),
  paymentMethod: z.enum([PaymentMethod.ONLINE, PaymentMethod.PAY_AT_COUNTER]),
  specialInstructions: z.string().max(500).optional(),
  couponCode: z.string().nullable().optional(),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(Object.values(OrderStatus) as [OrderStatus, ...OrderStatus[]]),
  note: z.string().max(300).optional(),
  priority: z.enum(Object.values(OrderPriority) as [OrderPriority, ...OrderPriority[]]).optional(),
});

export const placeOrder = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof placeOrderSchema>;
  const order = await createOrderFromSession({
    ...payload,
    userId: req.user?._id as never,
  });

  res.status(201).json({
    success: true,
    data: {
      order,
      trackingUrl: `/track/${order.orderNumber}?t=${order.trackingToken}`,
    },
  });
});

export const trackOrder = asyncHandler(async (req: Request, res: Response) => {
  const orderNumber = req.params.orderNumber.trim().toUpperCase();
  const trackingToken = typeof req.query.t === 'string' ? req.query.t.trim() : '';

  const order = await Order.findOne({ orderNumber }).populate('items').lean();
  if (!order) {
    throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
  }

  // Require tracking token unless an authenticated admin/kitchen user requests it
  const isStaff = Boolean(req.user && req.user.roleName !== 'CUSTOMER');
  if (!isStaff && (!trackingToken || trackingToken !== order.trackingToken)) {
    throw new AppError(403, 'Valid order tracking token is required', 'INVALID_TRACKING_TOKEN');
  }

  const payment = await Payment.findOne({ orderId: order._id })
    .select('gateway mode status transactionId razorpayPaymentId amountInr paidAt')
    .lean();

  const journeySteps = [
    OrderStatus.NEW,
    OrderStatus.ACCEPTED,
    OrderStatus.PREPARING,
    OrderStatus.READY,
    OrderStatus.SERVED,
  ];
  const currentIdx = journeySteps.indexOf(order.status);

  const journey = journeySteps.map((step, idx) => ({
    status: step,
    label:
      step === OrderStatus.NEW
        ? 'Order Received'
        : step === OrderStatus.ACCEPTED
          ? 'Order Confirmed'
          : step === OrderStatus.PREPARING
            ? 'Preparing'
            : step === OrderStatus.READY
              ? 'Ready'
              : 'Served',
    completed: currentIdx >= idx && currentIdx !== -1,
    current: order.status === step,
  }));

  res.json({
    success: true,
    data: {
      order: {
        _id: order._id,
        orderNumber: order.orderNumber,
        trackingToken: order.trackingToken,
        tableNumber: order.tableNumber,
        customerName: order.customerName,
        status: order.status,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        subtotalInr: order.subtotalInr,
        discountInr: order.discountInr,
        taxInr: order.taxInr,
        serviceChargeInr: order.serviceChargeInr,
        grandTotalInr: order.grandTotalInr,
        estimatedPrepMins: order.estimatedPrepMins,
        specialInstructions: order.specialInstructions,
        rejectionReason: order.rejectionReason,
        cancellationReason: order.cancellationReason,
        feedbackEligible: order.feedbackEligible,
        reviewSubmitted: order.reviewSubmitted,
        items: order.items,
        statusHistory: order.statusHistory,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      },
      payment,
      journey,
    },
  });
});

export const listOrders = asyncHandler(async (req: Request, res: Response) => {
  const pagination = getPagination(req.query, 100);
  const filter: Record<string, unknown> = {};

  if (req.query.status && typeof req.query.status === 'string') {
    const statuses = req.query.status.split(',').map((s) => s.trim().toUpperCase());
    filter.status = { $in: statuses };
  }
  if (req.query.tableNumber && typeof req.query.tableNumber === 'string') {
    filter.tableNumber = req.query.tableNumber.trim().toUpperCase();
  }
  if (req.query.q && typeof req.query.q === 'string' && req.query.q.trim()) {
    const q = req.query.q.trim();
    filter.$or = [
      { orderNumber: { $regex: q, $options: 'i' } },
      { customerName: { $regex: q, $options: 'i' } },
      { customerPhone: { $regex: q, $options: 'i' } },
      { tableNumber: { $regex: q, $options: 'i' } },
    ];
  }
  if (req.query.from || req.query.to) {
    filter.createdAt = {
      ...(req.query.from ? { $gte: new Date(String(req.query.from)) } : {}),
      ...(req.query.to ? { $lte: new Date(String(req.query.to)) } : {}),
    };
  }

  const [items, total] = await Promise.all([
    Order.find(filter)
      .populate('items')
      .sort({ createdAt: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Order.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: formatPaginatedResult(items, total, pagination),
  });
});

export const getOrderDetails = asyncHandler(async (req: Request, res: Response) => {
  const order = await Order.findById(req.params.id).populate('items').lean();
  if (!order) {
    throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
  }
  const payment = await Payment.findOne({ orderId: order._id }).lean();
  res.json({ success: true, data: { order, payment } });
});

export const updateOrderStatus = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof updateOrderStatusSchema>;
  const order = await transitionOrderStatus({
    orderId: req.params.id,
    nextStatus: payload.status,
    actorId: req.user?._id as never,
    actorRole: req.user?.roleName || 'STAFF',
    note: payload.note,
    priority: payload.priority,
  });

  await recordAuditLog({
    actorId: req.user?._id as never,
    actorRole: req.user?.roleName || 'STAFF',
    action: 'UPDATE_ORDER_STATUS',
    resourceType: 'Order',
    resourceId: String(order._id),
    details: { orderNumber: order.orderNumber, status: order.status, note: payload.note },
  });

  res.json({ success: true, data: order });
});
