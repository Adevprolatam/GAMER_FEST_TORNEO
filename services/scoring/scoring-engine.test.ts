import { describe, expect, it } from 'vitest';
import { scoringEngineFactory } from './scoring-engine.factory.js';

describe('scoringEngineFactory', () => {
  it('resuelve un resultado directo y no finaliza empates', () => {
    const engine = scoringEngineFactory('DIRECT_RESULT');
    expect(engine?.evaluate({ a: 2, b: 1 })).toEqual({ finished: true, winner: 'A' });
    expect(engine?.evaluate({ a: 1, b: 1 }).finished).toBe(false);
  });

  it('aplica el objetivo configurado sin inventar un resultado', () => {
    const engine = scoringEngineFactory('TARGET_SCORE');
    expect(engine?.evaluate({ a: 39, b: 10, targetScore: 40 }).finished).toBe(false);
    expect(engine?.evaluate({ a: 40, b: 10, targetScore: 40 })).toMatchObject({ finished: true, winner: 'A' });
  });

  it('rechaza motores desconocidos', () => {
    expect(scoringEngineFactory('UNKNOWN')).toBeUndefined();
  });
});
