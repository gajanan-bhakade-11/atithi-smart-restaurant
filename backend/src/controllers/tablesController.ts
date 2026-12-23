import { Request, Response } from 'express';
import { z } from 'zod';
import { TableStatus } from '@atithi/shared';
import { Order, QRToken, Table } from '../models';
import { AppError, asyncHandler } from '../middleware/errorHandler';
import {
  buildTableQrUrl,
  createOrRotateTableQrToken,
  generateQrCodeAssets,
} from '../services/qrService';
import { emitTableUpdated } from '../sockets/socketServer';
import { recordAuditLog } from '../services/auditService';

export const createTableSchema = z.object({
  tableNumber: z.string().min(2).max(16),
  displayName: z.string().min(2).max(50),
  capacity: z.number().int().min(1).max(30).default(4),
  zone: z.string().min(2).max(60).default('Main Dining'),
});

export const updateTableSchema = z.object({
  displayName: z.string().min(2).max(50).optional(),
  capacity: z.number().int().min(1).max(30).optional(),
  zone: z.string().min(2).max(60).optional(),
  status: z.enum(Object.values(TableStatus) as [TableStatus, ...TableStatus[]]).optional(),
  isActive: z.boolean().optional(),
});

export const listTables = asyncHandler(async (_req: Request, res: Response) => {
  const tables = await Table.find()
    .populate('activeOrderId', 'orderNumber status grandTotalInr createdAt')
    .sort({ tableNumber: 1 })
    .lean();

  const activeTokens = await QRToken.find({ status: 'ACTIVE' }).lean();
  const tokenByTable = new Map(activeTokens.map((t) => [String(t.tableId), t]));

  const data = tables.map((table) => {
    const tokenDoc = tokenByTable.get(String(table._id));
    return {
      ...table,
      activeQr: tokenDoc
        ? {
            tokenId: tokenDoc._id,
            scanCount: tokenDoc.scanCount,
            lastScannedAt: tokenDoc.lastScannedAt,
            orderUrl: buildTableQrUrl(table.tableNumber, tokenDoc.token),
          }
        : null,
    };
  });

  res.json({ success: true, data });
});

export const createTable = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof createTableSchema>;
  const tableNumber = payload.tableNumber.trim().toUpperCase();

  const table = await Table.create({
    ...payload,
    tableNumber,
    status: TableStatus.AVAILABLE,
    isActive: true,
  });

  const qrInfo = await createOrRotateTableQrToken({
    tableId: table._id as never,
    createdBy: req.user?._id as never,
  });

  emitTableUpdated(table.toObject() as unknown as Record<string, unknown>);

  await recordAuditLog({
    actorId: req.user?._id as never,
    actorRole: req.user?.roleName || 'ADMIN',
    action: 'CREATE_TABLE',
    resourceType: 'Table',
    resourceId: String(table._id),
    details: { tableNumber },
  });

  res.status(201).json({
    success: true,
    data: {
      table,
      qr: {
        orderUrl: qrInfo.orderUrl,
        qrDataUrl: qrInfo.qrDataUrl,
        qrSvg: qrInfo.qrSvg,
      },
    },
  });
});

export const updateTable = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.body as z.infer<typeof updateTableSchema>;
  const updates: Record<string, unknown> = { ...payload };
  if (payload.status === TableStatus.DISABLED) {
    updates.isActive = false;
  } else if (payload.isActive === true && payload.status === undefined) {
    updates.status = TableStatus.AVAILABLE;
  }

  const table = await Table.findByIdAndUpdate(
    req.params.id,
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!table) {
    throw new AppError(404, 'Table not found', 'TABLE_NOT_FOUND');
  }

  emitTableUpdated(table.toObject() as unknown as Record<string, unknown>);

  res.json({ success: true, data: table });
});

