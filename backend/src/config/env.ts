import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';

function getSecret(name: string, devFallback: string): string {
  const val = process.env[name];
  if (val && val.trim().length > 0) return val.trim();
  if (isProd) {
    throw new Error(`Missing required environment variable in production: ${name}`);
  }
  return devFallback;
}

export const env = {
  nodeEnv,
  isProd,
  isTest: nodeEnv === 'test',
  port: Number(process.env.PORT || 5000),
  appName: process.env.APP_NAME || 'Atithi Restaurant',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),

  mongodbUri: process.env.MONGODB_URI || '',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true',

  jwtSecret: getSecret('JWT_SECRET', 'atithi_dev_jwt_secret_change_in_production_2026'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  qrHmacSecret: getSecret('QR_HMAC_SECRET', 'atithi_dev_qr_hmac_secret_change_in_production_2026'),
  cookieSecure: process.env.COOKIE_SECURE === 'true',

  razorpayMode: (process.env.RAZORPAY_MODE === 'live' ? 'live' : 'test') as 'test' | 'live',
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',

  whatsappApiVersion: process.env.WHATSAPP_API_VERSION || 'v20.0',
  whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
  whatsappAccessToken: process.env.WHATSAPP_ACCESS_TOKEN || '',
  whatsappAdminPhone: process.env.WHATSAPP_ADMIN_PHONE || '',

  n8nWebhookUrl: process.env.N8N_WEBHOOK_URL || '',
  n8nWebhookSecret: process.env.N8N_WEBHOOK_SECRET || '',

  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',

  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryApiKey: process.env.CLOUDINARY_API_KEY || '',
  cloudinaryApiSecret: process.env.CLOUDINARY_API_SECRET || '',
};

export function getIntegrationStatus() {
  return {
    razorpay: {
      configured: Boolean(
        env.razorpayKeyId &&
          env.razorpayKeySecret &&
          !env.razorpayKeyId.includes('replace_me') &&
          !env.razorpayKeySecret.includes('replace_with')
      ),
      mode: env.razorpayMode,
    },
    whatsapp: {
      configured: Boolean(env.whatsappPhoneNumberId && env.whatsappAccessToken),
      mode: env.whatsappPhoneNumberId && env.whatsappAccessToken ? 'live' : 'development_adapter',
    },
    n8n: {
      configured: Boolean(env.n8nWebhookUrl),
    },
    gemini: {
      configured: Boolean(env.geminiApiKey),
      model: env.geminiModel,
    },
    cloudinary: {
      configured: Boolean(env.cloudinaryCloudName && env.cloudinaryApiKey && env.cloudinaryApiSecret),
    },
  };
}
