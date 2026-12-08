import { describe, expect, it } from 'vitest';
import { evaluateResult } from './result-engine.service.js';

const context = (count = 4) => ({ match: { phaseId: 'battle', series: { format: 'POINTS_WINDOW', winsRequired: 1 }, effectiveConfiguration: { phaseId: 'battle', match: { competitorsPerMatch: count, seriesFormat: 'POINTS_WINDOW', winsRequired: 1, scoringUnit: 'SESSION' }, scoring: { mode: 'BATTLE_ROYALE_POINTS', allowDraw: false, pointsByPlacement: { '1': 10, '2': 7, '3': 5, '4': 3 }, pointsPerElimination: 2, metrics: ['damage'] }, classification: { tieBreakers: ['POINTS'] } }, competitors: Array.from({ length: count }, (_, index) => ({ slot: index, competitorKey: `TEAM:${index + 1}`, displayName: `Team ${index + 1}` })) }, tournament: { modality: 'TEAM', competitiveConfiguration: { schemaVersion: 1, defaults: { scoring: { mode: 'BATTLE_ROYALE_POINTS', allowDraw: false }, classification: { tieBreakers: ['POINTS'] } }, phases: [] } } });

describe('multi-competitor result engine', () => {
  it('calculates frozen position and elimination points in the backend', () => {
    const result = evaluateResult(context(), { status: 'CONFIRMED', entries: [{ competitorKey: 'TEAM:1', placement: 1, eliminations: 10, metrics: { damage: 1200 } }, { competitorKey: 'TEAM:2', placement: 2, eliminations: 7 }, { competitorKey: 'TEAM:3', placement: 3, eliminations: 5 }, { competitorKey: 'TEAM:4', placement: 4, eliminations: 1 }] });
    expect(result.finished).toBe(true); expect(result.entries[0].positionPoints).toBe(10); expect(result.entries[0].eliminationPoints).toBe(20); expect(result.entries[0].points).toBe(30); expect(result.winnerCompetitorKeys).toEqual(['TEAM:1']);
  });
  it('allows provisional incomplete results but rejects invalid placements and metrics', () => {
    expect(evaluateResult(context(), { status: 'PROVISIONAL', entries: [{ competitorKey: 'TEAM:1', placement: 1, eliminations: 0 }] }).finished).toBe(false);
    expect(() => evaluateResult(context(), { status: 'CONFIRMED', entries: [{ competitorKey: 'TEAM:1', placement: 1 }, { competitorKey: 'TEAM:2', placement: 1 }, { competitorKey: 'TEAM:3', placement: 3 }, { competitorKey: 'TEAM:4', placement: 4 }] })).toThrow('INVALID_RESULT_PLACEMENT');
    expect(() => evaluateResult(context(), { status: 'CONFIRMED', entries: [{ competitorKey: 'TEAM:1', placement: 1, metrics: { assists: 2 } }, { competitorKey: 'TEAM:2', placement: 2 }, { competitorKey: 'TEAM:3', placement: 3 }, { competitorKey: 'TEAM:4', placement: 4 }] })).toThrow('METRIC_NOT_ALLOWED');
  });
});
