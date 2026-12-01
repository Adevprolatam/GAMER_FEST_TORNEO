import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/jwt-auth.middleware.js';
import { listUsers, createJudge, profile, updateStatus, currentProfile, changePassword, updateProfileImage, deleteProfileImage } from '../controllers/user.controller.js';
import { validateBody, validateParams, validateQuery } from '../middlewares/validation.middleware.js';
import { createUserSchema, updateProfileSchema, usersQuerySchema, userIdSchema, userStatusSchema, passwordChangeSchema, profileImageSchema } from '../validators/user.validator.js';
import { authRateLimit } from '../middlewares/auth-rate-limit.middleware.js';

export const userRoutes = () => {
  const r = Router();
  r.use(authenticate);
  r.get('/me', currentProfile);
  r.get('/', authorize('ADMIN'), validateQuery(usersQuerySchema), listUsers);
  r.post('/', authorize('ADMIN'), validateBody(createUserSchema), createJudge);
  r.patch('/:id/status', authorize('ADMIN'), validateParams(userIdSchema), validateBody(userStatusSchema), updateStatus);
  r.patch('/me/profile', validateBody(updateProfileSchema), profile);
  r.patch('/me/profile-image', validateBody(profileImageSchema), updateProfileImage);
  r.delete('/me/profile-image', deleteProfileImage);
  r.post('/me/password', authRateLimit, validateBody(passwordChangeSchema), changePassword);
  return r;
};
