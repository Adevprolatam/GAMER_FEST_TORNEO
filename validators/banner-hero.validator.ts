import { z } from 'zod';
const date = z.coerce.date();
export const bannerHeroIdSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, 'Identificador de banner inválido') });
export const bannerHeroQuerySchema = z.object({ visible: z.enum(['true', 'false']).transform((v) => v === 'true').optional(), page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().min(1).max(100).default(20) });
const bannerHeroFields = z.object({ image: z.string().url(), publicId: z.string().trim().max(255).nullable().optional(), subtitle: z.string().trim().min(1).max(120), title: z.string().trim().min(1).max(180), description: z.string().trim().max(500).default(''), buttonText: z.string().trim().min(1).max(80), href: z.string().trim().min(1).max(300), visible: z.boolean().default(true), startDate: date, endDate: date, displayOrder: z.number().int().min(0).default(0) });
const validateDates = (value: { startDate?: Date; endDate?: Date }, ctx: z.RefinementCtx) => { if (value.startDate && value.endDate && value.endDate < value.startDate) ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'endDate debe ser posterior a startDate' }); };
export const bannerHeroCreateSchema = bannerHeroFields.superRefine(validateDates);
export const bannerHeroUpdateSchema = bannerHeroFields.partial().superRefine(validateDates);
