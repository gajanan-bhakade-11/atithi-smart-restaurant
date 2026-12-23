import { Router } from 'express';
import {
  listNotifications,
  triggerDailySummary,
} from '../controllers/notificationsController';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireAdmin);
router.get('/', listNotifications);
router.post('/daily-summary', triggerDailySummary);

export default router;
