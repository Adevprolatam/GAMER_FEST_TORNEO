import type { ScoringEngineStrategy, ScoreInput, ScoreResult } from './scoring-engine.interface.js';
export class GameWinsEngine implements ScoringEngineStrategy {
  evaluate(input: ScoreInput): ScoreResult {
    const winsRequired = Math.max(1, Number(input.winsRequired || 1));
    const units = input.units || [];
    if (units.length) {
      const a = units.filter((unit) => unit.a > unit.b).length; const b = units.filter((unit) => unit.b > unit.a).length;
      if (a >= winsRequired && b >= winsRequired) return { finished: false, winner: null, reason: 'SERIES_HAS_TWO_WINNERS' };
      if (a >= winsRequired) return { finished: true, winner: 'A' };
      if (b >= winsRequired) return { finished: true, winner: 'B' };
      return { finished: false, winner: null, reason: 'SERIES_INCOMPLETE' };
    }
    if (input.a >= winsRequired && input.b >= winsRequired) return { finished: false, winner: null, reason: 'SERIES_HAS_TWO_WINNERS' };
    if (input.a >= winsRequired) return { finished: true, winner: 'A' };
    if (input.b >= winsRequired) return { finished: true, winner: 'B' };
    if (input.a === input.b && input.allowDraw) return { finished: true, winner: 'DRAW' };
    return { finished: false, winner: null, reason: 'SERIES_INCOMPLETE' };
  }
}
