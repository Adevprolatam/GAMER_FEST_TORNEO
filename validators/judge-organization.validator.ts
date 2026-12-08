import { z } from 'zod';

const participantId = z.string().trim().min(1).max(100);
const point = z.number().finite().min(-100000).max(100000);
const slotSource = z.object({ type: z.enum(['PARTICIPANT', 'MATCH_WINNER', 'MATCH_LOSER', 'GROUP_RANK', 'BYE', 'EMPTY']), competitorKey: participantId.nullable().optional(), nodeId: z.string().trim().min(1).max(120).nullable().optional(), rank: z.number().int().positive().nullable().optional(), groupId: z.string().trim().min(1).max(120).nullable().optional() });
const slot = z.object({ index: z.number().int().min(0), source: slotSource });
const node = z.object({
  id: z.string().trim().min(1).max(120),
  type: z.enum(['PARTICIPANT', 'MATCH', 'GROUP', 'PHASE', 'BYE']),
  x: point,
  y: point,
  matchId: z.string().regex(/^[a-f\d]{24}$/i).nullable().optional(),
  participantIds: z.array(participantId).max(64).optional(),
  phaseId: z.string().trim().min(1).max(120).optional(),
  groupId: z.string().trim().min(1).max(120).nullable().optional(),
  roundIndex: z.number().int().min(0).max(100).optional(),
  roundId: z.string().trim().min(1).max(120).nullable().optional(),
  number: z.number().int().positive().optional(),
  label: z.string().trim().max(160).nullable().optional(),
  slots: z.array(slot).max(64).optional(),
  scheduleDraft: z.object({ startsAt: z.coerce.date().nullable().optional(), endsAt: z.coerce.date().nullable().optional(), roomId: z.string().regex(/^[a-f\d]{24}$/i).nullable().optional(), judgeId: z.string().regex(/^[a-f\d]{24}$/i).nullable().optional(), location: z.string().trim().max(120).nullable().optional() }).nullable().optional(),
  phaseIndex: z.number().int().min(0).max(100).optional(),
  groupIndex: z.number().int().min(0).max(100).optional(),
}).passthrough();
const assignment = z.object({ nodeId: z.string().trim().min(1).max(120), slot: z.number().int().min(0), competitorKey: participantId });
const edge = z.object({ fromNodeId: z.string().trim().min(1).max(120), fromSlot: z.enum(['WINNER', 'LOSER', 'RANK', 'BYE']), toNodeId: z.string().trim().min(1).max(120), toSlot: z.number().int().min(0) });

export const judgeCompetitionParticipantsQuerySchema = z.object({ search: z.string().trim().max(120).optional() });
export const judgeCompetitionParticipantsSchema = z.object({ participantIds: z.array(participantId).max(512) });
export const judgeOrganizationSaveSchema = z.object({
  expectedVersion: z.number().int().min(0).default(0),
  participantIds: z.array(participantId).max(512).default([]),
  schemaVersion: z.number().int().positive().optional(),
  configurationVersion: z.number().int().nonnegative().optional(),
  configuration: z.record(z.string(), z.unknown()).default({}),
  phases: z.array(z.record(z.string(), z.unknown())).max(128).default([]),
  phaseInstances: z.array(z.record(z.string(), z.unknown())).max(128).optional(),
  nodes: z.array(node).max(1024).default([]),
  assignments: z.array(assignment).max(4096).default([]),
  edges: z.array(edge).max(4096).default([]),
});
export const judgeOrganizationPublishSchema = z.object({ expectedVersion: z.number().int().min(1) });
export const judgeOrganizationValidateSchema = judgeOrganizationSaveSchema.extend({ forPublication: z.boolean().default(false) });
export const judgeOrganizationReconcileSchema = z.object({ expectedVersion: z.number().int().min(1) });
