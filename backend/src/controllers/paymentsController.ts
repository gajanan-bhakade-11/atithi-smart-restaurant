import { Request, Response } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { OrderStatus, PaymentMethod, PaymentStatus } from '@atithi/shared';
import { Order, Payment } from '../models';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import {
  createGatewayOrder,
  generateTestPaymentSignature,
  initiateGatewayRefund,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../integrations/razorpay';
import { emitOrderStatusChanged, emitPaymentUpdated } from '../sockets/socketServer';
import {
  notifyOrderPlaced,
  notifyPaymentConfirmed,
  notifyPaymentFailed,
} from '../services/notificationService';
import { formatPaginatedResult, getPagination } from '../utilities/pagination';
import { recordAuditLog } from '../services/auditService';

export const createPaymentOrderSchema = z.object({
  orderId: z.string().min(1),
  trackingToken: z.string().min(1),
});

export const verifyPaymentSchema = z.object({
  orderId: z.string().min(1),
  trackingToken: z.string().min(1),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
  methodDetail: z.string().optional(),
});

export const simulateTestPaymentSchema = z.object({
  orderId: z.string().min(1),
  trackingToken: z.string().min(1),
  razorpayOrderId: z.string().min(1),
});

export const recordFailureSchema = z.object({
  orderId: z.string().min(1),
  trackingToken: z.string().min(1),
  reason: z.string().min(2).max(400),
  cancelled: z.boolean().optional(),
});

export const refundPaymentSchema = z.object({
  amountInr: z.number().positive().optional(),
  reason: z.string().min(3).max(400),
});

export const createRazorpayOrder = asyncHandler(async (req: Request, res: Response) => {
  const { orderId, trackingToken } = req.body as z.infer<typeof createPaymentOrderSchema>;
  const order = await Order.findById(orderId);
  if (!order) {
    throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
  }
  if (order.trackingToken !== trackingToken) {
    throw new AppError(403, 'Unauthorized payment request for order', 'INVALID_TRACKING_TOKEN');
  }
  if (order.paymentMethod !== PaymentMethod.ONLINE) {
    throw new AppError(400, 'Order is set to Pay at Counter', 'INVALID_PAYMENT_METHOD');
  }
  if (order.paymentStatus === PaymentStatus.PAID) {
    throw new AppError(400, 'Order is already paid', 'ALREADY_PAID');
  }

  // Idempotency: reuse existing pending Razorpay payment order if already created
  const existingPending = await Payment.findOne({
    orderId: order._id,
    gateway: 'RAZORPAY',
    status: PaymentStatus.PENDING,
  });

  if (existingPending && existingPending.razorpayOrderId) {
    const gatewayOrder = await createGatewayOrder({
      amountInr: order.grandTotalInr,
      receipt: order.orderNumber,
    }).catch(() => null);

    return res.json({
      success: true,
      data: {
        paymentId: existingPending._id,
        razorpayOrderId: existingPending.razorpayOrderId,
        amountPaise: existingPending.amountPaise,
        amountInr: existingPending.amountInr,
        currency: existingPending.currency,
        keyId: gatewayOrder?.keyId || 'rzp_test_sandbox_mode',
        mode: existingPending.mode,
        isSimulatedTestGateway: existingPending.razorpayOrderId.startsWith('order_test_'),
      },
    });
  }

  const gateway = await createGatewayOrder({
    amountInr: order.grandTotalInr,
    receipt: order.orderNumber,
    notes: {
      orderNumber: order.orderNumber,
      tableNumber: order.tableNumber,
    },
  });

  const payment = await Payment.create({
    orderId: order._id,
    orderNumber: order.orderNumber,
    gateway: 'RAZORPAY',
    mode: gateway.mode,
    razorpayOrderId: gateway.razorpayOrderId,
    amountInr: order.grandTotalInr,
    amountPaise: gateway.amountPaise,
    currency: gateway.currency,
    status: PaymentStatus.PENDING,
    idempotencyKey: `rzp_${order.orderNumber}_${gateway.razorpayOrderId}`,
  });

  res.status(201).json({
    success: true,
    data: {
      paymentId: payment._id,
      razorpayOrderId: gateway.razorpayOrderId,
      amountPaise: gateway.amountPaise,
      amountInr: order.grandTotalInr,
      currency: gateway.currency,
      keyId: gateway.keyId,
      mode: gateway.mode,
      isSimulatedTestGateway: gateway.isSimulatedTestGateway,
    },
  });
});

async function markPaymentSuccessful(params: {
  payment: InstanceType<typeof Payment>;
  order: InstanceType<typeof Order>;
  razorpayPaymentId: string;
  razorpaySignature?: string;
  methodDetail?: string;
}) {
  const wasAlreadyPaid = params.payment.status === PaymentStatus.PAID;

  params.payment.status = PaymentStatus.PAID;
  params.payment.razorpayPaymentId = params.razorpayPaymentId;
  if (params.razorpaySignature) {
    params.payment.razorpaySignature = params.razorpaySignature;
  }
  params.payment.transactionId = params.razorpayPaymentId;
  if (params.methodDetail) params.payment.methodDetail = params.methodDetail;
  if (!params.payment.paidAt) params.payment.paidAt = new Date();
  await params.payment.save();

  if (params.order.paymentStatus !== PaymentStatus.PAID) {
    params.order.paymentStatus = PaymentStatus.PAID;
    if (params.order.status === OrderStatus.NEW) {
      params.order.status = OrderStatus.ACCEPTED;
      params.order.acceptedAt = new Date();
      params.order.statusHistory.push({
        status: OrderStatus.ACCEPTED,
        role: 'PAYMENT_GATEWAY',
        note: `Online payment verified (${params.razorpayPaymentId})`,
        timestamp: new Date(),
      });
    }
    await params.order.save();
  }

  if (!wasAlreadyPaid) {
    const populatedOrder = await Order.findById(params.order._id).populate('items');
    emitPaymentUpdated({
      orderId: String(params.order._id),
      orderNumber: params.order.orderNumber,
      paymentStatus: PaymentStatus.PAID,
      transactionId: params.razorpayPaymentId,
    });
    if (populatedOrder) {
      emitOrderStatusChanged(populatedOrder.toObject() as unknown as Record<string, unknown>);
    }
    await Promise.allSettled([
      notifyPaymentConfirmed(params.order, params.payment),
      notifyOrderPlaced(params.order),
    ]);
  }
}

export const verifyPayment = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof verifyPaymentSchema>;
  const order = await Order.findById(payload.orderId);
  if (!order) {
    throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
  }
  if (order.trackingToken !== payload.trackingToken) {
    throw new AppError(403, 'Unauthorized payment verification', 'INVALID_TRACKING_TOKEN');
  }

  const payment = await Payment.findOne({
    orderId: order._id,
    razorpayOrderId: payload.razorpayOrderId,
  });
  if (!payment) {
    throw new AppError(404, 'Payment session not found', 'PAYMENT_NOT_FOUND');
  }

  // Idempotent return if already verified
  if (payment.status === PaymentStatus.PAID && payment.razorpayPaymentId === payload.razorpayPaymentId) {
    return res.json({
      success: true,
      idempotent: true,
      data: { order, payment },
    });
  }

  const valid = verifyRazorpayPaymentSignature({
    razorpayOrderId: payload.razorpayOrderId,
    razorpayPaymentId: payload.razorpayPaymentId,
    razorpaySignature: payload.razorpaySignature,
  });

  if (!valid) {
    payment.status = PaymentStatus.FAILED;
    payment.failureReason = 'Cryptographic signature verification failed';
    await payment.save();

    order.paymentStatus = PaymentStatus.FAILED;
    await order.save();
    await notifyPaymentFailed(order, 'Payment signature mismatch');

    throw new AppError(400, 'Invalid Razorpay payment signature', 'INVALID_PAYMENT_SIGNATURE');
  }

  await markPaymentSuccessful({
    payment,
    order,
    razorpayPaymentId: payload.razorpayPaymentId,
    razorpaySignature: payload.razorpaySignature,
    methodDetail: payload.methodDetail || 'online',
  });

  res.json({
    success: true,
    data: {
      order,
      payment,
    },
  });
});

