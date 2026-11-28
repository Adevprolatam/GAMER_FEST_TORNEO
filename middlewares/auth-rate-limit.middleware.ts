import type { RequestHandler } from 'express';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const attempts = new Map<string, { count: number; resetAt: number }>();

export const authRateLimit: RequestHandler = (req, res, next) => {
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const current = attempts.get(key);
  const record = !current || current.resetAt <= now ? { count: 0, resetAt: now + WINDOW_MS } : current;
  record.count += 1;
  attempts.set(key, record);
  if (record.count > MAX_ATTEMPTS) {
    res.setHeader('Retry-After', Math.ceil((record.resetAt - now) / 1000));
    return res.status(429).json({ success: false, message: 'Demasiadas solicitudes. Inténtalo nuevamente más tarde.' });
  }
  return next();
};

