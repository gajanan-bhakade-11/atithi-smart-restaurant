import { Request, Response } from 'express';
import { Notification } from '../models';
import { getIntegrationStatus } from '../config/env';
import { asyncHandler } from '../middleware/errorHandler';
import { formatPaginatedResult, getPagination } from '../utilities/pagination';
import { getDashboardOverview } from '../services/analyticsService';
import { notifyDailySalesSummary } from '../services/notificationService';

export const listNotifications = asyncHandler(async (req: Request, res: Response) => {
  const pagination = getPagination(req.query);
  const filter: Record<string, unknown> = {};
  if (req.query.channel) filter.channel = req.query.channel;
  if (req.query.status) filter.status = req.query.status;

  const [items, total] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip(pagination.skip)
      .limit(pagination.limit)
      .lean(),
    Notification.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: {
      ...formatPaginatedResult(items, total, pagination),
      integrations: getIntegrationStatus(),
    },
  });
});

export const triggerDailySummary = asyncHandler(async (_req: Request, res: Response) => {
  const overview = await getDashboardOverview();
  await notifyDailySalesSummary({
    totalOrders: overview.todaysOrders,
    totalSalesInr: overview.totalSalesInr,
    pendingOrders: overview.pendingOrders,
    completedOrders: overview.completedOrders,
    averageOrderValueInr: overview.averageOrderValueInr,
  });

  res.json({
    success: true,
    message: 'Daily sales summary notification dispatched',
    data: overview,
  });
});
