import { Types } from 'mongoose';
import { AuditLog } from '../models';
import { logger } from '../utilities/logger';

export async function recordAuditLog(params: {
  actorId?: Types.ObjectId | string | null;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}) {
  try {
    await AuditLog.create({
      actorId: params.actorId ? new Types.ObjectId(String(params.actorId)) : null,
      actorRole: params.actorRole,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      details: params.details,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    });
  } catch (err) {
    logger.warn('Audit log write failed', {
      action: params.action,
      error: err instanceof Error ? err.message : 'Unknown error',
    });
  }
}
