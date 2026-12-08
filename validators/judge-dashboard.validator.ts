import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identificador inválido');

export const judgeGameIdSchema = z.object({ gameId: objectId });
export const judgeCompetitionIdSchema = z.object({ competitionId: objectId });
export const judgeDashboardQuerySchema = z.object({ gameId: objectId.optional() });
export const judgeListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  status: z.string().trim().max(40).optional(),
  modality: z.enum(['INDIVIDUAL', 'TEAM']).optional(),
});

export type JudgeListQuery = z.infer<typeof judgeListQuerySchema>;
