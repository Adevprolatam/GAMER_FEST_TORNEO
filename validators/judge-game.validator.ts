import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identificador inválido');
const text = (max: number) => z.string().trim().max(max).nullable().optional();

export const judgeGameUpdateSchema = z.object({ content: z.object({ shortDescription: text(300), description: text(5000), trailerUrl: z.string().url().nullable().optional() }).partial().optional() });
const nonNegativeNumber = z.number().finite().min(0).max(100000).nullable().optional();
const textList = z.array(z.string().trim().min(1).max(160)).max(100).optional();
const ruleItem = z.object({ id: z.string().trim().min(1).max(100).optional(), title: z.string().trim().max(160).optional(), description: z.string().trim().max(2000).optional(), enabled: z.boolean().optional() }).passthrough();
const competitiveConfig = z.object({
  participantConfig: z.object({ minEntries: nonNegativeNumber, maxEntries: nonNegativeNumber, exactEntries: nonNegativeNumber }).passthrough().optional(),
  teamConfig: z.object({ playersPerTeam: nonNegativeNumber, maxSubstitutes: nonNegativeNumber, minimumPlayersToStart: nonNegativeNumber }).passthrough().optional(),
  defaultMatchConfig: z.object({ bestOf: nonNegativeNumber, winsRequired: nonNegativeNumber, durationMinutes: nonNegativeNumber, targetScore: nonNegativeNumber, allowDraw: z.boolean().optional(), unit: z.string().trim().max(80).optional(), tieBreaker: z.string().trim().max(160).optional() }).passthrough().optional(),
  phaseOverrides: z.array(z.record(z.string(), z.unknown())).max(100).optional(),
  punctualityMinutes: nonNegativeNumber,
  allowedPlatforms: textList,
  rules: z.string().max(20000).optional(),
  sanctions: z.array(ruleItem).max(100).optional(),
  customRules: z.array(ruleItem).max(100).optional(),
  configurationSchema: z.object({ fields: z.array(z.record(z.string(), z.unknown())).max(100).optional() }).passthrough().optional(),
}).passthrough();
export const judgeGameConfigurationSchema = z.object({ competitiveConfig: competitiveConfig.nullable() });
export const judgeGameMediaSchema = z.object({ kind: z.enum(['cover', 'banner']), dataUri: z.string().min(30).max(8_000_000) });
export const judgeParticipantIdSchema = z.object({ gameId: objectId, participantId: z.string().trim().min(1).max(100) });
export const judgeParticipantStateSchema = z.object({ attendance: z.enum(['PENDING', 'PRESENT', 'ABSENT']).optional(), eligibility: z.enum(['PENDING', 'ELIGIBLE', 'REVIEW', 'INELIGIBLE']).optional(), competitiveStatus: z.enum(['ELIGIBLE', 'IN_COMPETITION', 'QUALIFIED', 'ELIMINATED', 'DISQUALIFIED', 'WITHDRAWN']).optional(), reason: z.string().trim().max(1000).optional() }).refine((value) => Object.keys(value).length > 0, 'Debes enviar al menos un estado');
export const judgeParticipantBulkStateSchema = z.object({ participantIds: z.array(z.string().trim().min(1).max(100)).min(1).max(100), state: judgeParticipantStateSchema });
