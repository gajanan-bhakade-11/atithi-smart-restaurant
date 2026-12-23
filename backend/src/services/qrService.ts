import QRCode from 'qrcode';
import { Types } from 'mongoose';
import { TableStatus } from '@atithi/shared';
import { env } from '../config/env';
import { IQRToken, ITable, QRToken, Table } from '../models';
import { generateSecureToken, hashToken } from '../utilities/crypto';
import { AppError } from '../middleware/errorHandler';

export function buildTableQrUrl(tableNumber: string, token: string): string {
  return `${env.frontendUrl}/order/${encodeURIComponent(tableNumber.toUpperCase())}?token=${encodeURIComponent(token)}`;
}

export async function generateQrCodeAssets(url: string): Promise<{
  dataUrl: string;
  svg: string;
}> {
  const [dataUrl, svg] = await Promise.all([
    QRCode.toDataURL(url, {
      errorCorrectionLevel: 'H',
      width: 512,
      margin: 2,
      color: {
        dark: '#3D0614',
        light: '#FAF5EE',
      },
    }),
    QRCode.toString(url, {
      type: 'svg',
      errorCorrectionLevel: 'H',
      margin: 2,
      color: {
        dark: '#3D0614',
        light: '#FAF5EE',
      },
    }),
  ]);
  return { dataUrl, svg };
}

export async function createOrRotateTableQrToken(params: {
  tableId: Types.ObjectId | string;
  createdBy?: Types.ObjectId | string;
}): Promise<{
  qrToken: IQRToken;
  table: ITable;
  orderUrl: string;
  qrDataUrl: string;
  qrSvg: string;
}> {
  const table = await Table.findById(params.tableId);
  if (!table) {
    throw new AppError(404, 'Table not found', 'TABLE_NOT_FOUND');
  }

  await QRToken.updateMany(
    { tableId: table._id, status: 'ACTIVE' },
    { $set: { status: 'REVOKED' } }
  );

  const rawToken = generateSecureToken(24);
  const tokenHash = hashToken(rawToken);

  const qrToken = await QRToken.create({
    tableId: table._id,
    tableNumber: table.tableNumber,
    token: rawToken,
    tokenHash,
    status: 'ACTIVE',
    createdBy: params.createdBy ? new Types.ObjectId(String(params.createdBy)) : undefined,
  });

  const orderUrl = buildTableQrUrl(table.tableNumber, rawToken);
  const { dataUrl, svg } = await generateQrCodeAssets(orderUrl);

  return {
    qrToken,
    table,
    orderUrl,
    qrDataUrl: dataUrl,
    qrSvg: svg,
  };
}

export async function verifyTableQrToken(params: {
  tableNumber: string;
  token: string;
  incrementScanCount?: boolean;
}): Promise<{ table: ITable; qrToken: IQRToken }> {
  const normalizedTable = params.tableNumber.trim().toUpperCase();
  if (!params.token || !params.token.trim()) {
    throw new AppError(401, 'Valid table QR token is required', 'QR_TOKEN_MISSING');
  }

  const tokenHash = hashToken(params.token.trim());
  const qrToken = await QRToken.findOne({ tokenHash, status: 'ACTIVE' });

  if (!qrToken) {
    throw new AppError(401, 'Invalid, revoked, or expired table QR code', 'INVALID_QR_TOKEN');
  }

  if (qrToken.expiresAt && qrToken.expiresAt < new Date()) {
    qrToken.status = 'EXPIRED';
    await qrToken.save();
    throw new AppError(401, 'Table QR code has expired', 'QR_TOKEN_EXPIRED');
  }

  if (qrToken.tableNumber !== normalizedTable) {
    throw new AppError(
      403,
      'QR token does not match the requested table',
      'QR_TABLE_MISMATCH'
    );
  }

  const table = await Table.findById(qrToken.tableId);
  if (!table || !table.isActive || table.status === TableStatus.DISABLED) {
    throw new AppError(
      403,
      'This dining table is currently disabled. Please contact restaurant staff.',
      'TABLE_DISABLED'
    );
  }

  if (params.incrementScanCount) {
    qrToken.scanCount += 1;
    qrToken.lastScannedAt = new Date();
    await qrToken.save();
  }

  return { table, qrToken };
}
