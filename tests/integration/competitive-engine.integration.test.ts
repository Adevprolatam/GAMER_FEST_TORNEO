import { describe, expect, it } from 'vitest';
import type { CompetitiveConfig } from '../../interfaces/competitive-domain.js';
import { generateSingleElimination } from '../../services/competitive/structure-generator.service.js';
import { compileDraftToMatches } from '../../services/competitive/match-compiler.service.js';
import { validateDraft } from '../../services/competitive/organization-draft.service.js';

const config: CompetitiveConfig = { schemaVersion: 1, participant: { kind: 'INDIVIDUAL', capacityUnit: 'COMPETITOR', maxEntries: 8 }, team: null, format: { kind: 'SINGLE_ELIMINATION', legs: 1 }, defaults: { match: { competitorsPerMatch: 2, seriesFormat: 'BO1', winsRequired: 1, scoringUnit: 'GAME', roundsScorable: null, durationMinutes: 30 }, scoring: { mode: 'DIRECT_RESULT', points: null, allowDraw: false, targetScore: null }, classification: { tieBreakers: ['DIRECT_RESULT'], qualifiers: null, qualifiedPerGroup: null } }, phases: [{ id: 'main', kind: 'BRACKET', order: 1, rounds: [] }] };
const selected = Array.from({ length: 7 }, (_, index) => ({ competitorKey: `INDIVIDUAL:${index + 1}`, participantType: 'INDIVIDUAL' as const, participantId: String(index + 1), teamId: null, displayName: `Player ${index + 1}`, external: null }));

describe('engine pipeline integration', () => {
  it('generates, validates and compiles the same seven-participant draft', () => {
    const generated = generateSingleElimination(selected, config);
    const validation = validateDraft(generated.draft, config, selected, { forPublication: true });
    const matches = compileDraftToMatches({ draft: generated.draft, config, selected, gameSlug: 'demo' });
    expect(validation.publishable).toBe(true);
    expect(matches.length).toBeGreaterThan(0);
    expect(new Set(matches.map((match) => match.sourceNodeId)).size).toBe(matches.length);
    expect(matches.every((match) => match.competitors.length === 2)).toBe(true);
  });
});
