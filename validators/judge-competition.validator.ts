import { z } from 'zod';
import { competitiveConfigSchema } from './competitive-config.validator.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identificador inválido');
const config = z.record(z.string(), z.unknown()).optional();
const capacityPolicy = z.enum(['INHERIT_EXTERNAL', 'CUSTOM_LIMIT']).optional();
const capacityLimit = z.number().int().positive().nullable().optional();

export const judgeCompetitionCreateSchema = z.object({
  name: z.string().trim().min(3).max(120),
  edition: z.string().trim().max(80).optional(),
  modality: z.enum(['INDIVIDUAL', 'TEAM']),
  eventMode: z.enum(['PRESENCIAL', 'VIRTUAL', 'HIBRIDA']).nullable().optional(),
  logistics: config,
  competitionType: z.enum(['DUEL', 'TEAM_VS_TEAM', 'BATTLE_ROYALE', 'FREE_FOR_ALL']).nullable().optional(),
  tournamentFormat: z.enum(['SINGLE_ELIMINATION', 'DOUBLE_ELIMINATION', 'ROUND_ROBIN', 'GROUPS', 'GROUPS_AND_BRACKET', 'POINTS_TABLE', 'BATTLE_ROYALE']),
  scoringEngine: z.enum(['GAME_WINS', 'ROUND_WINS', 'MAP_WINS', 'AGGREGATE_SCORE', 'DIRECT_RESULT', 'TARGET_SCORE', 'BATTLE_ROYALE_POINTS', 'WIN_DRAW_LOSS', 'POSITION_POINTS', 'CUMULATIVE_POINTS']),
  scoringSystem: z.enum(['POINTS', 'SINGLE_ELIMINATION', 'GROUPS']).default('SINGLE_ELIMINATION'),
  maxParticipants: capacityLimit,
  capacityPolicy,
  customCapacityLimit: capacityLimit,
  description: z.string().max(5000).nullable().optional(),
  rules: z.string().max(10000).optional(),
  competitiveConfig: config,
  competitiveConfiguration: competitiveConfigSchema.optional(),
});
export const judgeCompetitionUpdateSchema = judgeCompetitionCreateSchema.partial().omit({ edition: true });
export const judgeCompetitionStatusSchema = z.object({ status: z.enum(['DRAFT', 'OPEN', 'CHECK_IN', 'READY', 'IN_PROGRESS', 'PAUSED', 'FINISHED', 'CANCELLED']), reason: z.string().trim().max(500).optional() }).refine((value) => value.status !== 'CANCELLED' || Boolean(value.reason), { message: 'La cancelación requiere un motivo.', path: ['reason'] });
export const judgeGenerateSchema = z.object({ participantIds: z.array(z.string().trim().min(1).max(100)).min(2).max(128).optional(), expectedVersion: z.number().int().min(1).optional() });
const resultUnitSchema = z.object({ sequence: z.number().int().positive(), scoreA: z.number().int().min(0), scoreB: z.number().int().min(0), status: z.enum(['RECORDED', 'VOID']).optional(), reason: z.string().trim().max(300).nullable().optional() });
const resultEntrySchema = z.object({ competitorKey: z.string().trim().min(1).max(160), score: z.number().int().min(0).optional(), placement: z.number().int().positive().optional(), eliminations: z.number().int().min(0).optional(), metrics: z.record(z.string(), z.number().finite()).optional() });
export const judgeCompetitionResultSchema = z.object({ expectedResultVersion: z.number().int().min(0).optional(), status: z.enum(['PROVISIONAL', 'CONFIRMED']).default('CONFIRMED'), scoreA: z.number().int().min(0).optional(), scoreB: z.number().int().min(0).optional(), units: z.array(resultUnitSchema).max(25).optional(), entries: z.array(resultEntrySchema).max(128).optional(), winnerCompetitorKey: z.string().trim().min(1).max(160).optional(), finishReason: z.enum(['NORMAL', 'TARGET_REACHED', 'TIME_LIMIT', 'ADDITIONAL_UNIT', 'FORFEIT', 'DISQUALIFICATION', 'ARBITRAL_DECISION', 'DRAW']).optional(), resolutionReason: z.string().trim().max(500).nullable().optional(), correctionReason: z.string().trim().max(500).optional() }).superRefine((value, context) => { const administrative = ['FORFEIT', 'DISQUALIFICATION', 'ARBITRAL_DECISION'].includes(value.finishReason || ''); if (value.scoreA === undefined && value.scoreB === undefined && !value.units?.length && !value.entries?.length && !value.winnerCompetitorKey) context.addIssue({ code: 'custom', path: ['scoreA'], message: 'Registra un marcador, unidades, resultados por competidor o una resolución administrativa.' }); if ((value.scoreA === undefined) !== (value.scoreB === undefined)) context.addIssue({ code: 'custom', path: ['scoreA'], message: 'Debes enviar ambos lados del marcador.' }); if (administrative && !value.winnerCompetitorKey) context.addIssue({ code: 'custom', path: ['winnerCompetitorKey'], message: 'La resolución administrativa requiere declarar el ganador.' }); if (value.correctionReason !== undefined && !value.correctionReason.trim()) context.addIssue({ code: 'custom', path: ['correctionReason'], message: 'El motivo de corrección no puede estar vacío.' }); });
export const judgeMatchIdSchema = z.object({ matchId: objectId });
export const judgeMatchScheduleSchema = z.object({ startsAt: z.coerce.date(), endsAt: z.coerce.date(), roomId: objectId.nullable().optional(), judgeId: objectId.nullable().optional(), location: z.string().trim().max(120).nullable().optional() }).superRefine((value, ctx) => { if (value.startsAt >= value.endsAt) ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'El final debe ser posterior al inicio.' }); });
