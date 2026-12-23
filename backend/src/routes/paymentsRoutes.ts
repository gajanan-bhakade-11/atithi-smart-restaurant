import { Router } from 'express';
import {
  completeSimulatedTestPayment,
  createPaymentOrderSchema,
  createRazorpayOrder,
  listPayments,
  markCounterPaymentPaid,
  recordFailureSchema,
  recordPaymentFailure,
  refundPayment,
  refundPaymentSchema,
  simulateTestPaymentSchema,
  verifyPayment,
  verifyPaymentSchema,
} from '../controllers/paymentsController';
import { authenticate, requireAdmin } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

router.post('/create-order', validateBody(createPaymentOrderSchema), createRazorpayOrder);
router.post('/verify', validateBody(verifyPaymentSchema), verifyPayment);
router.post('/test-complete', validateBody(simulateTestPaymentSchema), completeSimulatedTestPayment);
router.post('/failed', validateBody(recordFailureSchema), recordPaymentFailure);

router.get('/', authenticate, requireAdmin, listPayments);
router.post('/:paymentId/mark-counter-paid', authenticate, requireAdmin, markCounterPaymentPaid);
router.post(
  '/:paymentId/refund',
  authenticate,
  requireAdmin,
  validateBody(refundPaymentSchema),
  refundPayment
);

export default router;
