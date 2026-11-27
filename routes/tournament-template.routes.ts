import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/jwt-auth.middleware.js';
import { validateBody, validateParams, validateQuery } from '../middlewares/validation.middleware.js';
import { createTemplate, getTemplate, listTemplates, templatesByGame, updateTemplate, validateTemplate } from '../controllers/tournament-template.controller.js';
import { templateCreateSchema, templateIdSchema, templateQuerySchema } from '../validators/tournament-template.validator.js';
export const tournamentTemplateRoutes = () => { const r = Router(); r.use(authenticate, authorize('ADMIN')); r.get('/', validateQuery(templateQuerySchema), listTemplates); r.get('/by-game/:id', templatesByGame); r.get('/:id', validateParams(templateIdSchema), getTemplate); r.post('/', validateBody(templateCreateSchema), createTemplate); r.patch('/:id', validateParams(templateIdSchema), validateBody(templateCreateSchema.partial()), updateTemplate); r.post('/:id/validate', validateParams(templateIdSchema), validateTemplate); return r; };
