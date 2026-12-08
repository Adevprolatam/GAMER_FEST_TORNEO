import type { ScoringEngineStrategy, ScoreInput, ScoreResult } from './scoring-engine.interface.js';

export class TargetScoreEngine implements ScoringEngineStrategy {
  evaluate({ a, b, targetScore }: ScoreInput): ScoreResult {
    const target = Number(targetScore);
    const aReached = Number.isFinite(target) && a >= target;
    const bReached = Number.isFinite(target) && b >= target;
    return {
      finished: aReached || bReached,
      winner: aReached && !bReached ? 'A' : bReached && !aReached ? 'B' : null,
    };
  }
}
