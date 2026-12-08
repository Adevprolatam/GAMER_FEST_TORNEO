import { describe, expect, it } from 'vitest';
import { evaluateResult } from './result-engine.service.js';

const context = (scoring: Record<string, unknown>, termination: Record<string, unknown> = {}, series: Record<string, unknown> = {}) => ({
  match: {
    phaseId: 'main',
    series: { format: 'BO1', winsRequired: 1, ...series },
    effectiveConfiguration: {
      phaseId: 'main',
      match: { competitorsPerMatch: 2, seriesFormat: 'BO1', winsRequired: 1, scoringUnit: 'GAME' },
      scoring: { mode: 'DIRECT_RESULT', allowDraw: false, ...scoring },
      classification: { tieBreakers: ['DIRECT_RESULT'] },
      termination: { timeLimitOutcome: 'HIGHER_SCORE', allowForfeit: true, allowDisqualification: true, allowArbitralDecision: false, maxAdditionalUnits: 0, ...termination },
    },
    competitors: [
      { slot: 0, competitorKey: 'INDIVIDUAL:A', displayName: 'A' },
      { slot: 1, competitorKey: 'INDIVIDUAL:B', displayName: 'B' },
    ],
  },
  tournament: {
    modality: 'INDIVIDUAL',
    competitiveConfiguration: {
      schemaVersion: 1,
      participant: { kind: 'INDIVIDUAL', capacityUnit: 'COMPETITOR' },
      format: { kind: 'SINGLE_ELIMINATION' },
      defaults: { match: { competitorsPerMatch: 2, seriesFormat: 'BO1', winsRequired: 1, scoringUnit: 'GAME' }, scoring: { mode: 'DIRECT_RESULT' }, classification: { tieBreakers: ['DIRECT_RESULT'] } },
      phases: [],
    },
  },
});

describe('generic result resolution', () => {
  it.each([[40, 28], [45, 30]])('accepts target score %s-%s without a hidden exact-score rule', (scoreA, scoreB) => {
    const result = evaluateResult(context({ mode: 'TARGET_SCORE', targetScore: 40 }), { status: 'CONFIRMED', scoreA, scoreB });
    expect(result.finished).toBe(true);
    expect(result.winnerCompetitorKeys).toEqual(['INDIVIDUAL:A']);
    expect(result.finishReason).toBe('TARGET_REACHED');
  });

  it('resolves a non-tied result at the configured time limit', () => {
    const result = evaluateResult(context({}, { timeLimitMinutes: 10 }), { status: 'CONFIRMED', scoreA: 34, scoreB: 30, finishReason: 'TIME_LIMIT' });
    expect(result.winnerCompetitorKeys).toEqual(['INDIVIDUAL:A']);
    expect(result.finishReason).toBe('TIME_LIMIT');
  });

  it('requires a declared resolution for a tied time-limit result', () => {
    expect(() => evaluateResult(context({}, { timeLimitOutcome: 'ADDITIONAL_UNIT' }), { status: 'CONFIRMED', scoreA: 30, scoreB: 30, finishReason: 'TIME_LIMIT' })).toThrow('TIME_LIMIT_TIE_REQUIRES_ADDITIONAL_UNIT');
    const result = evaluateResult(context({}, { timeLimitOutcome: 'ARBITRAL_DECISION', allowArbitralDecision: true }), { status: 'CONFIRMED', scoreA: 30, scoreB: 30, finishReason: 'TIME_LIMIT', winnerCompetitorKey: 'INDIVIDUAL:B', resolutionReason: 'Decisión del juez' });
    expect(result.winnerCompetitorKeys).toEqual(['INDIVIDUAL:B']);
  });

  it.each(['FORFEIT', 'DISQUALIFICATION'] as const)('supports %s as an auditable administrative finish', (finishReason) => {
    const result = evaluateResult(context({}, { allowForfeit: true, allowDisqualification: true }), { status: 'CONFIRMED', finishReason, winnerCompetitorKey: 'INDIVIDUAL:A', resolutionReason: 'Acta del juez' });
    expect(result.finished).toBe(true);
    expect(result.finishReason).toBe(finishReason);
  });

  it('does not count void units and supports a decisive additional unit', () => {
    const result = evaluateResult(context({}, { maxAdditionalUnits: 1 }, { format: 'BO3', winsRequired: 2 }), { status: 'CONFIRMED', finishReason: 'ADDITIONAL_UNIT', units: [{ sequence: 1, scoreA: 0, scoreB: 0, status: 'VOID', reason: 'Reinicio autorizado' }, { sequence: 2, scoreA: 1, scoreB: 0 }, { sequence: 3, scoreA: 0, scoreB: 1 }, { sequence: 4, scoreA: 1, scoreB: 0 }] });
    expect(result.winnerCompetitorKeys).toEqual(['INDIVIDUAL:A']);
    expect(result.units[0].status).toBe('VOID');
  });
});
