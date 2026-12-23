import { Router } from 'express';
import {
  checkFeedbackEligibility,
  createReviewSchema,
  listAdminReviews,
  listPublicReviews,
  moderateReview,
  moderateReviewSchema,
  submitReview,
} from '../controllers/reviewsController';
import { authenticate, requireAdmin } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

router.get('/public', listPublicReviews);
router.get('/eligibility/:orderNumber', checkFeedbackEligibility);
router.post('/', validateBody(createReviewSchema), submitReview);

router.get('/', authenticate, requireAdmin, listAdminReviews);
router.patch(
  '/:id/moderate',
  authenticate,
  requireAdmin,
  validateBody(moderateReviewSchema),
  moderateReview
);

export default router;
