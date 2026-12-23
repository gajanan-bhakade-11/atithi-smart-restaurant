import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { env } from './env';
import { logger } from '../utilities/logger';

let memoryServer: { stop: () => Promise<boolean | void>; getUri: () => string } | null = null;

function resolveCachedMongodbBinary(): { systemBinary?: string; downloadDir?: string } {
  const candidateDirs = [
    path.resolve(process.cwd(), 'node_modules/.cache/mongodb-memory-server'),
    path.resolve(process.cwd(), '../node_modules/.cache/mongodb-memory-server'),
    path.resolve(__dirname, '../../../node_modules/.cache/mongodb-memory-server'),
  ];

  for (const dir of candidateDirs) {
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir);
      const binary = files.find((f) => f.startsWith('mongod-'));
      if (binary) {
        return { systemBinary: path.join(dir, binary), downloadDir: dir };
      }
      return { downloadDir: dir };
    }
  }
  return {};
}

export async function connectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  let uri = env.mongodbUri;

  const isPlaceholder =
    !uri || uri.includes('<username>') || uri.includes('<cluster>') || uri.trim() === '';

  if (env.useInMemoryDb || (isPlaceholder && !env.isProd)) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const binaryOpts = resolveCachedMongodbBinary();
    const server = await MongoMemoryServer.create({
      ...(Object.keys(binaryOpts).length > 0 ? { binary: binaryOpts } : {}),
    });
    memoryServer = server;
    uri = server.getUri();
    logger.warn('Connected to in-memory MongoDB instance (development/test fallback)', { uri });
  } else if (isPlaceholder && env.isProd) {
    throw new Error('MONGODB_URI must be configured in production');
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  logger.info('MongoDB connected successfully', {
    dbName: mongoose.connection.name,
    inMemory: Boolean(memoryServer),
  });
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
