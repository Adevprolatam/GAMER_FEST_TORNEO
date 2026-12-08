import { AppError } from '../../errors/app.error.js';
import { adaptLegacyTournamentConfig, resolveEffectivePhaseConfig } from '../../validators/competitive-config.validator.js';
import type { CompetitiveConfig, EffectivePhaseConfig, TerminationConfig } from '../../interfaces/competitive-domain.js';
import type { MatchFinishReason, OfficialResult, ResultEvaluation, ResultUnit, ResultWinner } from '../../interfaces/result-engine.js';

const unitKinds = new Set(['GAME', 'MAP', 'ROUND', 'LEG', 'SESSION', 'POINT']);
const defaultWins = (format: string) => format === 'BO5' ? 3 : format === 'BO3' ? 2 : 1;
const sourceKey = (side: any) => side?.participantId ? `${side.teamId ? 'TEAM' : 'INDIVIDUAL'}:${side.participantId}` : null;
const numeric = (value: unknown) => Number.isInteger(value) && Number(value) >= 0 ? Number(value) : null;
const defaultTermination: TerminationConfig = { timeLimitMinutes: null, timeLimitOutcome: 'HIGHER_SCORE', allowForfeit: true, allowDisqualification: true, allowArbitralDecision: false, maxAdditionalUnits: 0 };

export interface ResultCommand {
  status: 'PROVISIONAL' | 'CONFIRMED';
  scoreA?: number;
  scoreB?: number;
  units?: Array<{ sequence: number; scoreA: number; scoreB: number; status?: 'RECORDED' | 'VOID'; reason?: string | null }>;
  entries?: Array<{ competitorKey: string; score?: number; placement?: number; eliminations?: number; metrics?: Record<string, number> }>;
  winnerCompetitorKey?: string;
  finishReason?: MatchFinishReason;
  resolutionReason?: string | null;
  correctionReason?: string;
}

export interface ResultContext {
  match: any;
  tournament: any;
}

function effectiveConfiguration(context: ResultContext): { config: CompetitiveConfig; effective: EffectivePhaseConfig } {
  const config = (context.tournament.competitiveConfiguration || adaptLegacyTournamentConfig({ modality: context.tournament.modality, tournamentFormat: context.tournament.tournamentFormat, scoringEngine: context.tournament.scoringEngine, maxParticipants: context.tournament.maxParticipants, competitiveConfig: context.tournament.competitiveConfig })) as CompetitiveConfig;
  const phaseId = String(context.match.phaseId || config.phases[0]?.id || 'main');
  const phase = config.phases.find((item) => item.id === phaseId);
  const roundId = context.match.roundId || phase?.rounds?.find((item) => item.order === Number(context.match.roundIndex || 0) + 1)?.id;
  const resolved = context.match.effectiveConfiguration?.match ? context.match.effectiveConfiguration as EffectivePhaseConfig : resolveEffectivePhaseConfig(config, phaseId, roundId || undefined);
  const effective = { ...resolved, termination: { ...defaultTermination, ...((resolved as any).termination || {}) } } as EffectivePhaseConfig;
  return { config, effective };
}

function competitorsFor(match: any) {
  if (Array.isArray(match.competitors) && match.competitors.length) return match.competitors.sort((a: any, b: any) => Number(a.slot) - Number(b.slot));
  return [match.sideA, match.sideB].map((side: any, slot) => side ? ({ slot, competitorKey: sourceKey(side), displayName: side.name || null, participantId: side.participantId || null, teamId: side.teamId || null, source: { type: side.isBye ? 'BYE' : 'PARTICIPANT' } }) : null);
}

function resultWinner(scoreA: number, scoreB: number, allowDraw: boolean): { winner: ResultWinner; finished: boolean } {
  if (scoreA > scoreB) return { winner: 'A', finished: true };
  if (scoreB > scoreA) return { winner: 'B', finished: true };
  if (!allowDraw) throw new AppError(422, 'DRAW_NOT_ALLOWED');
  return { winner: 'DRAW', finished: true };
}

function buildUnit(sequence: number, scoreA: number, scoreB: number, kind: any, allowDraw: boolean, status: 'RECORDED' | 'VOID' = 'RECORDED', reason: string | null = null): ResultUnit {
  if (status === 'VOID') return { sequence, kind, scoreA, scoreB, winner: null, status, reason, recordedAt: new Date() };
  const winner = scoreA === scoreB ? (allowDraw ? 'DRAW' : null) : scoreA > scoreB ? 'A' : 'B';
  if (!winner) throw new AppError(422, 'UNIT_DRAW_NOT_ALLOWED');
  return { sequence, kind, scoreA, scoreB, winner, status, reason, recordedAt: new Date() };
}

