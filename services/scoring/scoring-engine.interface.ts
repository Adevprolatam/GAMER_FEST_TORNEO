export type ScoreEntryInput = { competitorKey: string; placement: number; eliminations?: number; score?: number };
export type ScoreInput = { a: number; b: number; status?: string; targetScore?: number; eliminations?: number; placementPoints?: number; winsRequired?: number; allowDraw?: boolean; units?: Array<{ a: number; b: number }>; entries?: ScoreEntryInput[]; competitorCount?: number; pointsByPlacement?: Record<string, number>; pointsPerElimination?: number };
export type ScoreResult = { finished: boolean; winner: 'A' | 'B' | 'DRAW' | null; reason?: string; placements?: ScoreEntryInput[]; points?: Record<string, number> };
export interface ScoringEngineStrategy { evaluate(input: ScoreInput): ScoreResult; }
