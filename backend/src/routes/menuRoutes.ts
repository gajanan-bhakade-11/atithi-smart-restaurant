import { Router } from 'express';
import {
  addOnSchema,
  createAddOn,
  createMenuItem,
  deleteAddOn,
  deleteMenuItem,
  foodItemSchema,
  getMenuItem,
  listAddOns,
  listMenu,
  toggleAvailability,
  updateAddOn,
  updateMenuItem,
  uploadMenuImage,
} from '../controllers/menuController';
import { authenticate, requireAdmin, requireKitchen } from '../middleware/auth';
import { uploadImage } from '../middleware/upload';
import { validateBody } from '../middleware/validate';

const router = Router();

router.get('/', listMenu);
router.get('/addons', listAddOns);
router.post('/addons', authenticate, requireAdmin, validateBody(addOnSchema), createAddOn);
router.put('/addons/:id', authenticate, requireAdmin, validateBody(addOnSchema.partial()), updateAddOn);
router.delete('/addons/:id', authenticate, requireAdmin, deleteAddOn);

router.post(
  '/upload-image',
  authenticate,
  requireAdmin,
  uploadImage.single('image'),
  uploadMenuImage
);

router.get('/:id', getMenuItem);
router.post('/', authenticate, requireAdmin, validateBody(foodItemSchema), createMenuItem);
router.put('/:id', authenticate, requireAdmin, validateBody(foodItemSchema.partial()), updateMenuItem);
router.patch('/:id/availability', authenticate, requireKitchen, toggleAvailability);
router.delete('/:id', authenticate, requireAdmin, deleteMenuItem);

export default router;
