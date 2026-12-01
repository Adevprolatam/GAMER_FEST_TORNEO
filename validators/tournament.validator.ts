import { z } from 'zod';
import { competitiveConfigSchema } from './competitive-config.validator.js';

const configSchema = z.record(z.string(), z.any()).optional();
const datesSchema = { registrationStartsAt: z.coerce.date().optional(), registrationEndsAt: z.coerce.date().optional(), startsAt: z.coerce.date().optional() };
export const tournamentIdSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, 'Identificador de torneo inválido') });
export const tournamentCreateSchema = z.object({
  name: z.string().trim().min(3).max(150), gameId: z.string().regex(/^[a-f\d]{24}$/i), templateId: z.string().regex(/^[a-f\d]{24}$/i).optional(), edition: z.string().trim().max(50).optional(),
  modality: z.enum(['INDIVIDUAL', 'TEAM']).optional(), eventMode: z.enum(['PRESENCIAL', 'VIRTUAL', 'HIBRIDA']).nullable().optional(), logistics: configSchema, scoringSystem: z.enum(['POINTS', 'SINGLE_ELIMINATION', 'GROUPS']).optional(), maxParticipants: z.number().int().positive().nullable().optional(), maxEntries: z.number().int().positive().nullable().optional(), status: z.literal('DRAFT').optional(), ...datesSchema,
  rules: z.string().max(10000).optional(), points: z.object({ win: z.number().int().min(0), draw: z.number().int().min(0), loss: z.number().int().min(0) }).optional(), tournamentFormat: z.string().optional(), scoringEngine: z.string().optional(), competitiveConfig: configSchema, competitiveConfiguration: competitiveConfigSchema.optional(),
});
export const tournamentUpdateSchema = tournamentCreateSchema.omit({ gameId: true, modality: true, status: true, templateId: true }).partial();
export const tournamentStatusSchema = z.object({ status: z.enum(['DRAFT', 'OPEN', 'CHECK_IN', 'READY', 'IN_PROGRESS', 'PAUSED', 'FINISHED', 'CANCELLED']) });
