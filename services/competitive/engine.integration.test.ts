import { describe, expect, it } from 'vitest';
import type { CompetitiveConfig } from '../../interfaces/competitive-domain.js';
import type { SelectedCompetitor } from '../../interfaces/competitive-engine.js';
import { generateInitialStructure } from './structure-generator.service.js';
import { compileDraftToMatches } from './match-compiler.service.js';
import { assignCompetitor, validateDraft } from './organization-draft.service.js';

const competitor = (id: number, type: 'INDIVIDUAL' | 'TEAM' = 'INDIVIDUAL'): SelectedCompetitor => ({ competitorKey: `${type}:${id}`, participantType: type, participantId: String(id), teamId: type === 'TEAM' ? String(id) : null, displayName: `${type}-${id}`, external: null });
const config = (kind: 'SINGLE_ELIMINATION' | 'ROUND_ROBIN' | 'POINTS_TABLE', legs: 1 | 2 = 1): CompetitiveConfig => ({
  schemaVersion: 1,
  participant: { kind: 'INDIVIDUAL', capacityUnit: 'COMPETITOR', maxEntries: 32 },
  team: null,
  format: { kind, legs },
  defaults: { match: { competitorsPerMatch: 2, seriesFormat: 'BO1', winsRequired: 1, scoringUnit: 'GAME', roundsScorable: null, durationMinutes: 30 }, scoring: { mode: 'DIRECT_RESULT', points: null, allowDraw: false, targetScore: null }, classification: { tieBreakers: ['DIRECT_RESULT'], qualifiers: null, qualifiedPerGroup: null } },
  phases: [{ id: 'main', kind: kind === 'ROUND_ROBIN' ? 'ROUND_ROBIN' : kind === 'POINTS_TABLE' ? 'POINTS_TABLE' : 'BRACKET', order: 1, rounds: [] }],
});

