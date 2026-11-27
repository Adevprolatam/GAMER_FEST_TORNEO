import type { RequestHandler } from 'express';
import { env } from '../config/env.config.js';
export const serviceAuth: RequestHandler = (req, res, next) => { if (!env.SERVICE_API_KEY) return res.status(503).json({ success: false, message: 'Autenticación administrativa no configurada' }); if (req.header('x-service-key') !== env.SERVICE_API_KEY) return res.status(401).json({ success: false, message: 'Autenticación requerida' }); next(); };
