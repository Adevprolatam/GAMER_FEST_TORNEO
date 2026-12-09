import { describe, expect, it } from 'vitest';
import type { CompetitiveConfig } from '../../interfaces/competitive-domain.js';
import type { SelectedCompetitor } from '../../interfaces/competitive-engine.js';
import { generateDoubleElimination, generateGroups, generateGroupsAndBracket, generateMultiCompetitorLobbies } from './advanced-structure.service.js';
import { generateSingleElimination } from './structure-generator.service.js';
import { compileDraftToMatches } from './match-compiler.service.js';
import { validateDraft } from './organization-draft.service.js';

const competitors = (count: number): SelectedCompetitor[] => Array.from({ length: count }, (_, index) => ({ competitorKey: `INDIVIDUAL:${index + 1}`, participantType: 'INDIVIDUAL', participantId: String(index + 1), teamId: null, displayName: `Player ${index + 1}`, external: null }));
const base = (kind: CompetitiveConfig['format']['kind'], phase: any, scoring: any = { mode: 'DIRECT_RESULT', allowDraw: false, points: { win: 3, draw: 1, loss: 0 } }): CompetitiveConfig => ({ schemaVersion: 1, participant: { kind: 'INDIVIDUAL', capacityUnit: 'COMPETITOR', maxEntries: 32 }, team: null, format: { kind, legs: 1 }, defaults: { match: { competitorsPerMatch: 2, seriesFormat: 'BO1', winsRequired: 1, scoringUnit: 'GAME', roundsScorable: null, durationMinutes: 30 }, scoring, classification: { tieBreakers: ['POINTS'], qualifiers: 2, qualifiedPerGroup: 1 } }, phases: [phase] });

