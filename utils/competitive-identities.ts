import type { CompetitiveParticipantType, ExternalParticipantIdentity } from '../interfaces/competitive-domain.js';

export function buildCompetitorKey(type: CompetitiveParticipantType, externalParticipantId: string | number): string {
  const id = String(externalParticipantId ?? '').trim();
  if (!id) throw new Error('El identificador externo del competidor es obligatorio.');
  return `${type}:${id}`;
}

export function parseCompetitorKey(value: string): { type: CompetitiveParticipantType; externalParticipantId: string } {
  const match = /^(INV|INDIVIDUAL|TEAM):(.+)$/.exec(String(value || '').trim());
  if (!match) throw new Error(`Clave de competidor inválida: ${value}`);
  return { type: match[1] === 'INV' ? 'INDIVIDUAL' : match[1] as CompetitiveParticipantType, externalParticipantId: match[2] };
}

export function buildExternalScopeKey(identity: Pick<ExternalParticipantIdentity, 'source' | 'externalGameId'> & { competitorKey: string }): string {
  return `${identity.source}:GAME:${String(identity.externalGameId)}:${identity.competitorKey}`;
}

export function normalizeMemberNames(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.map((value) => String(value ?? '').trim()).filter(Boolean))];
}

export function normalizeExternalParticipantIdentity(input: Partial<ExternalParticipantIdentity> & { participantType: CompetitiveParticipantType }): ExternalParticipantIdentity & { competitorKey: string } {
  const externalParticipantId = String(input.externalParticipantId ?? '').trim();
  if (!externalParticipantId) throw new Error('externalParticipantId es obligatorio.');
  return {
    source: 'MARIADB',
    externalGameId: String(input.externalGameId ?? '').trim(),
    externalParticipantId,
    externalRegistrationId: input.externalRegistrationId ? String(input.externalRegistrationId) : null,
    externalTeamId: input.externalTeamId ? String(input.externalTeamId) : null,
    responsibleExternalUserId: input.responsibleExternalUserId ? String(input.responsibleExternalUserId) : null,
    displayName: String(input.displayName ?? '').trim(),
    captainName: input.captainName ? String(input.captainName).trim() : null,
    memberNames: normalizeMemberNames(input.memberNames),
    competitorKey: buildCompetitorKey(input.participantType, externalParticipantId),
  };
}
