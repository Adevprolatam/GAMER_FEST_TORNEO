import { Router } from 'express'; import { liveController, readyController } from '../controllers/health.controller.js';
export const healthRoutes = () => Router().get('/live', liveController).get('/ready', readyController);
