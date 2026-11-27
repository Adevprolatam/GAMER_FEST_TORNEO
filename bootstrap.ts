import { env } from './config/env.config.js';
import { closeMongo, connectMongo, mongoErrorDetails } from './config/mongodb.config.js';
import { logger } from './config/logger.config.js';
import { verifyMariaDbApi } from './config/mariadb-api.config.js';

export type ApplicationReadiness = { mariaDb: boolean; mongoDb: boolean };
let initializationPromise: Promise<ApplicationReadiness> | null = null;

export function initializeApplication(): Promise<ApplicationReadiness> {
  if (initializationPromise) return initializationPromise;
  initializationPromise = (async () => {
    logger.info({ environment: env.NODE_ENV }, '[BOOTSTRAP] Starting GamerFest backend');
    let mariaDb = false;
    let mongoDb = false;
    try { mariaDb = await verifyMariaDbApi(); logger.info({ available: mariaDb }, '[MARIADB_API] Remote service checked'); } catch (error) { logger.error({ error: error instanceof Error ? error.message : 'MariaDB API check failed' }, '[MARIADB_API] Remote service unavailable'); }
    if (!env.MONGODB_URI) logger.warn({ configured: false, database: env.MONGODB_DATABASE }, '[CONFIG] MONGODB_URI is not configured');
    else { logger.info({ configured: true, database: env.MONGODB_DATABASE }, '[CONFIG] MongoDB configuration loaded'); try { await connectMongo(); mongoDb = true; } catch (error) { logger.error({ error: mongoErrorDetails(error) }, '[MONGODB] Initialization failed; dependent endpoints will remain unavailable'); } }
    logger.info({ mariaDb, mongoDb }, '[BOOTSTRAP] Initialization completed');
    return { mariaDb, mongoDb };
  })();
  return initializationPromise;
}

export async function closeApplication(): Promise<void> { await closeMongo(); }
