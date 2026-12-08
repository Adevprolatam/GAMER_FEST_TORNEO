import type { DraftSlotSource } from './competitive-engine.js';

export type ResultStatus = 'PROVISIONAL' | 'CONFIRMED' | 'CORRECTED';
export type ResultWinner = 'A' | 'B' | 'DRAW' | null;
export type MatchFinishReason = 'NORMAL' | 'TARGET_REACHED' | 'TIME_LIMIT' | 'ADDITIONAL_UNIT' | 'FORFEIT' | 'DISQUALIFICATION' | 'ARBITRAL_DECISION' | 'DRAW';

export interface ResultUnit {
  sequence: number;
  kind: 'GAME' | 'MAP' | 'ROUND' | 'LEG' | 'SESSION' | 'POINT';
  scoreA: number;
  scoreB: number;
  winner: ResultWinner;
  status: 'RECORDED' | 'VOID';
  reason?: string | null;
  recordedAt?: Date | string | null;
}

export interface ResultEntry {
  competitorKey: string;
  score: number | null;
  placement?: number | null;
  eliminations?: number | null;
  positionPoints?: number | null;
  eliminationPoints?: number | null;
  points?: number | null;
  metrics?: Record<string, number>;
  roundScores?: unknown[];
}

export interface OfficialResult {
  status: ResultStatus;
  entries: ResultEntry[];
  units: ResultUnit[];
  winnerCompetitorKeys: string[];
  draw: boolean;
  scoreA: number | null;
  scoreB: number | null;
  points: Record<string, number>;
  version: number;
  recordedBy?: string | null;
  recordedAt?: Date | string | null;
  confirmedBy?: string | null;
  confirmedAt?: Date | string | null;
  correctionReason?: string | null;
  finishReason?: MatchFinishReason | null;
  resolutionReason?: string | null;
  progressionState: 'PENDING' | 'APPLIED';
}

export interface ResultEvaluation {
  finished: boolean;
  winner: ResultWinner;
  winnerCompetitorKeys: string[];
  scoreA: number | null;
  scoreB: number | null;
  units: ResultUnit[];
  entries: ResultEntry[];
  points: Record<string, number>;
  finishReason?: MatchFinishReason | null;
  resolutionReason?: string | null;
  reason?: string;
  effectiveConfiguration: Record<string, unknown>;
}

export interface ResultMatchCompetitor {
  competitorKey: string | null;
  displayName: string | null;
  participantId: string | null;
  teamId: string | null;
  source?: DraftSlotSource | Record<string, unknown> | null;
}
