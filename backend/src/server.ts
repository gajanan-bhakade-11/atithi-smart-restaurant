import http from 'http';
import { env } from './config/env';
import { connectDatabase } from './config/db';
import { createApp } from './app';
import { initSocketServer } from './sockets/socketServer';
import { ensureSeedData } from './seed/seedData';
import { logger } from './utilities/logger';

async function bootstrap() {
  await connectDatabase();
  await ensureSeedData();

  const app = createApp();
  const server = http.createServer(app);
  initSocketServer(server);

  server.listen(env.port, () => {
    logger.info(`Atithi Smart Restaurant backend listening on port ${env.port}`, {
      env: env.nodeEnv,
      razorpayMode: env.razorpayMode,
    });
  });
}

bootstrap().catch((err) => {
  logger.error('Failed to start backend server', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
