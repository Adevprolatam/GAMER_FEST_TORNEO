import type { Server } from 'node:http';
import { app } from './app.js';
import { env } from './config/env.config.js';
import { closeApplication, initializeApplication } from './bootstrap.js';

let server: Server | undefined;
const shutdown = async () => { server?.close(); await closeApplication(); process.exit(0); };

async function start(): Promise<void> {
  try { await initializeApplication(); server = app.listen(env.PORT, '0.0.0.0', () => console.log(`GamerFest API listening on http://0.0.0.0:${env.PORT}`)); }
  catch (error) { console.error(`GamerFest could not start: ${error instanceof Error ? error.message : 'external connection failure'}`); process.exitCode = 1; }
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
void start();
