import type { CompetitiveParticipantType } from '../../interfaces/competitive-domain.js';
import { adaptLegacyTournamentConfig } from '../../validators/competitive-config.validator.js';
import { buildCompetitorKey } from '../../utils/competitive-identities.js';
import type { NormalizedCompetitor, NormalizedMatch } from '../../interfaces/competitive-domain.js';

const text = (value: unknown): string | null => value === null || value === undefined || value === '' ? null : String(value);

export function normalizeLegacyMatch(input: any): NormalizedMatch {
  const legacyCompetitors = [input.sideA, input.sideB].filter(Boolean).map((side: any, slot: number): NormalizedCompetitor => ({
    slot,
    competitorKey: side.participantId ? buildCompetitorKey(side.teamId ? 'TEAM' : 'INDIVIDUAL', side.participantId) : null,
    displayName: text(side.name),
    participantId: text(side.participantId),
    teamId: text(side.teamId),
    source: { type: side.isBye ? 'BYE' : 'PARTICIPANT' },
    score: side.score ?? null,
    placement: null,
  }));
  const competitors = Array.isArray(input.competitors) ? input.competitors.map((item: any, index: number) => ({ ...item, slot: Number.isInteger(item.slot) ? item.slot : index })) : legacyCompetitors;
  return {
    id: text(input._id),
    tournamentId: text(input.tournamentId),
    phaseId: text(input.phaseId || input.phase),
    groupId: text(input.groupId),
    sourceNodeId: text(input.sourceNodeId),
    organizationVersion: Number.isInteger(input.organizationVersion) ? input.organizationVersion : null,
    competitors,
    legacy: input.sideA || input.sideB ? { sideA: input.sideA || null, sideB: input.sideB || null } : null,
  };
}

export interface LegacyOrganizationAssignment {
  nodeId: string;
  slot: number;
  competitorKey: string;
}

export interface LegacyOrganizationNormalization {
  participantIds: string[];
  assignments: LegacyOrganizationAssignment[];
  conflicts: { code: string; participantId: string; firstNodeId: string; secondNodeId: string }[];
}

export function normalizeLegacyOrganization(input: any, participantType: CompetitiveParticipantType): LegacyOrganizationNormalization {
  const assignments: LegacyOrganizationAssignment[] = [];
  const conflicts: LegacyOrganizationNormalization['conflicts'] = [];
  const firstAssignment = new Map<string, string>();
  for (const node of Array.isArray(input?.nodes) ? input.nodes : []) {
    const ids = Array.isArray(node.participantIds) ? node.participantIds : [];
    ids.forEach((rawId: unknown, slot: number) => {
      const participantId = String(rawId).trim();
      if (!participantId) return;
      const competitorKey = participantId.includes(':') ? participantId : buildCompetitorKey(participantType, participantId);
      const firstNodeId = firstAssignment.get(competitorKey);
      if (firstNodeId && firstNodeId !== String(node.id)) conflicts.push({ code: 'PARTICIPANT_ASSIGNED_TO_MULTIPLE_NODES', participantId: competitorKey, firstNodeId, secondNodeId: String(node.id) });
      else firstAssignment.set(competitorKey, String(node.id));
      assignments.push({ nodeId: String(node.id), slot, competitorKey });
    });
  }
  return { participantIds: [...firstAssignment.keys()], assignments, conflicts };
}

export { adaptLegacyTournamentConfig };
