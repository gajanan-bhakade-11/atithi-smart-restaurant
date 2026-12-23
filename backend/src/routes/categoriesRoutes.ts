import { Router } from 'express';
import {
  categorySchema,
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '../controllers/categoriesController';
import { authenticate, requireAdmin } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

router.get('/', listCategories);
router.post('/', authenticate, requireAdmin, validateBody(categorySchema), createCategory);
router.put('/:id', authenticate, requireAdmin, validateBody(categorySchema.partial()), updateCategory);
router.delete('/:id', authenticate, requireAdmin, deleteCategory);

export default router;
