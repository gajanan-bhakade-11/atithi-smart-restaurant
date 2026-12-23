import { Router } from 'express';
import {
  addCartItem,
  addCartItemSchema,
  applyCartCoupon,
  clearCart,
  getCart,
  removeCartItem,
  updateCartItem,
  updateCartItemSchema,
} from '../controllers/cartController';
import { validateBody } from '../middleware/validate';

const router = Router();

router.get('/', getCart);
router.post('/items', validateBody(addCartItemSchema), addCartItem);
router.patch('/items/:itemId', validateBody(updateCartItemSchema), updateCartItem);
router.delete('/items/:itemId', removeCartItem);
router.post('/coupon', applyCartCoupon);
router.delete('/', clearCart);

export default router;
