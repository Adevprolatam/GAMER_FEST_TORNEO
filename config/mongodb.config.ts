import mongoose from 'mongoose';
import { env } from './env.config.js';
import { logger } from './logger.config.js';

let connectPromise: Promise<void> | null = null;
let listenersAttached = false;
let reconnectInBackground = false;
let reconnectAvailableAt = 0;
const MAX_CONNECT_ATTEMPTS = 3;
const RECONNECT_COOLDOWN_MS = 30_000;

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

export async function connectMongo(options: { maxAttempts?: number; serverSelectionTimeoutMS?: number; connectTimeoutMS?: number; socketTimeoutMS?: number } = {}): Promise<void> {
  const mongoUri = env.MONGODB_URI;
  if (!mongoUri) throw new Error('MONGODB_URI is not configured.');
  if (mongoose.connection.readyState === 1) return;
  if (connectPromise) return connectPromise;
  attachListeners();
  connectPromise = (async () => {
    let lastError: unknown;
    const maxAttempts = Math.max(1, Number(options.maxAttempts ?? process.env.MONGODB_CONNECT_ATTEMPTS ?? MAX_CONNECT_ATTEMPTS));
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const startedAt = Date.now();
      logger.info({ event: 'mongodb.connecting', attempt, maxAttempts, database: env.MONGODB_DATABASE, family: Number(env.MONGODB_FAMILY) }, '[MONGODB] Connecting to Atlas');
      try {
        await mongoose.connect(mongoUri, {
          dbName: env.MONGODB_DATABASE,
          family: Number(env.MONGODB_FAMILY) as 4 | 6,
          serverSelectionTimeoutMS: options.serverSelectionTimeoutMS ?? Number(process.env.MONGODB_SERVER_SELECTION_TIMEOUT_MS || 15_000),
          connectTimeoutMS: options.connectTimeoutMS ?? Number(process.env.MONGODB_CONNECT_TIMEOUT_MS || 15_000),
          socketTimeoutMS: options.socketTimeoutMS ?? Number(process.env.MONGODB_SOCKET_TIMEOUT_MS || 20_000),
          maxPoolSize: 10,
        });
        logger.info({ event: 'mongodb.ready', attempt, durationMs: Date.now() - startedAt, database: env.MONGODB_DATABASE }, '[MONGODB] Database ready');
        return;
      } catch (error) {
        lastError = error;
        logger.error({ event: 'mongodb.connection_failed', attempt, durationMs: Date.now() - startedAt, error: errorDetails(error), state: mongoose.connection.readyState }, '[MONGODB] Connection failed');
        await mongoose.disconnect().catch(() => undefined);
        if (attempt < maxAttempts) {
          const delayMs = 1_000 * (2 ** (attempt - 1));
          logger.warn({ event: 'mongodb.reconnect_scheduled', attempt, delayMs }, '[MONGODB] Retrying connection with backoff');
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    }
    throw lastError instanceof Error ? lastError : new Error('MongoDB connection failed.');
  })().finally(() => { connectPromise = null; });
  return connectPromise;
}

function scheduleMongoReconnect(): void {
  if (!env.MONGODB_URI || connectPromise || reconnectInBackground || Date.now() < reconnectAvailableAt) return;
  reconnectInBackground = true;
  reconnectAvailableAt = Date.now() + RECONNECT_COOLDOWN_MS;
  void connectMongo().catch((error) => logger.error({ event: 'mongodb.background_reconnect_failed', error: errorDetails(error) }, '[MONGODB] Background reconnect failed')).finally(() => { reconnectInBackground = false; });
}

export async function verifyMongo(): Promise<boolean> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) { scheduleMongoReconnect(); return false; }
  try { await withTimeout(mongoose.connection.db.command({ ping: 1 }), 3000); return true; } catch (error) { logger.warn({ event: 'mongodb.ping_failed', error: errorDetails(error) }, '[MONGODB] Ping failed'); return false; }
}

export async function closeMongo(): Promise<void> { if (mongoose.connection.readyState !== 0) await mongoose.disconnect(); }

export const mongoErrorDetails = errorDetails;
