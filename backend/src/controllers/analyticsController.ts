import { Request, Response } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import {
  exportOrdersCsv,
  getDashboardOverview,
  getSalesReports,
} from '../services/analyticsService';

export const dashboardOverview = asyncHandler(async (_req: Request, res: Response) => {
  const data = await getDashboardOverview();
  res.json({ success: true, data });
});

export const salesReports = asyncHandler(async (req: Request, res: Response) => {
  const period =
    req.query.period === 'weekly' || req.query.period === 'monthly' ? req.query.period : 'daily';
  const data = await getSalesReports(period);
  res.json({ success: true, data });
});

export const exportAnalyticsCsv = asyncHandler(async (req: Request, res: Response) => {
  const from = req.query.from ? new Date(String(req.query.from)) : undefined;
  const to = req.query.to ? new Date(String(req.query.to)) : undefined;
  const csv = await exportOrdersCsv(from, to);

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="atithi-orders-report.csv"');
  res.send(csv);
});