describe('competitive engine integration contracts', () => {
  it.each([2, 3, 4, 5, 6, 7, 8, 9, 16, 32, 64])('generates a deterministic elimination structure for %s competitors', (count) => {
    const selected = Array.from({ length: count }, (_, index) => competitor(index + 1));
    const generated = generateInitialStructure(selected, config('SINGLE_ELIMINATION'));
    expect(generated.draft.nodes.length).toBe(count - 1);
    expect(new Set(generated.draft.nodes.map((node) => node.id)).size).toBe(generated.draft.nodes.length);
    expect(generated.draft.assignments.map((item) => item.competitorKey)).toEqual(selected.map((item) => item.competitorKey));
    expect(generated.draft.nodes.filter((node) => node.type === 'BYE').every((node) => node.status === 'BYE')).toBe(true);
    const compiled = compileDraftToMatches({ draft: generated.draft, config: config('SINGLE_ELIMINATION'), selected, gameSlug: 'demo' });
    expect(compiled.every((match) => match.competitors.length === 2)).toBe(true);
    expect(compiled.some((match) => match.dependencies.length > 0)).toBe(count > 2);
  });

  it('supports individual and team selections using stable competitor keys', () => {
    const selected = [competitor(11, 'TEAM'), competitor(12, 'TEAM')];
    const generated = generateInitialStructure(selected, { ...config('SINGLE_ELIMINATION'), participant: { kind: 'TEAM', capacityUnit: 'COMPETITOR', maxEntries: 32 }, team: { playersPerTeam: 5, maxSubstitutes: 2, minimumPlayersToStart: 5 } });
    expect(generated.draft.assignments.map((item) => item.competitorKey)).toEqual(['TEAM:11', 'TEAM:12']);
  });

  it('uses preliminary matches and direct passes to fill the next power-of-two bracket', () => {
    const selected = Array.from({ length: 6 }, (_, index) => competitor(index + 1));
    const generated = generateInitialStructure(selected, config('SINGLE_ELIMINATION'));
    const firstRound = generated.draft.nodes.filter((node) => node.roundIndex === 0);
    expect(firstRound.filter((node) => node.type === 'MATCH' && node.slots.every((slot) => slot.source.type === 'PARTICIPANT')).length).toBe(2);
    expect(firstRound.filter((node) => node.type === 'BYE')).toHaveLength(0);
    expect(generated.draft.nodes.filter((node) => node.roundIndex === 1 && node.type === 'MATCH')).toHaveLength(2);
    expect(generated.draft.nodes.filter((node) => node.roundIndex === 2 && node.type === 'MATCH')).toHaveLength(1);
  });

  it('creates six preliminary matches and twenty-six direct passes for thirty-eight competitors', () => {
    const selected = Array.from({ length: 38 }, (_, index) => competitor(index + 1));
    const generated = generateInitialStructure(selected, config('SINGLE_ELIMINATION'));
    expect(generated.draft.nodes.filter((node) => node.roundIndex === 0)).toHaveLength(6);
    expect(generated.draft.nodes.filter((node) => node.roundIndex === 1)).toHaveLength(16);
    expect(generated.draft.assignments).toHaveLength(38);
    expect(generated.draft.edges.filter((edge) => edge.fromNodeId.includes('preliminary'))).toHaveLength(6);
  });

  it('uses a stable seed for reproducible bracket draws', () => {
    const selected = Array.from({ length: 8 }, (_, index) => competitor(index + 1));
    const seeded = { ...config('SINGLE_ELIMINATION'), phases: [{ id: 'main', kind: 'BRACKET' as const, order: 1, distribution: 'REPRODUCIBLE_DRAW' as const, seed: 'season-2026', rounds: [] }] };
    const first = generateInitialStructure(selected, seeded);
    const second = generateInitialStructure(selected, seeded);
    expect(first.draft.assignments).toEqual(second.draft.assignments);
    const other = generateInitialStructure(selected, { ...seeded, phases: [{ ...seeded.phases[0], seed: 'season-2027' }] });
    expect(other.draft.assignments).not.toEqual(first.draft.assignments);
  });

  it('generates round robin without duplicate pairs per leg and duplicates only for return leg', () => {
    const selected = Array.from({ length: 5 }, (_, index) => competitor(index + 1));
    const generated = generateInitialStructure(selected, config('ROUND_ROBIN', 2));
    expect(generated.draft.nodes).toHaveLength(20);
    const pairs = generated.draft.nodes.map((node) => node.slots.map((slot) => slot.source.competitorKey).sort().join('|'));
    expect(new Set(pairs.slice(0, 10)).size).toBe(10);
    expect(pairs.slice(10)).toEqual(pairs.slice(0, 10));
    expect(compileDraftToMatches({ draft: generated.draft, config: config('ROUND_ROBIN', 2), selected, gameSlug: 'demo' })).toHaveLength(20);
  });

  it('rejects cycles and direct assignments into dependent slots', () => {
    const selected = [competitor(1), competitor(2)];
    const generated = generateInitialStructure(selected, config('SINGLE_ELIMINATION'));
    const cyclic = { ...generated.draft, edges: [{ fromNodeId: 'a', fromSlot: 'WINNER' as const, toNodeId: 'b', toSlot: 0 }, { fromNodeId: 'b', fromSlot: 'WINNER' as const, toNodeId: 'a', toSlot: 0 }], nodes: [{ ...generated.draft.nodes[0], id: 'a', slots: [{ index: 0, source: { type: 'MATCH_WINNER' as const, nodeId: 'b' } }, { index: 1, source: { type: 'EMPTY' as const } }] }, { ...generated.draft.nodes[0], id: 'b', slots: [{ index: 0, source: { type: 'MATCH_WINNER' as const, nodeId: 'a' } }, { index: 1, source: { type: 'EMPTY' as const } }] }] };
    expect(validateDraft(cyclic, config('SINGLE_ELIMINATION'), selected).issues.map((issue) => issue.code)).toContain('DEPENDENCY_CYCLE');
    expect(() => assignCompetitor(generated.draft, generated.draft.nodes[0].id, 0, 'INDIVIDUAL:1', selected, config('SINGLE_ELIMINATION'))).not.toThrow();
    const four = Array.from({ length: 4 }, (_, index) => competitor(index + 1));
    const fourDraft = generateInitialStructure(four, config('SINGLE_ELIMINATION')).draft;
    expect(() => assignCompetitor(fourDraft, fourDraft.nodes[2].id, 0, 'INDIVIDUAL:1', four, config('SINGLE_ELIMINATION'))).toThrow('DEPENDENT_SLOT_NOT_ASSIGNABLE');
  });

  it('blocks ambiguous POINTS_TABLE without modifying its configuration', () => {
    const selected = [competitor(1), competitor(2)];
    expect(() => generateInitialStructure(selected, config('POINTS_TABLE'))).toThrow('POINTS_TABLE_RULES_REQUIRED');
    expect(validateDraft({ schemaVersion: 1, configurationVersion: 1, phaseInstances: [], nodes: [], edges: [], assignments: [] }, config('POINTS_TABLE'), selected).publishable).toBe(false);
  });
});
