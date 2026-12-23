import { Router } from 'express';
import {
  getRestaurantConfig,
  updateRestaurantConfig,
  updateRestaurantSchema,
} from '../controllers/restaurantController';
import { authenticate, requireAdmin } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

router.get('/', getRestaurantConfig);
router.put('/', authenticate, requireAdmin, validateBody(updateRestaurantSchema), updateRestaurantConfig);

export default router;
