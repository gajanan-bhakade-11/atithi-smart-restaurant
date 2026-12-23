import { Request, Response } from 'express';
import { z } from 'zod';
import { OrderStatus, ReviewStatus } from '@atithi/shared';
import { Order, Review } from '../models';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { formatPaginatedResult, getPagination } from '../utilities/pagination';
import { emitReviewCreated } from '../sockets/socketServer';
import { recordAuditLog } from '../services/auditService';

const ratingField = z.number().int().min(1).max(5);

export const createReviewSchema = z.object({
  orderNumber: z.string().min(3),
  trackingToken: z.string().min(5),
  customerName: z.string().min(2).max(120).optional(),
  ratings: z.object({
    foodQuality: ratingField,
    taste: ratingField,
    service: ratingField,
    cleanliness: ratingField,
    overall: ratingField,
  }),
  comment: z.string().min(3).max(1200),
});

export const moderateReviewSchema = z.object({
  status: z.enum(Object.values(ReviewStatus) as [ReviewStatus, ...ReviewStatus[]]).optional(),
  adminReply: z.string().max(1000).optional(),
  reportReason: z.string().max(400).optional(),
});

export const listPublicReviews = asyncHandler(async (req: Request, res: Response) => {
  const limit = Math.min(50, Number(req.query.limit) || 12);
  const reviews = await Review.find({ status: ReviewStatus.APPROVED })
    .sort({ createdAt: -1 })
    .limit(limit)
    .select('orderNumber tableNumber customerName ratings comment adminReply repliedAt isSampleData createdAt')
    .lean();

  const statsAgg = await Review.aggregate([
    { $match: { status: ReviewStatus.APPROVED } },
    {
      $group: {
        _id: null,
        totalApproved: { $sum: 1 },
        avgOverall: { $avg: '$ratings.overall' },
        avgFoodQuality: { $avg: '$ratings.foodQuality' },
        avgTaste: { $avg: '$ratings.taste' },
        avgService: { $avg: '$ratings.service' },
        avgCleanliness: { $avg: '$ratings.cleanliness' },
      },
    },
  ]);

  res.json({
    success: true,
    data: {
      reviews,
      summary: statsAgg[0] || {
        totalApproved: 0,
        avgOverall: 0,
        avgFoodQuality: 0,
        avgTaste: 0,
        avgService: 0,
        avgCleanliness: 0,
      },
    },
  });
});

export const checkFeedbackEligibility = asyncHandler(async (req: Request, res: Response) => {
  const orderNumber = req.params.orderNumber.trim().toUpperCase();
  const token = String(req.query.t || '').trim();

  const order = await Order.findOne({ orderNumber }).lean();
  if (!order) {
    throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
  }
  if (!token || token !== order.trackingToken) {
    throw new AppError(403, 'Valid order tracking token is required', 'INVALID_TRACKING_TOKEN');
  }

  res.json({
    success: true,
    data: {
      orderNumber: order.orderNumber,
      tableNumber: order.tableNumber,
      customerName: order.customerName,
      status: order.status,
      eligible: order.status === OrderStatus.SERVED && !order.reviewSubmitted,
      alreadySubmitted: order.reviewSubmitted,
    },
  });
});

export const submitReview = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof createReviewSchema>;
  const orderNumber = payload.orderNumber.trim().toUpperCase();

  const order = await Order.findOne({ orderNumber });
  if (!order) {
    throw new AppError(404, 'Order not found', 'ORDER_NOT_FOUND');
  }
  if (order.trackingToken !== payload.trackingToken) {
    throw new AppError(403, 'Unauthorized review submission for order', 'INVALID_TRACKING_TOKEN');
  }
  if (order.status !== OrderStatus.SERVED) {
    throw new AppError(
      400,
      'Feedback can be submitted once your order has been served',
      'ORDER_NOT_SERVED'
    );
  }
  if (order.reviewSubmitted) {
    throw new AppError(409, 'Feedback has already been submitted for this order', 'REVIEW_EXISTS');
  }

  // Honest positive or negative reviews are stored identically; never filter or redirect based on rating
  const review = await Review.create({
    orderId: order._id,
    orderNumber: order.orderNumber,
    tableNumber: order.tableNumber,
    customerName: payload.customerName?.trim() || order.customerName,
    customerPhone: order.customerPhone,
    ratings: payload.ratings,
    comment: payload.comment.trim(),
    status: ReviewStatus.PENDING,
    isSampleData: false,
  });

  order.reviewSubmitted = true;
  await order.save();

  emitReviewCreated(review.toObject() as unknown as Record<string, unknown>);

  res.status(201).json({
    success: true,
    data: review,
  });
});

export const listAdminReviews = asyncHandler(async (req: Request, res: Response) => {
  const pagination = getPagination(req.query);
  const filter: Record<string, unknown> = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.minRating) {
    filter['ratings.overall'] = { $gte: Number(req.query.minRating) };
  }
  if (req.query.maxRating) {
    filter['ratings.overall'] = {
      ...(typeof filter['ratings.overall'] === 'object' ? filter['ratings.overall'] : {}),
      $lte: Number(req.query.maxRating),
    };
  }

  const [items, total, analytics] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Review.countDocuments(filter),
    Review.aggregate([
      {
        $group: {
          _id: null,
          totalReviews: { $sum: 1 },
          avgOverall: { $avg: '$ratings.overall' },
          avgFoodQuality: { $avg: '$ratings.foodQuality' },
          avgTaste: { $avg: '$ratings.taste' },
          avgService: { $avg: '$ratings.service' },
          avgCleanliness: { $avg: '$ratings.cleanliness' },
        },
      },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      ...formatPaginatedResult(items, total, pagination),
      analytics: analytics[0] || {
        totalReviews: 0,
        avgOverall: 0,
        avgFoodQuality: 0,
        avgTaste: 0,
        avgService: 0,
        avgCleanliness: 0,
      },
    },
  });
});

export const moderateReview = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof moderateReviewSchema>;
  const review = await Review.findById(req.params.id);
  if (!review) {
    throw new AppError(404, 'Review not found', 'REVIEW_NOT_FOUND');
  }

  if (payload.status) review.status = payload.status;
  if (payload.reportReason !== undefined) review.reportReason = payload.reportReason;
  if (payload.adminReply !== undefined) {
    review.adminReply = payload.adminReply.trim();
    review.repliedBy = req.user?._id as never;
    review.repliedAt = new Date();
  }

  await review.save();

  await recordAuditLog({
    actorId: req.user?._id as never,
    actorRole: req.user?.roleName || 'ADMIN',
    action: 'MODERATE_REVIEW',
    resourceType: 'Review',
    resourceId: String(review._id),
    details: { status: review.status, hasReply: Boolean(review.adminReply) },
  });

  res.json({ success: true, data: review });
});
