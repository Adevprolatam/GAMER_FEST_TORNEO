import type { ScoringEngineStrategy, ScoreInput, ScoreResult } from './scoring-engine.interface.js';
export class BattleRoyaleEngine implements ScoringEngineStrategy {
  evaluate(input: ScoreInput): ScoreResult {
    if (!input.entries?.length) return { finished: false, winner: null, reason: 'MULTI_COMPETITOR_ENTRIES_REQUIRED' };
    const count = input.competitorCount || input.entries.length; const placements = new Set<number>(); const keys = new Set<string>();
    for (const entry of input.entries) { if (keys.has(entry.competitorKey) || placements.has(entry.placement) || entry.placement < 1 || entry.placement > count || (entry.eliminations !== undefined && (!Number.isInteger(entry.eliminations) || entry.eliminations < 0))) return { finished: false, winner: null, reason: 'INVALID_BATTLE_ROYALE_RESULT' }; keys.add(entry.competitorKey); placements.add(entry.placement); }
    const finished = input.entries.length === count; const points = Object.fromEntries(input.entries.map((entry) => [entry.competitorKey, Number(input.pointsByPlacement?.[String(entry.placement)] || 0) + Number(entry.eliminations || 0) * Number(input.pointsPerElimination || 0)]));
    return { finished, winner: null, placements: input.entries, points, reason: finished ? undefined : 'RESULT_INCOMPLETE' };
  }
}
