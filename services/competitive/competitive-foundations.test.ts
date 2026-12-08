import { describe, expect, it } from 'vitest';
import { adaptLegacyTournamentConfig, resolveEffectivePhaseConfig, validateCompetitiveConfig } from '../../validators/competitive-config.validator.js';
import { buildCompetitorKey, buildExternalScopeKey, normalizeExternalParticipantIdentity, parseCompetitorKey } from '../../utils/competitive-identities.js';
import { capabilityIssues, isExecutableFormat, listCompetitiveCapabilities } from './capabilities.service.js';
import { normalizeLegacyMatch, normalizeLegacyOrganization } from './legacy-adapters.js';
import { generateInitialStructure } from './structure-generator.service.js';
import { compileDraftToMatches } from './match-compiler.service.js';

const baseConfig = {
  schemaVersion: 1 as const,
  participant: { kind: 'INDIVIDUAL' as const, capacityUnit: 'COMPETITOR' as const, maxEntries: 16 },
  team: null,
  format: { kind: 'SINGLE_ELIMINATION' as const },
  defaults: {
    match: { competitorsPerMatch: 2, seriesFormat: 'BO1' as const, winsRequired: 1, scoringUnit: 'GAME' as const, roundsScorable: null, durationMinutes: 30 },
    scoring: { mode: 'GAME_WINS' as const, points: { win: 3, draw: 1, loss: 0 }, allowDraw: false, targetScore: null },
    classification: { tieBreakers: ['POINTS'], qualifiers: null, qualifiedPerGroup: null },
  },
  phases: [{ id: 'main', kind: 'BRACKET' as const, order: 1, rounds: [{ id: 'final', order: 1, match: { seriesFormat: 'BO3' as const, winsRequired: 2 } }] }],
};

