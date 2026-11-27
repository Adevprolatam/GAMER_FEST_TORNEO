import mongoose from 'mongoose';
import { env } from './env.config.js';
import { logger } from './logger.config.js';

let connectPromise: Promise<void> | null = null;
let listenersAttached = false;

const errorDetails = (error: unknown) => {
  const value = error as { name?: string; message?: string; code?: string; cause?: { code?: string } };
  const message = String(value?.message || 'Unknown MongoDB error').replace(/mongodb(?:\+srv)?:\/\/[^\s]+/gi, 'mongodb://[redacted]');
  return { name: value?.name || 'Error', message, code: value?.code || value?.cause?.code || undefined };
};

const withTimeout = async <T>(operation: Promise<T>, milliseconds: number): Promise<T> => {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([operation, new Promise<T>((_, reject) => { timer = setTimeout(() => reject(new Error(`MongoDB operation timed out after ${milliseconds}ms`)), milliseconds); })]);
  } finally {
    if (timer) clearTimeout(timer);
  }
};

function attachListeners(): void {
  if (listenersAttached) return;
  listenersAttached = true;
  mongoose.connection.on('connected', () => logger.info({ event: 'mongodb.connected' }, '[MONGODB] Connection established'));
  mongoose.connection.on('disconnected', () => logger.warn({ event: 'mongodb.disconnected' }, '[MONGODB] Connection disconnected'));
  mongoose.connection.on('error', (error) => logger.error({ event: 'mongodb.error', error: errorDetails(error) }, '[MONGODB] Connection error'));
}

export async function connectMongo(): Promise<void> {
  if (!env.MONGODB_URI) throw new Error('MONGODB_URI is not configured.');
  if (mongoose.connection.readyState === 1) return;
  if (connectPromise) return connectPromise;
  attachListeners();
  logger.info({ event: 'mongodb.connecting', configured: true, database: env.MONGODB_DATABASE }, '[MONGODB] Connecting to Atlas');
  connectPromise = mongoose.connect(env.MONGODB_URI, { dbName: env.MONGODB_DATABASE, serverSelectionTimeoutMS: 10000, connectTimeoutMS: 10000, maxPoolSize: 10 }).then(() => undefined).catch((error) => {
    logger.error({ event: 'mongodb.connection_failed', error: errorDetails(error), state: mongoose.connection.readyState }, '[MONGODB] Connection failed');
    throw error;
  }).finally(() => { connectPromise = null; });
  return connectPromise;
}

export async function verifyMongo(): Promise<boolean> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) return false;
  try { await withTimeout(mongoose.connection.db.command({ ping: 1 }), 3000); return true; } catch { return false; }
}

export async function closeMongo(): Promise<void> { if (mongoose.connection.readyState !== 0) await mongoose.disconnect(); }

export const mongoErrorDetails = errorDetails;
