import { MariaDbApiClient } from '../repositories/mariadb-api.client.js';
import { env } from './env.config.js';

export const mariaDbApi = new MariaDbApiClient({ baseUrl: env.MARIADB_API_URL, apiKey: env.MARIADB_API_KEY });

export async function verifyMariaDbApi(): Promise<boolean> {
  try { await mariaDbApi.healthReady(); return true; } catch { return false; }
}
