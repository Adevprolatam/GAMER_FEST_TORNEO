import { z } from 'zod';

export const categoryIdSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, 'Identificador de categoría inválido') });
export const categoryQuerySchema = z.object({ page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().min(1).max(100).default(20), search: z.string().trim().max(100).optional(), active: z.enum(['true', 'false']).transform((v) => v === 'true').optional(), sortBy: z.enum(['name', 'displayOrder', 'createdAt']).default('displayOrder'), sortOrder: z.enum(['asc', 'desc']).default('asc') });
export const categoryCreateSchema = z.object({ name: z.string().trim().min(1).max(100), description: z.string().trim().max(500).default(''), active: z.boolean().default(true), displayOrder: z.number().int().min(0).default(0) });
export const categoryUpdateSchema = categoryCreateSchema.partial();
