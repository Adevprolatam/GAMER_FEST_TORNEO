export type ScoreInput = { a: number; b: number; status?: string; targetScore?: number; eliminations?: number; placementPoints?: number };
export type ScoreResult = { finished: boolean; winner: 'A' | 'B' | 'DRAW' | null; reason?: string };
export interface ScoringEngineStrategy { evaluate(input: ScoreInput): ScoreResult; }
