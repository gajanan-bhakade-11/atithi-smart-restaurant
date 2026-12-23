import { Router } from 'express';
import {
  createTable,
  createTableSchema,
  deleteTable,
  getTableOrders,
  listTables,
  updateTable,
  updateTableSchema,
} from '../controllers/tablesController';
import { authenticate, requireAdmin, requireKitchen } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

router.get('/', authenticate, requireKitchen, listTables);
router.post('/', authenticate, requireAdmin, validateBody(createTableSchema), createTable);
router.put('/:id', authenticate, requireAdmin, validateBody(updateTableSchema), updateTable);
router.get('/:id/orders', authenticate, requireAdmin, getTableOrders);
router.delete('/:id', authenticate, requireAdmin, deleteTable);

export default router;
