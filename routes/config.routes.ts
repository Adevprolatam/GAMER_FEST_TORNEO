import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/jwt-auth.middleware.js';
import { validateBody } from '../middlewares/validation.middleware.js';
import { updateJudgeRegistrationCode } from '../controllers/config.controller.js';
import { configValueSchema } from '../validators/config.validator.js';

export const configRoutes = () => { const router = Router(); router.use(authenticate, authorize('ADMIN')); router.patch('/judge-registration-code', validateBody(configValueSchema), updateJudgeRegistrationCode); return router; };

