import { Router } from 'express';
import {
  createBanquetEnquiry,
  createBanquetSchema,
  listBanquetEnquiries,
  updateBanquetEnquiry,
  updateBanquetSchema,
} from '../controllers/banquetController';
import { authenticate, requireAdmin } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

router.post('/', validateBody(createBanquetSchema), createBanquetEnquiry);
router.get('/', authenticate, requireAdmin, listBanquetEnquiries);
router.patch(
  '/:id',
  authenticate,
  requireAdmin,
  validateBody(updateBanquetSchema),
  updateBanquetEnquiry
);

export default router;
