import type { Request, Response, NextFunction } from 'express';
import { PromoBannerModel } from '../models/promo-banner.model.js';
export const listActivePromoBanners = async (_req: Request, res: Response, next: NextFunction) => { try { const now = new Date(); const data = await PromoBannerModel.find({ visible: true, startDate: { $lte: now }, endDate: { $gte: now } }).sort({ displayOrder: 1, startDate: -1 }).limit(10).lean(); res.json({ success: true, message: 'Promo banners activos obtenidos correctamente', data }); } catch (e) { next(e); } };
