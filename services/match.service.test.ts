import { describe, expect, it } from 'vitest';
import { publicMatchView } from './match.service.js';

describe('publicMatchView', () => {
  it('describes unresolved elimination slots by their source match', () => {
    const sourceMatches = new Map([['main-r1-m1', { number: 1 }]]);
    const result = publicMatchView({
      sideA: { name: 'Por determinar' },
      sideB: { name: 'Por determinar' },
      competitors: [
        { slot: 0, displayName: null, source: { type: 'MATCH_WINNER', nodeId: 'main-r1-m1' } },
        { slot: 1, displayName: null, source: { type: 'MATCH_WINNER', nodeId: 'main-r1-m1' } },
      ],
    }, sourceMatches);

    expect(result.sideA.name).toBe('Ganador de Partida 01');
    expect(result.sideB.name).toBe('Ganador de Partida 01');
    expect(result.competitors[0].displayName).toBe('Ganador de Partida 01');
  });
});