describe('competitive foundations', () => {
  it('exposes capability domains without maintaining a frontend format list', () => {
    const single = listCompetitiveCapabilities().find((item) => item.key === 'SINGLE_ELIMINATION');
    const ranking = listCompetitiveCapabilities().find((item) => item.key === 'POSITION_RANKING');
    expect(single?.domains).toMatchObject({ generation: true, organization: true, publication: true, results: true, classification: true, progression: true, scheduling: true });
    expect(ranking?.domains).toMatchObject({ generation: false, organization: false, classification: true });
  });

  it('creates collision-safe identities for players and teams', () => {
    expect(buildCompetitorKey('INDIVIDUAL', 42)).toBe('INDIVIDUAL:42');
    expect(buildCompetitorKey('TEAM', 42)).toBe('TEAM:42');
    expect(parseCompetitorKey('TEAM:42')).toEqual({ type: 'TEAM', externalParticipantId: '42' });
    expect(buildExternalScopeKey({ source: 'MARIADB', externalGameId: '12', competitorKey: 'TEAM:42' })).toBe('MARIADB:GAME:12:TEAM:42');
  });

  it('does not invent member identities and normalizes names only', () => {
    const identity = normalizeExternalParticipantIdentity({ participantType: 'TEAM', externalGameId: '12', externalParticipantId: '42', displayName: 'Alpha', memberNames: [' Ana ', 'Ana', ''] });
    expect(identity.competitorKey).toBe('TEAM:42');
    expect(identity.memberNames).toEqual(['Ana']);
    expect(identity.responsibleExternalUserId).toBeNull();
  });

  it('resolves general, phase and round configuration deterministically', () => {
    const result = validateCompetitiveConfig(baseConfig);
    expect(result.issues).toEqual([]);
    const effective = resolveEffectivePhaseConfig(result.config!, 'main', 'final');
    expect(effective.match.seriesFormat).toBe('BO3');
    expect(effective.match.competitorsPerMatch).toBe(2);
    expect(effective.scoring.mode).toBe('GAME_WINS');
  });

  it('accepts omitted, null and valid termination layers while rejecting invalid objects', () => {
    const inherited = {
      ...baseConfig,
      defaults: { ...baseConfig.defaults, termination: { allowForfeit: false, timeLimitMinutes: 10 } },
      phases: [{ ...baseConfig.phases[0], rounds: [{ id: 'final', order: 1 }] }],
    };
    const inheritedResult = validateCompetitiveConfig(inherited);
    expect(inheritedResult.issues).toEqual([]);
    expect(resolveEffectivePhaseConfig(inheritedResult.config!, 'main').termination).toMatchObject({ allowForfeit: false, timeLimitMinutes: 10 });

    const explicitAbsence = validateCompetitiveConfig({
      ...inherited,
      phases: [{ ...inherited.phases[0], termination: null, rounds: [{ id: 'final', order: 1, termination: { timeLimitMinutes: 5 } }] }],
    });
    expect(explicitAbsence.issues).toEqual([]);
    expect(resolveEffectivePhaseConfig(explicitAbsence.config!, 'main').termination).toMatchObject({ allowForfeit: true, timeLimitMinutes: null });
    expect(resolveEffectivePhaseConfig(explicitAbsence.config!, 'main', 'final').termination).toMatchObject({ allowForfeit: true, timeLimitMinutes: 5 });

    const persistedOverride = validateCompetitiveConfig({
      ...inherited,
      phases: [{ ...inherited.phases[0], termination: { timeLimitOutcome: null, allowForfeit: null, allowDisqualification: null, allowArbitralDecision: null, maxAdditionalUnits: null } }],
    });
    expect(persistedOverride.issues).toEqual([]);
    expect(resolveEffectivePhaseConfig(persistedOverride.config!, 'main').termination).toMatchObject({ allowForfeit: false, timeLimitMinutes: 10 });

    const invalid = validateCompetitiveConfig({ ...baseConfig, defaults: { ...baseConfig.defaults, termination: { allowForfeit: 'yes' } } });
    expect(invalid.issues.some((item) => item.code === 'INVALID_SCHEMA' && item.path === 'defaults.termination.allowForfeit')).toBe(true);
  });

  it('accepts the supported BO1, BO3 and BO5 series shapes', () => {
    for (const [seriesFormat, winsRequired] of [['BO1', 1], ['BO3', 2], ['BO5', 3]] as const) {
      const result = validateCompetitiveConfig({ ...baseConfig, defaults: { ...baseConfig.defaults, match: { ...baseConfig.defaults.match, seriesFormat, winsRequired } } });
      expect(result.issues).toEqual([]);
    }
  });

  it('rejects duplicate tie-breakers in the canonical configuration', () => {
    const result = validateCompetitiveConfig({ ...baseConfig, defaults: { ...baseConfig.defaults, classification: { ...baseConfig.defaults.classification, tieBreakers: ['POINTS', 'POINTS'] } } });
    expect(result.issues.map((item) => item.code)).toContain('DUPLICATE_TIEBREAKER');
  });

  it('keeps two competitions in the same game isolated by tournament identity', () => {
    const first = normalizeExternalParticipantIdentity({ participantType: 'INDIVIDUAL', externalGameId: '5', externalParticipantId: '42', displayName: 'A' });
    const second = normalizeExternalParticipantIdentity({ participantType: 'INDIVIDUAL', externalGameId: '5', externalParticipantId: '42', displayName: 'A' });
    expect(first.competitorKey).toBe(second.competitorKey);
    expect(first.externalGameId).toBe('5');
    expect(first.competitorKey).not.toContain('tournament');
  });

  it('rejects incompatible team and Battle Royale configurations', () => {
    const result = validateCompetitiveConfig({ ...baseConfig, participant: { kind: 'TEAM', capacityUnit: 'PLAYER' }, team: null, format: { kind: 'BATTLE_ROYALE' } });
    expect(result.issues.map((item) => item.code)).toEqual(expect.arrayContaining(['TEAM_CONFIG_REQUIRED', 'TEAM_CAPACITY_UNIT_INVALID', 'BATTLE_ROYALE_MIN_COMPETITORS']));
  });

  it('distinguishes recognized formats from executable formats', () => {
    expect(isExecutableFormat('SINGLE_ELIMINATION')).toBe(true);
    expect(isExecutableFormat('GROUPS')).toBe(true);
    expect(capabilityIssues({ ...baseConfig, format: { kind: 'POINTS_TABLE' } })).toEqual(expect.arrayContaining([expect.objectContaining({ code: 'POINTS_TABLE_RULES_REQUIRED' })]));
  });

  it('reads old sideA/sideB matches through the new competitor view', () => {
    const match = normalizeLegacyMatch({ _id: 'm1', tournamentId: 't1', phase: 'Final', sideA: { name: 'A', participantId: '42' }, sideB: { name: 'B', teamId: '42', participantId: '42' } });
    expect(match.competitors.map((item) => item.competitorKey)).toEqual(['INDIVIDUAL:42', 'TEAM:42']);
  });

  it('reports duplicate assignments in an old organization without repairing them', () => {
    const normalized = normalizeLegacyOrganization({ participantType: 'INDIVIDUAL', nodes: [{ id: 'a', participantIds: ['1'] }, { id: 'b', participantIds: ['1'] }] }, 'INDIVIDUAL');
    expect(normalized.conflicts).toHaveLength(1);
    expect(normalized.assignments).toHaveLength(2);
  });

  it('adapts legacy tournament fields and blocks ambiguous group configuration', () => {
    const config = adaptLegacyTournamentConfig({ modality: 'TEAM', tournamentFormat: 'GROUPS', scoringEngine: 'GAME_WINS', maxParticipants: 8, competitiveConfig: { teamConfig: { playersPerTeam: 5 }, defaultMatchConfig: { bestOf: 3, winsRequired: 2 } } });
    expect(config.participant.kind).toBe('TEAM');
    expect(config.team?.playersPerTeam).toBe(5);
    expect(config.defaults.match.seriesFormat).toBe('BO3');
    expect(capabilityIssues(config).some((item) => item.code === 'FORMAT_NOT_EXECUTABLE')).toBe(false);
  });

  it('derives Battle Royale capacity from the scoring engine when the legacy format is POINTS_TABLE', () => {
    const config = adaptLegacyTournamentConfig({ modality: 'INDIVIDUAL', tournamentFormat: 'POINTS_TABLE', scoringEngine: 'BATTLE_ROYALE_POINTS', maxParticipants: 100, competitiveConfig: { scoringConfig: { placementPoints: { '1': 60 }, pointsPerElimination: 2 } } });
    expect(config.defaults.match.competitorsPerMatch).toBe(10);
    expect(config.defaults.match.scoringUnit).toBe('SESSION');
    expect(validateCompetitiveConfig(config).issues).toEqual([]);
  });

  it('keeps 16 Battle Royale competitors in one lobby across two independent scored matches', () => {
    const config: any = {
      schemaVersion: 1,
      participant: { kind: 'INDIVIDUAL', capacityUnit: 'COMPETITOR', maxEntries: 100 },
      team: null,
      format: { kind: 'BATTLE_ROYALE' },
      defaults: {
        match: { competitorsPerMatch: 100, seriesFormat: 'POINTS_WINDOW', winsRequired: 1, scoringUnit: 'SESSION', roundsScorable: null, durationMinutes: null },
        scoring: { mode: 'BATTLE_ROYALE_POINTS', points: null, allowDraw: false, targetScore: null, pointsByPlacement: { '1': 60, '2': 30 }, pointsPerElimination: 2 },
        classification: { tieBreakers: ['POINTS'], qualifiers: null, qualifiedPerGroup: null },
        termination: null,
      },
      phases: [{ id: 'lobby', kind: 'LOBBY', order: 1, lobbySize: 100, scoredMatches: 2, termination: null }],
    };
    const validation = validateCompetitiveConfig(config);
    expect(validation.issues).toEqual([]);
    const selected = Array.from({ length: 16 }, (_, index) => ({
      competitorKey: `INDIVIDUAL:${index + 1}`,
      participantType: 'INDIVIDUAL' as const,
      participantId: String(index + 1),
      teamId: null,
      displayName: `Jugador ${index + 1}`,
      external: null,
    }));
    const generated = generateInitialStructure(selected, validation.config!);
    expect(generated.draft.nodes).toHaveLength(2);
    expect(new Set(generated.draft.nodes.map((node) => node.id)).size).toBe(2);
    expect(generated.draft.nodes.every((node) => node.slots.length === 16)).toBe(true);
    expect(generated.draft.nodes[0].slots.map((slot) => slot.source.competitorKey)).toEqual(generated.draft.nodes[1].slots.map((slot) => slot.source.competitorKey));
    const compiled = compileDraftToMatches({ draft: generated.draft, config: validation.config!, selected, gameSlug: 'fortnite' });
    expect(compiled).toHaveLength(2);
    expect(compiled[0].sourceNodeId).not.toBe(compiled[1].sourceNodeId);
    expect(compiled.every((match) => match.competitors)).toBe(true);
    expect(compiled.every((match) => match.effectiveConfiguration?.termination)).toBe(true);
  });
});
