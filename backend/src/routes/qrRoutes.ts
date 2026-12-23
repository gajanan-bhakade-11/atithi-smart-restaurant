import { Router } from 'express';
import {
  getTableQr,
  regenerateTableQr,
  resolveQrScan,
  revokeTableQr,
} from '../controllers/tablesController';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

router.get('/resolve', resolveQrScan);
router.get('/table/:tableId', authenticate, requireAdmin, getTableQr);
router.post('/table/:tableId/regenerate', authenticate, requireAdmin, regenerateTableQr);
router.post('/table/:tableId/revoke', authenticate, requireAdmin, revokeTableQr);

export default router;
