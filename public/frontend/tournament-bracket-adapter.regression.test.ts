import { describe, expect, it } from 'vitest';
import { createPublicBracketViews } from './tournament-bracket-adapter.js';

describe('public bracket layout data', () => {
  it('separates preliminary matches from the aligned main bracket', () => {
    const views = createPublicBracketViews([
      { id: 'p1', roundId: 'preliminary', round: 'Preliminar 1', roundIndex: 0, number: 1, status: 'SCHEDULED', competitors: [{ slot: 0, competitorKey: 'A', displayName: 'Ana' }, { slot: 1, competitorKey: 'B', displayName: 'Bruno' }] },
      { id: 'm1', roundId: 'main', roundIndex: 1, number: 1, status: 'SCHEDULED', competitors: [{ slot: 0, competitorKey: null, displayName: 'Ganador de Preliminar 1', source: { type: 'MATCH_WINNER', nodeId: 'p1' } }, { slot: 1, competitorKey: 'C', displayName: 'Carlos' }] },
      { id: 'm2', roundId: 'main', roundIndex: 2, number: 1, status: 'SCHEDULED', competitors: [{ slot: 0, competitorKey: null, displayName: 'Ganador de Partida 01', source: { type: 'MATCH_WINNER', nodeId: 'm1' } }, { slot: 1, competitorKey: null, displayName: 'Ganador de Partida 02', source: { type: 'MATCH_WINNER', nodeId: 'm2' } }] },
    ], 3);

    expect(views.preliminary).toHaveLength(1);
    expect(views.bracket.matches).toHaveLength(2);
    expect(views.bracket.matches.every((match) => match.round_id >= 1)).toBe(true);
    expect(views.bracket.stages[0].settings.size).toBe(2);
  });
});
