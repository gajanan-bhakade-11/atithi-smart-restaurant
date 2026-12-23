import { Router } from 'express';
import {
  createStaffUser,
  createUserSchema,
  listCustomerProfiles,
  listUsers,
  updateUser,
  updateUserSchema,
} from '../controllers/usersController';
import { authenticate, requireAdmin, requireSuperAdmin } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

router.use(authenticate);
router.get('/customers', requireAdmin, listCustomerProfiles);
router.get('/', requireAdmin, listUsers);
router.post('/', requireSuperAdmin, validateBody(createUserSchema), createStaffUser);
router.patch('/:id', requireSuperAdmin, validateBody(updateUserSchema), updateUser);

export default router;
