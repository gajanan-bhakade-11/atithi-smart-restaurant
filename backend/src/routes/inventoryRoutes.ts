import { Router } from 'express';
import {
  createInventoryItem,
  createInventorySchema,
  getStockTransactions,
  listInventory,
  recordStockTransaction,
  stockTransactionSchema,
} from '../controllers/inventoryController';
import { authenticate, requireAdmin } from '../middleware/auth';
import { validateBody } from '../middleware/validate';

const router = Router();

router.use(authenticate, requireAdmin);
router.get('/', listInventory);
router.post('/', validateBody(createInventorySchema), createInventoryItem);
router.post('/:id/transaction', validateBody(stockTransactionSchema), recordStockTransaction);
router.get('/:id/transactions', getStockTransactions);

export default router;