describe('advanced competitive structure', () => {
  it.each([4, 6, 24])('does not create BYE nodes for an even single-elimination field of %s competitors', (count) => {
    const config = base('SINGLE_ELIMINATION', { id: 'bracket', kind: 'BRACKET', order: 1, distribution: 'BALANCED' });
    const generated = generateSingleElimination(competitors(count), config);
    expect(generated.draft.nodes.filter((node) => node.type === 'BYE')).toHaveLength(0);
    expect(generated.draft.nodes.flatMap((node) => node.slots).some((item) => item.source.type === 'BYE')).toBe(false);
  });

  it('uses a preliminary match and direct pass for an odd single-elimination field', () => {
    const config = base('SINGLE_ELIMINATION', { id: 'bracket', kind: 'BRACKET', order: 1, distribution: 'BALANCED' });
    const generated = generateSingleElimination(competitors(5), config);
    expect(generated.draft.nodes.filter((node) => node.roundIndex === 0)).toHaveLength(1);
    expect(generated.draft.nodes.filter((node) => node.roundIndex === 0).flatMap((node) => node.slots).some((slot) => slot.source.type === 'BYE')).toBe(false);
  });

  it('distributes groups canonically and reproducibly without duplicate pairings', () => {
    const config = base('GROUPS', { id: 'groups', kind: 'GROUPS', order: 1, groupCount: 2, qualifiedPerGroup: 2, distribution: 'REPRODUCIBLE_DRAW', seed: 'fixture' });
    const first = generateGroups(competitors(8), config); const second = generateGroups(competitors(8), config);
    expect(first.draft.nodes.filter((node) => node.type === 'GROUP')).toHaveLength(2);
    expect(first.draft.nodes.map((node) => node.id)).toEqual(second.draft.nodes.map((node) => node.id));
    for (const groupId of ['groups-g1', 'groups-g2']) { const pairs = first.draft.nodes.filter((node) => node.groupId === groupId && node.type === 'MATCH').map((node) => node.slots.map((slot) => slot.source.competitorKey).sort().join('|')); expect(new Set(pairs).size).toBe(pairs.length); }
    expect(validateDraft(first.draft, config, competitors(8), { forPublication: true }).publishable).toBe(true);
  });

  it('supports different valid group sizes, movement and group-to-bracket references', () => {
    const config = base('GROUPS_AND_BRACKET', { id: 'groups', kind: 'GROUPS', order: 1, groupCount: 2, qualifiedPerGroup: 1, distribution: 'BALANCED' });
    config.phases.push({ id: 'bracket', kind: 'BRACKET', order: 2, source: { type: 'GROUP_POSITION', count: 2 }, classification: { tieBreakers: ['POINTS'], qualifiers: 2, qualifiedPerGroup: 1 } });
    const generated = generateGroupsAndBracket(competitors(5), config);
    expect(generated.draft.nodes.filter((node) => node.type === 'GROUP')).toHaveLength(2);
    expect(generated.draft.nodes.filter((node) => node.phaseId === 'bracket').flatMap((node) => node.slots).some((slot) => slot.source.type === 'GROUP_RANK')).toBe(true);
    const compiled = compileDraftToMatches({ draft: generated.draft, config, selected: competitors(5), gameSlug: 'demo' });
    expect(compiled.some((match) => match.dependencies.some((dependency) => dependency.type === 'GROUP_RANK'))).toBe(true);
  });

  it.each([4, 7, 8, 16])('creates connected upper/lower elimination for %s competitors', (count) => {
    const config = base('DOUBLE_ELIMINATION', { id: 'double', kind: 'DOUBLE_ELIMINATION', order: 1, bracket: 'UPPER_LOWER', grandFinalReset: true });
    const generated = generateDoubleElimination(competitors(count), config); const ids = new Set(generated.draft.nodes.map((node) => node.id));
    expect(ids.size).toBe(generated.draft.nodes.length);
    expect(generated.draft.nodes.some((node) => node.bracket === 'UPPER')).toBe(true);
    expect(generated.draft.nodes.some((node) => node.bracket === 'LOWER')).toBe(true);
    expect(generated.draft.nodes.some((node) => node.bracket === 'GRAND_FINAL')).toBe(true);
    expect(generated.draft.edges.every((edge) => ids.has(edge.fromNodeId) && ids.has(edge.toNodeId))).toBe(true);
    expect(generated.draft.nodes.filter((node) => node.bracket === 'LOWER').some((node) => node.slots.some((slot) => slot.source.type === 'MATCH_LOSER'))).toBe(true);
  });

  it('creates multi-competitor lobbies and repeated scored matches without binary projection', () => {
    const config = base('BATTLE_ROYALE', { id: 'battle', kind: 'LOBBY', order: 1, lobbySize: 4, scoredMatches: 2 }, { mode: 'BATTLE_ROYALE_POINTS', allowDraw: false, pointsByPlacement: { '1': 10, '2': 7, '3': 5, '4': 3 }, pointsPerElimination: 2, metrics: ['damage'] });
    const generated = generateMultiCompetitorLobbies(competitors(10), config); const matches = compileDraftToMatches({ draft: generated.draft, config, selected: competitors(10), gameSlug: 'demo' });
    expect(matches).toHaveLength(6); expect(matches.every((match) => match.competitors.length >= 2)).toBe(true); expect(matches.some((match) => match.competitors.length > 2)).toBe(true); expect(matches.every((match) => match.format === 'POINTS_WINDOW' && match.series.format === 'POINTS_WINDOW')).toBe(true); expect(new Set(matches.map((match) => match.lobbyId)).size).toBe(3);
  });

  it('balances an uneven Battle Royale selection without leaving a one-person lobby', () => {
    const config = base('BATTLE_ROYALE', { id: 'battle', kind: 'LOBBY', order: 1, lobbySize: 4, scoredMatches: 3 }, { mode: 'BATTLE_ROYALE_POINTS', allowDraw: false, pointsByPlacement: {}, pointsPerElimination: 2, metrics: [] });
    const generated = generateMultiCompetitorLobbies(competitors(5), config);
    const lobbySizes = [...new Set(generated.draft.nodes.map((node) => node.lobbyId))].map((lobbyId) => generated.draft.nodes.find((node) => node.lobbyId === lobbyId)?.slots.length || 0);
    expect(lobbySizes.sort()).toEqual([2, 3]);
    expect(generated.draft.nodes).toHaveLength(6);
    expect(new Set(generated.draft.assignments.map((item) => item.competitorKey))).toHaveLength(5);
  });

  it.each([[100, 100, 2], [10, 100, 2], [100, 100, 3]])('repeats the same full lobby for %s participants, capacity %s and %s scored matches', (participantCount, lobbySize, scoredMatches) => {
    const selected = competitors(participantCount);
    const config = base('BATTLE_ROYALE', { id: 'battle', kind: 'LOBBY', order: 1, lobbySize, scoredMatches }, { mode: 'BATTLE_ROYALE_POINTS', allowDraw: false, pointsByPlacement: {}, pointsPerElimination: 2, metrics: [] });
    const generated = generateMultiCompetitorLobbies(selected, config);
    expect(generated.draft.nodes).toHaveLength(scoredMatches);
    expect(generated.draft.nodes.every((node) => node.slots.length === participantCount)).toBe(true);
    expect(new Set(generated.draft.nodes.map((node) => node.lobbyId))).toHaveLength(1);
    expect(generated.draft.assignments).toHaveLength(participantCount * scoredMatches);
  });
});
