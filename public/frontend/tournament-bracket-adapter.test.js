import { describe, expect, it } from 'vitest';
import { createPublicBracketData } from './tournament-bracket-adapter.js';

describe('createPublicBracketData', () => {
  it('turns unresolved winners into visible bracket participants', () => {
    const data = createPublicBracketData([
      { id: 'm1', roundIndex: 0, number: 1, status: 'SCHEDULED', competitors: [{ slot: 0, competitorKey: 'A', displayName: 'Ana' }, { slot: 1, competitorKey: 'B', displayName: 'Bruno' }] },
      { id: 'm2', roundIndex: 1, number: 1, status: 'SCHEDULED', competitors: [{ slot: 0, competitorKey: null, displayName: 'Ganador de Partida 01', source: { type: 'MATCH_WINNER', nodeId: 'm1' } }, { slot: 1, competitorKey: null, displayName: 'Ganador de Partida 02', source: { type: 'MATCH_WINNER', nodeId: 'm2' } }] },
    ], 2);

    expect(data.matches[1].opponent1.id).not.toBeNull();
    expect(data.participants.some((participant) => participant.name === 'Ganador de Partida 01')).toBe(true);
  });
});