// Test-mode helper endpoint that signs and verifies a simulated Razorpay payment ONLY in test mode
export const completeSimulatedTestPayment = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof simulateTestPaymentSchema>;
  const order = await Order.findById(payload.orderId);
  if (!order || order.trackingToken !== payload.trackingToken) {
    throw new AppError(403, 'Unauthorized order payment simulation', 'INVALID_TRACKING_TOKEN');
  }

  const payment = await Payment.findOne({
    orderId: order._id,
    razorpayOrderId: payload.razorpayOrderId,
  });
  if (!payment || payment.mode !== 'TEST') {
    throw new AppError(400, 'Test payment simulation is only allowed in TEST mode', 'TEST_MODE_ONLY');
  }

  const simulatedPaymentId = `pay_test_${crypto.randomBytes(6).toString('hex')}`;
  const signature = generateTestPaymentSignature({
    razorpayOrderId: payload.razorpayOrderId,
    razorpayPaymentId: simulatedPaymentId,
  });

  await markPaymentSuccessful({
    payment,
    order,
    razorpayPaymentId: simulatedPaymentId,
    razorpaySignature: signature,
    methodDetail: 'upi_test_mode',
  });

  res.json({
    success: true,
    data: {
      order,
      payment,
      testSignatureVerified: true,
    },
  });
});

