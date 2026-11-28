import { z } from 'zod';
export const assignmentIdSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) });
export const assignmentUpdateSchema = z.object({ judgeIds: z.array(z.string().regex(/^[a-f\d]{24}$/i)).max(20), leadJudgeId: z.string().regex(/^[a-f\d]{24}$/i).nullable().optional(), notes: z.string().max(1000).optional() });
