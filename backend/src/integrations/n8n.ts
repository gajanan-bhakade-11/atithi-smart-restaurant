import { Types } from 'mongoose';
import { NotificationChannel } from '@atithi/shared';
import { env, getIntegrationStatus } from '../config/env';
import { Notification } from '../models';
import { signPayload } from '../utilities/crypto';
import { logger } from '../utilities/logger';

export async function dispatchN8nWorkflowEvent(params: {
  eventType: string;
  orderId?: Types.ObjectId | string | null;
  payload: Record<string, unknown>;
}) {
  const n8nConfigured = getIntegrationStatus().n8n.configured;

  if (!n8nConfigured) {
    await Notification.create({
      channel: NotificationChannel.N8N,
      recipientType: 'ADMIN',
      eventType: params.eventType,
      orderId: params.orderId ? new Types.ObjectId(String(params.orderId)) : null,
      payload: {
        ...params.payload,
        note: 'N8N_WEBHOOK_URL not configured; logged locally.',
      },
      status: 'MOCK_LOGGED',
      mode: 'DEVELOPMENT_ADAPTER',
    });
    return { dispatched: false, mode: 'DEVELOPMENT_ADAPTER' as const };
  }

  const body = JSON.stringify({
    event: params.eventType,
    timestamp: new Date().toISOString(),
    data: params.payload,
  });

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (env.n8nWebhookSecret) {
      headers['X-Atithi-Signature'] = signPayload(body, env.n8nWebhookSecret);
    }

    const res = await fetch(env.n8nWebhookUrl, {
      method: 'POST',
      headers,
      body,
    });

    await Notification.create({
      channel: NotificationChannel.N8N,
      recipientType: 'ADMIN',
      eventType: params.eventType,
      orderId: params.orderId ? new Types.ObjectId(String(params.orderId)) : null,
      payload: params.payload,
      status: res.ok ? 'SENT' : 'FAILED',
      errorMessage: res.ok ? undefined : `n8n HTTP ${res.status}`,
      mode: 'LIVE',
    });

    return { dispatched: res.ok, mode: 'LIVE' as const };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'n8n network error';
    logger.error('Failed dispatching event to n8n', { eventType: params.eventType, message });
    await Notification.create({
      channel: NotificationChannel.N8N,
      recipientType: 'ADMIN',
      eventType: params.eventType,
      orderId: params.orderId ? new Types.ObjectId(String(params.orderId)) : null,
      payload: params.payload,
      status: 'FAILED',
      errorMessage: message,
      mode: 'LIVE',
    });
    return { dispatched: false, mode: 'LIVE' as const };
  }
}