export function evaluateResult(context: ResultContext, command: ResultCommand): ResultEvaluation {
  const { config, effective } = effectiveConfiguration(context);
  const competitors = competitorsFor(context.match);
  if (competitors.length < 2 || competitors.some((competitor: any) => !competitor?.competitorKey)) throw new AppError(409, 'MATCH_DEPENDENCIES_UNRESOLVED');
  if (competitors.length > 2) return evaluateMultiCompetitor(context, config, effective, competitors, command);
  const format = String(context.match.series?.format || effective.match.seriesFormat || context.match.format || 'BO1');
  const scoringMode = String(effective.scoring.mode || context.tournament.scoringEngine || 'DIRECT_RESULT');
  const allowDraw = Boolean(effective.scoring.allowDraw);
  const winsRequired = Number(context.match.series?.winsRequired || effective.match.winsRequired || defaultWins(format));
  const unitKind = unitKinds.has(String(effective.match.scoringUnit)) ? String(effective.match.scoringUnit) : 'GAME';
  const rawUnits = (command.units || []).slice().sort((a, b) => a.sequence - b.sequence);
  const seen = new Set<number>();
  if (rawUnits.some((unit) => { if (!Number.isInteger(unit.sequence) || unit.sequence < 1 || seen.has(unit.sequence)) return true; seen.add(unit.sequence); return false; })) throw new AppError(422, 'INVALID_RESULT_UNITS');
  if (rawUnits.some((unit, index) => unit.sequence !== index + 1)) throw new AppError(422, 'INVALID_RESULT_UNIT_SEQUENCE');
  const termination = { ...defaultTermination, ...(effective.termination || {}) };
  const maxUnits = Math.min(25, Math.max(1, winsRequired * 2 - 1 + Number(termination.maxAdditionalUnits || 0)));
  if (rawUnits.length > maxUnits) throw new AppError(422, 'TOO_MANY_RESULT_UNITS');
  const units = rawUnits.map((unit) => { const scoreA = numeric(unit.scoreA); const scoreB = numeric(unit.scoreB); if (scoreA === null || scoreB === null) throw new AppError(422, 'INVALID_UNIT_SCORE'); return buildUnit(unit.sequence, scoreA, scoreB, unitKind, scoringMode === 'DIRECT_RESULT' && format === 'BO1' && allowDraw, unit.status || 'RECORDED', unit.reason || null); });
  let winner: ResultWinner = null;
  let finished = false;
  let scoreA: number | null = command.scoreA ?? null;
  let scoreB: number | null = command.scoreB ?? null;
  let finishReason: MatchFinishReason | null = command.finishReason || null;
  const keyA = competitors[0].competitorKey;
  const keyB = competitors[1].competitorKey;
  const administrativeReason = ['FORFEIT', 'DISQUALIFICATION', 'ARBITRAL_DECISION'].includes(command.finishReason || '');
  if (administrativeReason) {
    if (command.finishReason === 'FORFEIT' && termination.allowForfeit === false) throw new AppError(422, 'FORFEIT_NOT_ALLOWED');
    if (command.finishReason === 'DISQUALIFICATION' && termination.allowDisqualification === false) throw new AppError(422, 'DISQUALIFICATION_NOT_ALLOWED');
    if (command.finishReason === 'ARBITRAL_DECISION' && termination.allowArbitralDecision !== true) throw new AppError(422, 'ARBITRAL_DECISION_NOT_ALLOWED');
    if (!command.winnerCompetitorKey || ![keyA, keyB].includes(command.winnerCompetitorKey)) throw new AppError(422, 'ADMINISTRATIVE_WINNER_REQUIRED');
    winner = command.winnerCompetitorKey === keyA ? 'A' : 'B';
    finished = true;
  }
  if (units.length) {
    const recordedUnits = units.filter((unit) => unit.status === 'RECORDED');
    const winsA = recordedUnits.filter((unit) => unit.winner === 'A').length;
    const winsB = recordedUnits.filter((unit) => unit.winner === 'B').length;
    if (winsA >= winsRequired && winsB >= winsRequired) throw new AppError(422, 'SERIES_HAS_TWO_WINNERS');
    if (!administrativeReason && scoringMode !== 'AGGREGATE_SCORE') {
      if (winsA >= winsRequired) { winner = 'A'; finished = true; }
      else if (winsB >= winsRequired) { winner = 'B'; finished = true; }
    }
    if (scoringMode === 'AGGREGATE_SCORE') {
      scoreA = recordedUnits.reduce((total, unit) => total + unit.scoreA, 0);
      scoreB = recordedUnits.reduce((total, unit) => total + unit.scoreB, 0);
      if (!administrativeReason && scoreA !== scoreB) { winner = scoreA > scoreB ? 'A' : 'B'; finished = true; }
      else if (!administrativeReason && scoreA === scoreB && allowDraw) { winner = 'DRAW'; finished = true; finishReason = finishReason || 'DRAW'; }
    } else {
      scoreA = winsA;
      scoreB = winsB;
    }
    if (finished) {
      let a = 0; let b = 0; let finishAt = units.length;
      if (scoringMode !== 'AGGREGATE_SCORE' && !administrativeReason) {
        for (const unit of units) { if (unit.status === 'RECORDED' && unit.winner === 'A') a += 1; if (unit.status === 'RECORDED' && unit.winner === 'B') b += 1; if (a >= winsRequired || b >= winsRequired) { finishAt = unit.sequence; break; } }
        if (units.length > finishAt && units.slice(finishAt).some((unit) => unit.status === 'RECORDED')) throw new AppError(422, 'UNNECESSARY_RESULT_UNIT');
      }
    }
    if (finished && !finishReason) finishReason = scoringMode === 'TARGET_SCORE' ? 'TARGET_REACHED' : 'NORMAL';
  } else if (!administrativeReason) {
    if (scoreA === undefined || scoreB === undefined || numeric(scoreA) === null || numeric(scoreB) === null) throw new AppError(422, 'SCORE_REQUIRED');
    scoreA = Number(scoreA); scoreB = Number(scoreB);
    if (winsRequired > 1) throw new AppError(422, 'SERIES_UNITS_REQUIRED');
    if (scoringMode === 'TARGET_SCORE') {
      const target = Number(effective.scoring.targetScore ?? config.defaults.scoring.targetScore ?? 0);
      if (!target || !Number.isFinite(target)) throw new AppError(422, 'TARGET_SCORE_NOT_CONFIGURED');
      if (scoreA < target && scoreB < target) { finished = false; winner = null; }
      else if (scoreA >= target && scoreB >= target) throw new AppError(422, 'TARGET_SCORE_BOTH_REACHED');
      else { winner = scoreA >= target ? 'A' : 'B'; finished = true; finishReason = finishReason || 'TARGET_REACHED'; }
    } else if (command.finishReason === 'TIME_LIMIT') {
      if (scoreA !== scoreB) { winner = scoreA > scoreB ? 'A' : 'B'; finished = true; }
      else if (termination.timeLimitOutcome === 'ARBITRAL_DECISION') {
        if (!command.winnerCompetitorKey || !termination.allowArbitralDecision) throw new AppError(422, 'TIME_LIMIT_TIE_REQUIRES_ARBITRAL_DECISION');
        winner = command.winnerCompetitorKey === keyA ? 'A' : command.winnerCompetitorKey === keyB ? 'B' : null;
        if (!winner) throw new AppError(422, 'ADMINISTRATIVE_WINNER_REQUIRED');
        finished = true;
      } else if (termination.timeLimitOutcome === 'ADDITIONAL_UNIT') {
        throw new AppError(422, 'TIME_LIMIT_TIE_REQUIRES_ADDITIONAL_UNIT');
      } else if (allowDraw) { winner = 'DRAW'; finished = true; finishReason = 'DRAW'; }
      else throw new AppError(422, 'TIME_LIMIT_TIE_UNRESOLVED');
      finishReason = finishReason || 'TIME_LIMIT';
    } else {
      const direct = resultWinner(scoreA, scoreB, allowDraw);
      winner = direct.winner; finished = direct.finished; finishReason = finishReason || (winner === 'DRAW' ? 'DRAW' : 'NORMAL');
    }
  }
  if (command.finishReason === 'ADDITIONAL_UNIT') {
    const recordedUnits = units.filter((unit) => unit.status === 'RECORDED' && unit.winner);
    const last = recordedUnits[recordedUnits.length - 1];
    if (!last || last.winner === 'DRAW') throw new AppError(422, 'ADDITIONAL_UNIT_WINNER_REQUIRED');
    winner = last.winner; finished = true; finishReason = 'ADDITIONAL_UNIT';
  }
  if (command.status === 'CONFIRMED' && !finished) throw new AppError(422, 'RESULT_NOT_FINISHED');
  const winnerCompetitorKeys = winner === 'A' ? [competitors[0].competitorKey] : winner === 'B' ? [competitors[1].competitorKey] : [];
  if (command.winnerCompetitorKey && !winnerCompetitorKeys.includes(command.winnerCompetitorKey)) throw new AppError(422, 'WINNER_CONTRADICTS_RESULT');
  const draw = winner === 'DRAW';
  const pointsConfig = effective.scoring.points || config.defaults.scoring.points || { win: 3, draw: 1, loss: 0 };
  const points = { [competitors[0].competitorKey]: draw ? Number(pointsConfig.draw || 0) : winner === 'A' ? Number(pointsConfig.win || 0) : Number(pointsConfig.loss || 0), [competitors[1].competitorKey]: draw ? Number(pointsConfig.draw || 0) : winner === 'B' ? Number(pointsConfig.win || 0) : Number(pointsConfig.loss || 0) };
  const entries = competitors.map((competitor: any, index: number) => ({ competitorKey: competitor.competitorKey, score: index === 0 ? scoreA : scoreB, placement: winner === (index === 0 ? 'A' : 'B') ? 1 : winner && winner !== 'DRAW' ? 2 : null, roundScores: [] }));
  return { finished, winner, winnerCompetitorKeys, scoreA, scoreB, units, entries, points, finishReason, resolutionReason: command.resolutionReason || null, effectiveConfiguration: effective as unknown as Record<string, unknown> };
}

