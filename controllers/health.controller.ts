import type { Request, Response } from 'express';
import { verifyMongo } from '../config/mongodb.config.js';
import { verifyMariaDbApi } from '../config/mariadb-api.config.js';
export const liveController = (_req: Request, res: Response) => res.json({ success: true, status: 'live' });
export const readyController = async (_req: Request, res: Response) => { const mariaDb = await verifyMariaDbApi(); const mongoDb = await verifyMongo(); if (!mariaDb || !mongoDb) return res.status(503).json({ success: false, status: 'not_ready', mariaDb: mariaDb ? 'available' : 'unavailable', mongoDb: mongoDb ? 'available' : 'unavailable' }); res.json({ success: true, status: 'ready', mariaDb: 'available', mongoDb: 'available' }); };
