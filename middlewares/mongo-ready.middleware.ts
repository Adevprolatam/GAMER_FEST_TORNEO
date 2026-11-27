import type { Request, Response, NextFunction } from 'express';
import { verifyMongo } from '../config/mongodb.config.js';

export async function requireMongo(_req: Request, res: Response, next: NextFunction): Promise<void> {
  if (await verifyMongo()) return next();
  res.status(503).json({ success: false, message: 'MongoDB no está disponible temporalmente.' });
}
