import { connectDatabase, disconnectDatabase } from '../config/db';
import { ensureSeedData } from './seedData';
import { logger } from '../utilities/logger';

async function run() {
  const forceReset = process.argv.includes('--reset');
  await connectDatabase();
  const res = await ensureSeedData({ forceReset });
  logger.info('Seed script complete', res);
  await disconnectDatabase();
}

run().catch((err) => {
  logger.error('Seed script failed', { error: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
