import { Router } from 'express';
import {
  getOrderDetails,
  listOrders,
  placeOrder,
  placeOrderSchema,
  trackOrder,
  updateOrderStatus,
  updateOrderStatusSchema,
} from '../controllers/ordersController';
import { authenticate, optionalAuth, requireKitchen } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

router.post('/', optionalAuth, validateBody(placeOrderSchema), placeOrder);
router.get('/track/:orderNumber', optionalAuth, trackOrder);
router.get('/', authenticate, requireKitchen, listOrders);
router.get('/:id', authenticate, requireKitchen, getOrderDetails);
router.patch(
  '/:id/status',
  authenticate,
  requireKitchen,
  validateBody(updateOrderStatusSchema),
  updateOrderStatus
);

export default router;