export const recordPaymentFailure = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof recordFailureSchema>;
  const order = await Order.findById(payload.orderId);
  if (!order || order.trackingToken !== payload.trackingToken) {
    throw new AppError(403, 'Unauthorized request', 'INVALID_TRACKING_TOKEN');
  }

  const targetStatus = payload.cancelled ? PaymentStatus.CANCELLED : PaymentStatus.FAILED;
  const payment = await Payment.findOne({ orderId: order._id, gateway: 'RAZORPAY' }).sort({
    createdAt: -1,
  });
  if (payment && payment.status === PaymentStatus.PENDING) {
    payment.status = targetStatus;
    payment.failureReason = payload.reason;
    await payment.save();
  }

  if (order.paymentStatus === PaymentStatus.PENDING) {
    order.paymentStatus = targetStatus;
    await order.save();
  }

  emitPaymentUpdated({
    orderId: String(order._id),
    orderNumber: order.orderNumber,
    paymentStatus: targetStatus,
  });
  await notifyPaymentFailed(order, payload.reason);

  res.json({ success: true, data: { order, payment } });
});

export const handleRazorpayWebhook = asyncHandler(async (req: Request, res: Response) => {
  const signature = String(req.headers['x-razorpay-signature'] || '');
  const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body));

  if (!signature || !verifyRazorpayWebhookSignature(rawBody, signature)) {
    throw new AppError(401, 'Invalid Razorpay webhook signature', 'INVALID_WEBHOOK_SIGNATURE');
  }

  const eventPayload = JSON.parse(rawBody.toString('utf8')) as {
    event: string;
    id?: string;
    payload?: {
      payment?: {
        entity?: {
          id: string;
          order_id: string;
          method?: string;
          error_description?: string;
        };
      };
    };
  };

  const eventId =
    String(req.headers['x-razorpay-event-id'] || '') ||
    eventPayload.id ||
    `${eventPayload.event}_${eventPayload.payload?.payment?.entity?.id || Date.now()}`;

  const paymentEntity = eventPayload.payload?.payment?.entity;
  if (!paymentEntity?.order_id) {
    return res.json({ success: true, ignored: true, reason: 'No payment entity order_id' });
  }

  const payment = await Payment.findOne({ razorpayOrderId: paymentEntity.order_id });
  if (!payment) {
    return res.json({ success: true, ignored: true, reason: 'Payment order not tracked' });
  }

  // Duplicate webhook protection (idempotency check on eventId)
  const duplicateEvent = payment.webhookEvents.some((e) => e.eventId === eventId);
  if (duplicateEvent) {
    return res.json({
      success: true,
      idempotent: true,
      message: 'Duplicate webhook event ignored',
    });
  }

  payment.webhookEvents.push({
    eventId,
    eventType: eventPayload.event,
    receivedAt: new Date(),
    payloadSummary: `paymentId=${paymentEntity.id}`,
  });

  const order = await Order.findById(payment.orderId);

  if (eventPayload.event === 'payment.captured' || eventPayload.event === 'order.paid') {
    if (order) {
      await markPaymentSuccessful({
        payment,
        order,
        razorpayPaymentId: paymentEntity.id,
        methodDetail: paymentEntity.method,
      });
    } else {
      payment.status = PaymentStatus.PAID;
      await payment.save();
    }
  } else if (eventPayload.event === 'payment.failed') {
    payment.status = PaymentStatus.FAILED;
    payment.failureReason = paymentEntity.error_description || 'Webhook payment.failed';
    await payment.save();
    if (order && order.paymentStatus !== PaymentStatus.PAID) {
      order.paymentStatus = PaymentStatus.FAILED;
      await order.save();
      await notifyPaymentFailed(order, payment.failureReason);
    }
  } else {
    await payment.save();
  }

  res.json({ success: true, processed: true, eventId });
});

