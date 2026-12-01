import { describe, expect, it } from 'vitest';
import { evaluateResult } from './result-engine.service.js';

const context = (format: 'BO1' | 'BO3' | 'BO5' = 'BO1', mode: any = 'GAME_WINS', allowDraw = false) => ({
  tournament: { modality: 'INDIVIDUAL', tournamentFormat: 'SINGLE_ELIMINATION', scoringEngine: mode, competitiveConfiguration: { schemaVersion: 1, participant: { kind: 'INDIVIDUAL', capacityUnit: 'COMPETITOR' }, team: null, format: { kind: 'SINGLE_ELIMINATION', legs: 1 }, defaults: { match: { competitorsPerMatch: 2, seriesFormat: format, winsRequired: format === 'BO5' ? 3 : format === 'BO3' ? 2 : 1, scoringUnit: 'GAME', roundsScorable: null }, scoring: { mode, allowDraw, points: { win: 3, draw: 1, loss: 0 } }, classification: { tieBreakers: ['POINTS'] } }, phases: [{ id: 'main', kind: 'BRACKET', order: 1, rounds: [] }] } },
  match: { _id: 'match-1', format, series: { format, winsRequired: format === 'BO5' ? 3 : format === 'BO3' ? 2 : 1 }, phaseId: 'main', roundIndex: 0, competitors: [{ slot: 0, competitorKey: 'INDIVIDUAL:1', displayName: 'Same Name', participantId: '1', teamId: null }, { slot: 1, competitorKey: 'INDIVIDUAL:2', displayName: 'Same Name', participantId: '2', teamId: null }] },
} as any);

describe('ResultEngine', () => {
  it('evaluates BO1 without relying on names', () => expect(evaluateResult(context('BO1'), { status: 'CONFIRMED', scoreA: 10, scoreB: 5 }).winnerCompetitorKeys).toEqual(['INDIVIDUAL:1']));
  it('evaluates BO3 2-0 and 2-1 and preserves partial state', () => {
    expect(evaluateResult(context('BO3'), { status: 'CONFIRMED', units: [{ sequence: 1, scoreA: 1, scoreB: 0 }, { sequence: 2, scoreA: 1, scoreB: 0 }] }).scoreA).toBe(2);
    expect(evaluateResult(context('BO3'), { status: 'CONFIRMED', units: [{ sequence: 1, scoreA: 1, scoreB: 0 }, { sequence: 2, scoreA: 0, scoreB: 1 }, { sequence: 3, scoreA: 1, scoreB: 0 }] }).winnerCompetitorKeys).toEqual(['INDIVIDUAL:1']);
    expect(evaluateResult(context('BO3'), { status: 'PROVISIONAL', units: [{ sequence: 1, scoreA: 1, scoreB: 0 }] }).finished).toBe(false);
  });
  it('evaluates BO5 3-0 and 3-2 and rejects an unnecessary unit', () => {
    const threeZero = [1, 2, 3].map((sequence) => ({ sequence, scoreA: 1, scoreB: 0 }));
    const threeTwo = [1, 2, 3, 4, 5].map((sequence) => ({ sequence, scoreA: sequence === 2 || sequence === 4 ? 0 : 1, scoreB: sequence === 2 || sequence === 4 ? 1 : 0 }));
    expect(evaluateResult(context('BO5'), { status: 'CONFIRMED', units: threeZero }).scoreA).toBe(3);
    expect(evaluateResult(context('BO5'), { status: 'CONFIRMED', units: threeTwo }).scoreA).toBe(3);
    expect(() => evaluateResult(context('BO3'), { status: 'CONFIRMED', units: [{ sequence: 1, scoreA: 1, scoreB: 0 }, { sequence: 2, scoreA: 1, scoreB: 0 }, { sequence: 3, scoreA: 1, scoreB: 0 }] })).toThrow('UNNECESSARY_RESULT_UNIT');
  });
  it('requires configured draws and rejects contradictory winners or invalid scores', () => {
    expect(() => evaluateResult(context('BO1', 'DIRECT_RESULT'), { status: 'CONFIRMED', scoreA: 1, scoreB: 1 })).toThrow('DRAW_NOT_ALLOWED');
    expect(evaluateResult(context('BO1', 'WIN_DRAW_LOSS', true), { status: 'CONFIRMED', scoreA: 1, scoreB: 1 }).winner).toBe('DRAW');
    expect(() => evaluateResult(context('BO1'), { status: 'CONFIRMED', scoreA: 1, scoreB: 0, winnerCompetitorKey: 'INDIVIDUAL:2' })).toThrow('WINNER_CONTRADICTS_RESULT');
    expect(() => evaluateResult(context('BO1'), { status: 'CONFIRMED', scoreA: -1, scoreB: 0 })).toThrow('SCORE_REQUIRED');
  });
});
