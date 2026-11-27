import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/jwt-auth.middleware.js';
import { validateBody, validateParams, validateQuery } from '../middlewares/validation.middleware.js';
import { categoryCreateSchema, categoryIdSchema, categoryQuerySchema, categoryUpdateSchema } from '../validators/category.validator.js';
import { createCategory, deleteCategory, getCategory, listCategories, updateCategory, updateCategoryStatus } from '../controllers/category.controller.js';

export const categoryRoutes = () => { const r = Router(); r.use(authenticate, authorize('ADMIN')); r.get('/', validateQuery(categoryQuerySchema), listCategories); r.get('/:id', validateParams(categoryIdSchema), getCategory); r.post('/', validateBody(categoryCreateSchema), createCategory); r.patch('/:id', validateParams(categoryIdSchema), validateBody(categoryUpdateSchema), updateCategory); r.patch('/:id/status', validateParams(categoryIdSchema), updateCategoryStatus); r.delete('/:id', validateParams(categoryIdSchema), deleteCategory); return r; };
