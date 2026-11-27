import type { Request, Response, NextFunction } from 'express';
import { CategoryService } from '../services/category.service.js';
import { categoryCreateSchema, categoryIdSchema, categoryQuerySchema, categoryUpdateSchema } from '../validators/category.validator.js';

const service = new CategoryService();
export const listCategories = async (req: Request, res: Response, next: NextFunction) => { try { res.json({ success: true, message: 'Categorías obtenidas correctamente', ...(await service.list(categoryQuerySchema.parse(req.query))) }); } catch (e) { next(e); } };
export const getCategory = async (req: Request, res: Response, next: NextFunction) => { try { res.json({ success: true, message: 'Categoría obtenida correctamente', data: await service.get(categoryIdSchema.parse(req.params).id) }); } catch (e) { next(e); } };
export const createCategory = async (req: Request, res: Response, next: NextFunction) => { try { res.status(201).json({ success: true, message: 'Categoría creada correctamente', data: await service.create(categoryCreateSchema.parse(req.body), req.auth!.userId) }); } catch (e) { next(e); } };
export const updateCategory = async (req: Request, res: Response, next: NextFunction) => { try { res.json({ success: true, message: 'Categoría actualizada correctamente', data: await service.update(categoryIdSchema.parse(req.params).id, categoryUpdateSchema.parse(req.body), req.auth!.userId) }); } catch (e) { next(e); } };
export const updateCategoryStatus = async (req: Request, res: Response, next: NextFunction) => { try { const body = req.body as { active?: boolean }; if (typeof body.active !== 'boolean') return res.status(400).json({ success: false, message: 'El campo active es obligatorio.' }); res.json({ success: true, message: 'Estado de categoría actualizado correctamente', data: await service.status(categoryIdSchema.parse(req.params).id, body.active, req.auth!.userId) }); } catch (e) { next(e); } };
export const deleteCategory = async (req: Request, res: Response, next: NextFunction) => { try { await service.remove(categoryIdSchema.parse(req.params).id); res.status(204).send(); } catch (e) { next(e); } };