export const markCounterPaymentPaid = asyncHandler(async (req: Request, res: Response) => {
  const payment = await Payment.findById(req.params.paymentId);
  if (!payment) {
    throw new AppError(404, 'Payment record not found', 'PAYMENT_NOT_FOUND');
  }

  payment.status = PaymentStatus.PAID;
  payment.paidAt = new Date();
  payment.transactionId = payment.transactionId || `COUNTER-${Date.now()}`;
  await payment.save();

  const order = await Order.findById(payment.orderId);
  if (order) {
    order.paymentStatus = PaymentStatus.PAID;
    await order.save();
    emitPaymentUpdated({
      orderId: String(order._id),
      orderNumber: order.orderNumber,
      paymentStatus: PaymentStatus.PAID,
      transactionId: payment.transactionId,
    });
    await notifyPaymentConfirmed(order, payment);
  }

  await recordAuditLog({
    actorId: req.user?._id as never,
    actorRole: req.user?.roleName || 'ADMIN',
    action: 'MARK_COUNTER_PAID',
    resourceType: 'Payment',
    resourceId: String(payment._id),
    details: { orderNumber: payment.orderNumber, amountInr: payment.amountInr },
  });

  res.json({ success: true, data: { payment, order } });
});

export const refundPayment = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof refundPaymentSchema>;
  const payment = await Payment.findById(req.params.paymentId);
  if (!payment) {
    throw new AppError(404, 'Payment not found', 'PAYMENT_NOT_FOUND');
  }
  if (payment.status !== PaymentStatus.PAID && payment.status !== PaymentStatus.PARTIALLY_REFUNDED) {
    throw new AppError(400, 'Only paid transactions can be refunded', 'NOT_REFUNDABLE');
  }

  const alreadyRefunded = payment.refunds.reduce((s, r) => s + r.amountInr, 0);
  const maxRefundable = Math.round((payment.amountInr - alreadyRefunded) * 100) / 100;
  const refundAmount = payload.amountInr ?? maxRefundable;

  if (refundAmount <= 0 || refundAmount > maxRefundable) {
    throw new AppError(400, `Refund amount must be between ₹1 and ₹${maxRefundable}`, 'INVALID_REFUND_AMOUNT');
  }

  let gatewayResult = { refundId: `rfnd_counter_${Date.now()}`, status: 'processed', simulated: true };
  if (payment.gateway === 'RAZORPAY' && payment.razorpayPaymentId) {
    gatewayResult = await initiateGatewayRefund({
      razorpayPaymentId: payment.razorpayPaymentId,
      amountInr: refundAmount,
      notes: { reason: payload.reason, orderNumber: payment.orderNumber },
    });
  }

  payment.refunds.push({
    refundId: gatewayResult.refundId,
    amountInr: refundAmount,
    reason: payload.reason,
    status: gatewayResult.status,
    initiatedBy: req.user?._id as never,
    createdAt: new Date(),
  });

  const totalRefunded = alreadyRefunded + refundAmount;
  const fullRefund = totalRefunded >= payment.amountInr - 0.01;
  payment.status = fullRefund ? PaymentStatus.REFUNDED : PaymentStatus.PARTIALLY_REFUNDED;
  await payment.save();

  const order = await Order.findById(payment.orderId);
  if (order) {
    order.paymentStatus = payment.status;
    await order.save();
  }

  await recordAuditLog({
    actorId: req.user?._id as never,
    actorRole: req.user?.roleName || 'ADMIN',
    action: 'REFUND_PAYMENT',
    resourceType: 'Payment',
    resourceId: String(payment._id),
    details: { refundId: gatewayResult.refundId, amountInr: refundAmount, reason: payload.reason },
  });

  res.json({ success: true, data: { payment, order } });
});

export const listPayments = asyncHandler(async (req: Request, res: Response) => {
  const pagination = getPagination(req.query);
  const filter: Record<string, unknown> = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.gateway) filter.gateway = req.query.gateway;

  const [items, total] = await Promise.all([
    Payment.find(filter)
      .sort({ createdAt: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Payment.countDocuments(filter),
  ]);

  res.json({ success: true, data: formatPaginatedResult(items, total, pagination) });
});
