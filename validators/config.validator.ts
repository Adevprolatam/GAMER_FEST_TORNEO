import { z } from 'zod';

export const configValueSchema = z.object({ value: z.string().trim().min(1).max(200) });

