import { z } from 'zod';

export const configValueSchema = z.object({ value: z.string().trim().min(1).max(200) });
export const competitionLimitSchema = z.object({ value: z.coerce.number().int().min(1).max(100) });

