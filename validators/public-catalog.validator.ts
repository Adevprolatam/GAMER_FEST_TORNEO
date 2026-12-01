import { z } from 'zod';

export const publicParticipantsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().max(100).optional(),
  competitionId: z.string().regex(/^[a-f\d]{24}$/i, 'Identificador de competición inválido').optional(),
});

export const publicCompetitionQuerySchema = z.object({
  competitionId: z.string().regex(/^[a-f\d]{24}$/i, 'Identificador de competición inválido').optional(),
});

export type PublicParticipantsQuery = z.infer<typeof publicParticipantsQuerySchema>;
