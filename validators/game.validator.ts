import { z } from 'zod';
const pagination = { page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().min(1).max(100).default(20), search: z.string().trim().max(100).optional(), genre: z.string().trim().max(100).optional(), modality: z.enum(['individual', 'grupo']).optional(), active: z.enum(['true', 'false']).transform((value) => value === 'true').optional(), sortBy: z.enum(['name', 'genre', 'modality', 'active', 'registrationCost', 'registrationDeadline', 'totalParticipants', 'totalTeams']).default('name'), sortOrder: z.enum(['asc', 'desc']).default('asc') };
export const gameQuerySchema = z.object(pagination);
export const gameIdentifierSchema = z.string().trim().min(1).max(150);
export type GameQuery = z.infer<typeof gameQuerySchema>;
export type GameParticipantQuery = Pick<GameQuery, 'page' | 'limit' | 'search' | 'sortBy' | 'sortOrder'>;
