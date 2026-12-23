import { Request, Response } from 'express';
import { z } from 'zod';
import { InventoryItem, StockTransaction } from '../models';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import { emitLowStockAlert } from '../sockets/socketServer';
import { notifyLowStock } from '../services/notificationService';

export const createInventorySchema = z.object({
  name: z.string().min(2).max(120),
  sku: z.string().min(2).max(40),
  unit: z.string().min(1).max(20).default('kg'),
  currentStock: z.number().min(0),
  minStockThreshold: z.number().min(0).default(5),
  costPerUnitInr: z.number().min(0).default(0),
  category: z.string().min(2).max(80).default('Kitchen Staples'),
  supplierName: z.string().max(120).optional(),
});

export const stockTransactionSchema = z.object({
  type: z.enum(['RESTOCK', 'USAGE', 'ADJUSTMENT', 'WASTE']),
  quantity: z.number().positive(),
  notes: z.string().max(300).optional(),
});

export const listInventory = asyncHandler(async (req: Request, res: Response) => {
  const filter: Record<string, unknown> = {};
  if (req.query.lowStockOnly === 'true') {
    filter.isLowStock = true;
  }
  const items = await InventoryItem.find(filter).sort({ isLowStock: -1, name: 1 }).lean();
  res.json({ success: true, data: items });
});

export const createInventoryItem = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof createInventorySchema>;
  const item = await InventoryItem.create({
    ...payload,
    sku: payload.sku.trim().toUpperCase(),
    lastRestockedAt: payload.currentStock > 0 ? new Date() : undefined,
  });

  if (item.isLowStock) {
    emitLowStockAlert(item.toObject() as unknown as Record<string, unknown>);
    await notifyLowStock(item);
  }

  res.status(201).json({ success: true, data: item });
});

export const recordStockTransaction = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof stockTransactionSchema>;
  const item = await InventoryItem.findById(req.params.id);
  if (!item) {
    throw new AppError(404, 'Inventory item not found', 'INVENTORY_NOT_FOUND');
  }

  const previousStock = item.currentStock;
  let newStock = previousStock;

  if (payload.type === 'RESTOCK') {
    newStock = previousStock + payload.quantity;
    item.lastRestockedAt = new Date();
  } else if (payload.type === 'USAGE' || payload.type === 'WASTE') {
    if (previousStock < payload.quantity) {
      throw new AppError(400, 'Insufficient stock for this deduction', 'INSUFFICIENT_STOCK');
    }
    newStock = previousStock - payload.quantity;
  } else {
    newStock = payload.quantity;
  }

  item.currentStock = Math.round(newStock * 100) / 100;
  await item.save();

  const tx = await StockTransaction.create({
    inventoryItemId: item._id,
    type: payload.type,
    quantity: payload.quantity,
    previousStock,
    newStock: item.currentStock,
    notes: payload.notes,
    performedBy: req.user?._id || null,
  });

  if (item.isLowStock) {
    emitLowStockAlert(item.toObject() as unknown as Record<string, unknown>);
    await notifyLowStock(item);
  }

  res.json({ success: true, data: { item, transaction: tx } });
});

export const getStockTransactions = asyncHandler(async (req: Request, res: Response) => {
  const transactions = await StockTransaction.find({ inventoryItemId: req.params.id })
    .populate('performedBy', 'name roleName')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.json({ success: true, data: transactions });
});
