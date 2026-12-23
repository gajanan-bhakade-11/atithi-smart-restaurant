import { Router } from 'express';
import {
  dashboardOverview,
  exportAnalyticsCsv,
  salesReports,
} from '../controllers/analyticsController';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireAdmin);
router.get('/overview', dashboardOverview);
router.get('/reports', salesReports);
router.get('/export', exportAnalyticsCsv);

export default router;
