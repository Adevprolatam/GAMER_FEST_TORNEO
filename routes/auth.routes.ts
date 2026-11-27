import { Router } from 'express';
import { login, refresh, logout, me, changePassword, registerJudge } from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/jwt-auth.middleware.js';
import { validateBody } from '../middlewares/validation.middleware.js';
import { loginSchema, refreshSchema, changePasswordSchema, publicRegisterSchema } from '../validators/auth.validator.js';

export const authRoutes = () => {
  const r = Router();
  r.post('/login', validateBody(loginSchema), login);
  r.post('/register', validateBody(publicRegisterSchema), registerJudge);
  r.post('/refresh', validateBody(refreshSchema), refresh);
  r.post('/logout', authenticate, logout);
  r.post('/logout-all', authenticate, logout);
  r.get('/me', authenticate, me);
  r.patch('/change-password', authenticate, validateBody(changePasswordSchema), changePassword);
  return r;
};
