import { Router } from 'express';
import {
  couponSchema,
  createCoupon,
  deleteCoupon,
  listActiveCoupons,
  listAllCoupons,
  updateCoupon,
  validateCoupon,
} from '../controllers/couponsController';
import { authenticate, requireAdmin } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

router.get('/active', listActiveCoupons);
router.post('/validate', validateCoupon);

router.get('/', authenticate, requireAdmin, listAllCoupons);
router.post('/', authenticate, requireAdmin, validateBody(couponSchema), createCoupon);
router.put('/:id', authenticate, requireAdmin, validateBody(couponSchema.partial()), updateCoupon);
router.delete('/:id', authenticate, requireAdmin, deleteCoupon);

export default router;
