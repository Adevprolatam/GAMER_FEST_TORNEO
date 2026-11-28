import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/jwt-auth.middleware.js';
import { listUsers, createJudge, profile, updateStatus } from '../controllers/user.controller.js';
import { validateBody, validateParams, validateQuery } from '../middlewares/validation.middleware.js';
import { createUserSchema, updateProfileSchema, usersQuerySchema, userIdSchema, userStatusSchema } from '../validators/user.validator.js';

export const userRoutes = () => {
  const r = Router();
  r.use(authenticate);
  r.get('/', authorize('ADMIN'), validateQuery(usersQuerySchema), listUsers);
  r.post('/', authorize('ADMIN'), validateBody(createUserSchema), createJudge);
  r.patch('/:id/status', authorize('ADMIN'), validateParams(userIdSchema), validateBody(userStatusSchema), updateStatus);
  r.patch('/me/profile', validateBody(updateProfileSchema), profile);
  return r;
};
