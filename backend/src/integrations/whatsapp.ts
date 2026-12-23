import { Types } from 'mongoose';
import { NotificationChannel } from '@atithi/shared';
import { env, getIntegrationStatus } from '../config/env';
import { Notification } from '../models';
import { logger } from '../utilities/logger';

export interface WhatsAppTemplatePayload {
  recipientType: 'CUSTOMER' | 'ADMIN';
  phone: string;
  templateName: string;
  eventType: string;
  orderId?: Types.ObjectId | string | null;
  parameters: string[];
  summaryText: string;
}

function normalizeIndianPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export async function sendWhatsAppTemplateMessage(
  input: WhatsAppTemplatePayload
): Promise<{
  mode: 'LIVE' | 'DEVELOPMENT_ADAPTER';
  status: 'SENT' | 'FAILED' | 'MOCK_LOGGED';
  providerMessageId?: string;
  notificationId: string;
}> {
  const waStatus = getIntegrationStatus().whatsapp;
  const formattedPhone = normalizeIndianPhone(input.phone);

  if (!waStatus.configured) {
    const doc = await Notification.create({
      channel: NotificationChannel.WHATSAPP,
      recipientType: input.recipientType,
      recipientPhone: formattedPhone,
      templateName: input.templateName,
      eventType: input.eventType,
      orderId: input.orderId ? new Types.ObjectId(String(input.orderId)) : null,
      payload: {
        templateName: input.templateName,
        parameters: input.parameters,
        summaryText: input.summaryText,
        note: 'Live WhatsApp Cloud API credentials not configured; logged via development adapter.',
      },
      status: 'MOCK_LOGGED',
      mode: 'DEVELOPMENT_ADAPTER',
    });

    logger.info('WhatsApp notification logged via development adapter', {
      eventType: input.eventType,
      templateName: input.templateName,
      recipientType: input.recipientType,
    });

    return {
      mode: 'DEVELOPMENT_ADAPTER',
      status: 'MOCK_LOGGED',
      notificationId: String(doc._id),
    };
  }

  try {
    const endpoint = `https://graph.facebook.com/${env.whatsappApiVersion}/${env.whatsappPhoneNumberId}/messages`;
    const body = {
      messaging_product: 'whatsapp',
      to: formattedPhone,
      type: 'template',
      template: {
        name: input.templateName,
        language: { code: 'en' },
        components: [
          {
            type: 'body',
            parameters: input.parameters.map((text) => ({ type: 'text', text })),
          },
        ],
      },
    };

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.whatsappAccessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = (await response.json()) as {
      messages?: Array<{ id: string }>;
      error?: { message: string };
    };

    if (!response.ok) {
      throw new Error(data.error?.message || `WhatsApp API error ${response.status}`);
    }

    const messageId = data.messages?.[0]?.id;
    const doc = await Notification.create({
      channel: NotificationChannel.WHATSAPP,
      recipientType: input.recipientType,
      recipientPhone: formattedPhone,
      templateName: input.templateName,
      eventType: input.eventType,
      orderId: input.orderId ? new Types.ObjectId(String(input.orderId)) : null,
      payload: body,
      status: 'SENT',
      providerMessageId: messageId,
      mode: 'LIVE',
    });

    return {
      mode: 'LIVE',
      status: 'SENT',
      providerMessageId: messageId,
      notificationId: String(doc._id),
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Unknown WhatsApp error';
    const doc = await Notification.create({
      channel: NotificationChannel.WHATSAPP,
      recipientType: input.recipientType,
      recipientPhone: formattedPhone,
      templateName: input.templateName,
      eventType: input.eventType,
      orderId: input.orderId ? new Types.ObjectId(String(input.orderId)) : null,
      payload: { templateName: input.templateName, parameters: input.parameters },
      status: 'FAILED',
      errorMessage: errMsg,
      mode: 'LIVE',
    });
    logger.error('WhatsApp Cloud API send failed', { errMsg, eventType: input.eventType });
    return {
      mode: 'LIVE',
      status: 'FAILED',
      notificationId: String(doc._id),
    };
  }
}
