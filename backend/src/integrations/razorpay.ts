import Razorpay from 'razorpay';
import crypto from 'crypto';
import { env, getIntegrationStatus } from '../config/env';
import { timingSafeEqualHex } from '../utilities/crypto';
import { logger } from '../utilities/logger';

let razorpayInstance: Razorpay | null = null;

function getClient(): Razorpay | null {
  const status = getIntegrationStatus().razorpay;
  if (!status.configured) return null;
  if (!razorpayInstance) {
    razorpayInstance = new Razorpay({
      key_id: env.razorpayKeyId,
      key_secret: env.razorpayKeySecret,
    });
  }
  return razorpayInstance;
}

export function getRazorpayEffectiveSecret(): string {
  if (env.razorpayKeySecret && !env.razorpayKeySecret.includes('replace_with')) {
    return env.razorpayKeySecret;
  }
  return 'atithi_razorpay_test_mode_secret';
}

export function getRazorpayWebhookSecret(): string {
  if (env.razorpayWebhookSecret && !env.razorpayWebhookSecret.includes('replace_with')) {
    return env.razorpayWebhookSecret;
  }
  return 'atithi_razorpay_webhook_test_secret';
}

export async function createGatewayOrder(params: {
  amountInr: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  mode: 'TEST' | 'LIVE';
  isSimulatedTestGateway: boolean;
}> {
  const amountPaise = Math.round(params.amountInr * 100);
  const client = getClient();

  if (client) {
    const order = await client.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: params.receipt,
      notes: params.notes,
    });
    return {
      razorpayOrderId: order.id,
      amountPaise: Number(order.amount),
      currency: order.currency,
      keyId: env.razorpayKeyId,
      mode: env.razorpayMode === 'live' ? 'LIVE' : 'TEST',
      isSimulatedTestGateway: false,
    };
  }

  // Test-mode gateway fallback when live/test Razorpay credentials are not yet supplied
  if (env.razorpayMode === 'live' && env.isProd) {
    throw new Error('Razorpay credentials must be configured for live mode in production');
  }

  const simulatedOrderId = `order_test_${crypto.randomBytes(8).toString('hex')}`;
  logger.info('Created test-mode Razorpay order (credentials not configured)', {
    simulatedOrderId,
    amountPaise,
  });

  return {
    razorpayOrderId: simulatedOrderId,
    amountPaise,
    currency: 'INR',
    keyId: env.razorpayKeyId || 'rzp_test_sandbox_mode',
    mode: 'TEST',
    isSimulatedTestGateway: true,
  };
}

export function verifyRazorpayPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const secret = getRazorpayEffectiveSecret();
  const payload = `${params.razorpayOrderId}|${params.razorpayPaymentId}`;
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');
  return timingSafeEqualHex(expectedSignature, params.razorpaySignature);
}

export function generateTestPaymentSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
}): string {
  const secret = getRazorpayEffectiveSecret();
  return crypto
    .createHmac('sha256', secret)
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest('hex');
}

export function verifyRazorpayWebhookSignature(rawBody: string | Buffer, signature: string): boolean {
  const secret = getRazorpayWebhookSecret();
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return timingSafeEqualHex(expected, signature);
}

export async function initiateGatewayRefund(params: {
  razorpayPaymentId: string;
  amountInr: number;
  notes?: Record<string, string>;
}): Promise<{ refundId: string; status: string; simulated: boolean }> {
  const client = getClient();
  const amountPaise = Math.round(params.amountInr * 100);

  if (client && !params.razorpayPaymentId.startsWith('pay_test_')) {
    const refund = await client.payments.refund(params.razorpayPaymentId, {
      amount: amountPaise,
      notes: params.notes,
    });
    return {
      refundId: refund.id,
      status: refund.status || 'processed',
      simulated: false,
    };
  }

  return {
    refundId: `rfnd_test_${crypto.randomBytes(6).toString('hex')}`,
    status: 'processed',
    simulated: true,
  };
}