function evaluateMultiCompetitor(context: ResultContext, config: CompetitiveConfig, effective: EffectivePhaseConfig, competitors: any[], command: ResultCommand): ResultEvaluation {
  const mode = String(effective.scoring.mode || config.defaults.scoring.mode);
  if (!['BATTLE_ROYALE_POINTS', 'POSITION_POINTS', 'CUMULATIVE_POINTS'].includes(mode)) throw new AppError(422, 'MULTI_COMPETITOR_SCORING_NOT_SUPPORTED');
  const byKey = new Map(competitors.map((item) => [String(item.competitorKey), item]));
  const supplied = command.entries || [];
  const seen = new Set<string>(); const placements = new Set<number>();
  for (const entry of supplied) {
    if (!byKey.has(entry.competitorKey) || seen.has(entry.competitorKey)) throw new AppError(422, 'INVALID_RESULT_COMPETITOR');
    if (entry.placement !== undefined && (!Number.isInteger(entry.placement) || entry.placement < 1 || entry.placement > competitors.length || placements.has(entry.placement))) throw new AppError(422, 'INVALID_RESULT_PLACEMENT');
    seen.add(entry.competitorKey); if (entry.placement !== undefined) placements.add(entry.placement);
    if (entry.score !== undefined && numeric(entry.score) === null) throw new AppError(422, 'INVALID_RESULT_SCORE');
    if (entry.eliminations !== undefined && (!Number.isInteger(entry.eliminations) || entry.eliminations < 0)) throw new AppError(422, 'INVALID_ELIMINATIONS');
    for (const metric of Object.keys(entry.metrics || {})) if (!(effective.scoring.metrics || config.defaults.scoring.metrics || []).includes(metric)) throw new AppError(422, 'METRIC_NOT_ALLOWED');
  }
  if (command.status === 'CONFIRMED' && (supplied.length !== competitors.length || supplied.some((entry) => entry.placement === undefined))) throw new AppError(422, 'RESULT_NOT_COMPLETE');
  const placementPoints = effective.scoring.pointsByPlacement || config.defaults.scoring.pointsByPlacement || effective.classification.positionPoints || config.defaults.classification.positionPoints || {};
  const perElimination = Number(effective.scoring.pointsPerElimination ?? config.defaults.scoring.pointsPerElimination ?? 0);
  const entries = supplied.map((entry) => {
    const score = entry.score === undefined ? null : Number(entry.score);
    const positionPoints = entry.placement === undefined ? 0 : Number(placementPoints[String(entry.placement)] ?? 0);
    const eliminationPoints = Number(entry.eliminations || 0) * perElimination;
    const points = positionPoints + eliminationPoints;
    return { competitorKey: entry.competitorKey, score, placement: entry.placement, eliminations: entry.eliminations ?? null, positionPoints, eliminationPoints, points, metrics: entry.metrics || {}, roundScores: [] };
  });
  const pointsMap = Object.fromEntries(entries.map((entry) => [entry.competitorKey, entry.points || 0]));
  const finished = supplied.length === competitors.length;
  return { finished, winner: null, winnerCompetitorKeys: entries.filter((entry) => entry.placement === 1).map((entry) => entry.competitorKey), scoreA: null, scoreB: null, units: [], entries, points: pointsMap, effectiveConfiguration: effective as unknown as Record<string, unknown> };
}

export function toOfficialResult(evaluation: ResultEvaluation, command: ResultCommand, actorId: string, version: number, correction = false): OfficialResult {
  const now = new Date();
  return { status: correction ? 'CORRECTED' : command.status, entries: evaluation.entries, units: evaluation.units, winnerCompetitorKeys: evaluation.winnerCompetitorKeys, draw: evaluation.winner === 'DRAW', scoreA: evaluation.scoreA, scoreB: evaluation.scoreB, points: evaluation.points, version, recordedBy: actorId, recordedAt: now, confirmedBy: command.status === 'CONFIRMED' ? actorId : null, confirmedAt: command.status === 'CONFIRMED' ? now : null, correctionReason: command.correctionReason || null, finishReason: evaluation.finishReason || null, resolutionReason: evaluation.resolutionReason || command.resolutionReason || null, progressionState: command.status === 'CONFIRMED' ? 'PENDING' : 'PENDING' };
}
