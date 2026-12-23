import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import path from 'path';
import { env } from './config/env';
import apiRoutes from './routes';
import { handleRazorpayWebhook } from './controllers/paymentsController';
import { apiLimiter } from './middleware/rateLimiter';
import { sanitizeMiddleware } from './middleware/validate';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.allowedOrigins.includes(origin) || !env.isProd) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );

  app.use(compression());

  // Razorpay Webhook MUST receive exact raw Buffer before express.json()
  app.post(
    '/api/payments/webhook',
    express.raw({ type: 'application/json' }),
    handleRazorpayWebhook
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(sanitizeMiddleware);

  // Serve locally uploaded dish images if Cloudinary is not configured
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  app.use('/api', apiLimiter, apiRoutes);

  app.get('/', (_req, res) => {
    res.json({
      success: true,
      name: 'Atithi Smart Restaurant API',
      city: 'Latur, Maharashtra, India',
      docs: '/api/health',
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