export const getTableOrders = asyncHandler(async (req: Request, res: Response) => {
  const table = await Table.findById(req.params.id);
  if (!table) {
    throw new AppError(404, 'Table not found', 'TABLE_NOT_FOUND');
  }

  const orders = await Order.find({ tableId: table._id })
    .populate('items')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  res.json({ success: true, data: { table, orders } });
});

export const deleteTable = asyncHandler(async (req: Request, res: Response) => {
  const table = await Table.findById(req.params.id);
  if (!table) {
    throw new AppError(404, 'Table not found', 'TABLE_NOT_FOUND');
  }

  await QRToken.updateMany({ tableId: table._id }, { $set: { status: 'REVOKED' } });
  table.isActive = false;
  table.status = TableStatus.DISABLED;
  await table.save();

  emitTableUpdated(table.toObject() as unknown as Record<string, unknown>);

  res.json({ success: true, message: 'Table disabled and QR tokens revoked', data: table });
});

export const getTableQr = asyncHandler(async (req: Request, res: Response) => {
  const table = await Table.findById(req.params.tableId);
  if (!table) {
    throw new AppError(404, 'Table not found', 'TABLE_NOT_FOUND');
  }

  let qrToken = await QRToken.findOne({ tableId: table._id, status: 'ACTIVE' });
  if (!qrToken) {
    const created = await createOrRotateTableQrToken({
      tableId: table._id as never,
      createdBy: req.user?._id as never,
    });
    return res.json({
      success: true,
      data: {
        table,
        orderUrl: created.orderUrl,
        qrDataUrl: created.qrDataUrl,
        qrSvg: created.qrSvg,
        scanCount: created.qrToken.scanCount,
      },
    });
  }

  const orderUrl = buildTableQrUrl(table.tableNumber, qrToken.token);
  const { dataUrl, svg } = await generateQrCodeAssets(orderUrl);

  res.json({
    success: true,
    data: {
      table,
      orderUrl,
      qrDataUrl: dataUrl,
      qrSvg: svg,
      scanCount: qrToken.scanCount,
      lastScannedAt: qrToken.lastScannedAt,
    },
  });
});

export const regenerateTableQr = asyncHandler(async (req: Request, res: Response) => {
  const result = await createOrRotateTableQrToken({
    tableId: req.params.tableId,
    createdBy: req.user?._id as never,
  });

  await recordAuditLog({
    actorId: req.user?._id as never,
    actorRole: req.user?.roleName || 'ADMIN',
    action: 'REGENERATE_QR_TOKEN',
    resourceType: 'Table',
    resourceId: String(result.table._id),
    details: { tableNumber: result.table.tableNumber },
  });

  res.json({
    success: true,
    data: {
      table: result.table,
      orderUrl: result.orderUrl,
      qrDataUrl: result.qrDataUrl,
      qrSvg: result.qrSvg,
    },
  });
});

export const revokeTableQr = asyncHandler(async (req: Request, res: Response) => {
  const table = await Table.findById(req.params.tableId);
  if (!table) {
    throw new AppError(404, 'Table not found', 'TABLE_NOT_FOUND');
  }
  await QRToken.updateMany({ tableId: table._id, status: 'ACTIVE' }, { $set: { status: 'REVOKED' } });
  res.json({ success: true, message: `Active QR codes revoked for ${table.tableNumber}` });
});

export const resolveQrScan = asyncHandler(async (req: Request, res: Response) => {
  const tableParam = String(req.query.table || '');
  const tokenParam = String(req.query.token || '');

  const { table, qrToken } = await (
    await import('../services/qrService')
  ).verifyTableQrToken({
    tableNumber: tableParam,
    token: tokenParam,
    incrementScanCount: true,
  });

  res.json({
    success: true,
    data: {
      verified: true,
      table: {
        _id: table._id,
        tableNumber: table.tableNumber,
        displayName: table.displayName,
        capacity: table.capacity,
        zone: table.zone,
        status: table.status,
      },
      qrTokenId: qrToken._id,
      scanCount: qrToken.scanCount,
    },
  });
});
