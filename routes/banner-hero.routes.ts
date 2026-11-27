import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/jwt-auth.middleware.js';
import { validateBody, validateParams, validateQuery } from '../middlewares/validation.middleware.js';
import { createBanner, deleteBanner, getBanner, listActiveBanners, listBanners, updateBanner } from '../controllers/banner-hero.controller.js';
import { bannerHeroCreateSchema, bannerHeroIdSchema, bannerHeroQuerySchema, bannerHeroUpdateSchema } from '../validators/banner-hero.validator.js';
export const bannerHeroRoutes = () => { const r = Router(); r.get('/active', listActiveBanners); r.use(authenticate, authorize('ADMIN')); r.get('/', validateQuery(bannerHeroQuerySchema), listBanners); r.get('/:id', validateParams(bannerHeroIdSchema), getBanner); r.post('/', validateBody(bannerHeroCreateSchema), createBanner); r.patch('/:id', validateParams(bannerHeroIdSchema), validateBody(bannerHeroUpdateSchema), updateBanner); r.delete('/:id', validateParams(bannerHeroIdSchema), deleteBanner); return r; };
