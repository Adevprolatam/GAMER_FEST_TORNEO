import { MatchModel } from '../../models/match.model.js';
import { TournamentModel } from '../../models/tournament.model.js';
import { TournamentParticipantModel } from '../../models/tournament-participant.model.js';
import { adaptLegacyTournamentConfig } from '../../validators/competitive-config.validator.js';

const official = { $or: [{ publicationState: 'OFFICIAL' }, { publicationState: { $exists: false } }] };
const confirmed = { $or: [{ 'result.status': { $in: ['CONFIRMED', 'CORRECTED'] } }, { result: { $exists: false }, winner: { $nin: [null, ''] } }] };
const keyOf = (item: any) => item?.competitorKey || (item?.participantId ? `${item.teamId ? 'TEAM' : 'INDIVIDUAL'}:${item.participantId}` : null);
const nameOf = (item: any) => item?.displayName || item?.name || item?.snapshot?.displayName || item?.participantId || 'Competidor';
const pointsFor = (match: any, tournament: any) => match.effectiveConfiguration?.scoring?.points || tournament.competitiveConfiguration?.defaults?.scoring?.points || tournament.points || { win: 3, draw: 1, loss: 0 };

export function rankStandingsRows(input: any[], criteria: string[]) {
  const valueFor = (row: any, criterion: string, groupKeys: Set<string>) => criterion === 'POINTS' ? row.points : criterion === 'WINS' || criterion === 'VICTORIES' ? row.wins : criterion === 'DIFFERENCE' || criterion === 'SCORE_DIFFERENCE' ? row.difference : criterion === 'MAP_DIFFERENCE' ? row.mapDifference : criterion === 'SCORES_FOR' || criterion === 'POINTS_FOR' ? row.pointsFor : criterion === 'POSITION_POINTS' ? row.positionPoints : criterion === 'HEAD_TO_HEAD' || criterion === 'DIRECT_RESULT' ? [...groupKeys].reduce((sum, key) => sum + Number(row.headToHeadByOpponent?.[key] || 0), 0) : 0;
  let groups = [[...input]];
  for (const criterion of criteria) {
    const next: any[][] = [];
    for (const group of groups) {
      const keys = new Set(group.map((row) => row.competitorKey));
      const ordered = [...group].sort((a, b) => Number(valueFor(b, criterion, keys)) - Number(valueFor(a, criterion, keys)));
      for (const row of ordered) { const value = valueFor(row, criterion, keys); const current = next[next.length - 1]; if (!current || valueFor(current[0], criterion, keys) !== value) next.push([row]); else current.push(row); }
    }
    groups = next;
  }
  let offset = 0;
  for (const group of groups) { group.forEach((row) => { row.position = offset + 1; row.tied = group.length > 1; row.unresolvedTie = group.length > 1; delete row.headToHeadByOpponent; }); offset += group.length; }
  return groups.flat();
}

export class StandingsEngine {
  private async context(tournamentId: string) {
    const tournament: any = await TournamentModel.findById(tournamentId).lean(); if (!tournament) return null;
    const config: any = tournament.competitiveConfiguration || adaptLegacyTournamentConfig({ modality: tournament.modality, tournamentFormat: tournament.tournamentFormat, scoringEngine: tournament.scoringEngine, maxParticipants: tournament.maxParticipants, competitiveConfig: tournament.competitiveConfig });
    const participants: any[] = await TournamentParticipantModel.find({ tournamentId, selectionStatus: { $ne: 'REMOVED' } }).lean();
    return { tournament, config, participants };
  }

  private criteria(config: any, phaseId?: string) { return (config.phases?.find((phase: any) => phase.id === phaseId || (phase.kind === 'ROUND_ROBIN' && !phaseId))?.classification?.tieBreakers || config.defaults?.classification?.tieBreakers || ['POINTS']).map((value: string) => String(value).toUpperCase()); }

  private build(context: any, matches: any[], scope: { groupId?: string; phaseId?: string; membershipMatches?: any[] } = {}) {
    const table = new Map<string, any>();
    const ensure = (key: string | null, source: any = {}) => { if (!key) return null; if (!table.has(key)) table.set(key, { competitorKey: key, name: nameOf(source), played: 0, wins: 0, draws: 0, losses: 0, pointsFor: 0, pointsAgainst: 0, difference: 0, mapDifference: 0, points: 0, positionPoints: 0, eliminations: 0, headToHeadByOpponent: {} }); return table.get(key); };
    const membershipKeys = scope.membershipMatches ? new Set(scope.membershipMatches.flatMap((match: any) => (match.competitors?.length ? match.competitors : [match.sideA, match.sideB]).map((item: any) => keyOf(item)).filter(Boolean))) : null;
    for (const row of context.participants) { const key = row.competitorKey || `${row.participantType || context.tournament.modality}:${row.participantId}`; if (!membershipKeys || membershipKeys.has(key)) ensure(key, { displayName: row.snapshot?.displayName, participantId: row.participantId }); }
    for (const match of matches) {
      if (scope.groupId !== undefined && String(match.groupId || '') !== String(scope.groupId)) continue;
      if (scope.phaseId !== undefined && String(match.phaseId || '') !== String(scope.phaseId)) continue;
      const competitors = match.competitors?.length ? [...match.competitors].sort((a: any, b: any) => Number(a.slot) - Number(b.slot)) : [match.sideA, match.sideB];
      const result = match.result || {};
      const entries = new Map<string, any>((result.entries || []).map((entry: any) => [entry.competitorKey, entry]));
      if (competitors.length > 2 || result.entries?.length > 2) {
        const valid = competitors.map((competitor: any) => ({ competitor, row: ensure(keyOf(competitor), competitor), entry: entries.get(keyOf(competitor)) })).filter((item: any) => item.row && item.entry);
        if (!valid.length) continue;
        for (const item of valid) { const row = item.row; const entry = item.entry; row.played += 1; row.pointsFor += Number(entry.score || 0); row.eliminations += Number(entry.eliminations || 0); row.points += Number(entry.points ?? result.points?.[item.competitor.competitorKey] ?? 0); row.positionPoints += Number(entry.positionPoints ?? entry.points ?? 0); if (entry.placement === 1) row.wins += 1; else row.losses += 1; for (const other of valid) if (other !== item) row.headToHeadByOpponent[keyOf(other.competitor)] = (row.headToHeadByOpponent[keyOf(other.competitor)] || 0) + Number(entry.points ?? 0); }
        continue;
      }
      const a = ensure(keyOf(competitors[0]), competitors[0]); const b = ensure(keyOf(competitors[1]), competitors[1]); if (!a || !b) continue;
      const keyA = keyOf(competitors[0]); const keyB = keyOf(competitors[1]); const scoreA = Number(result.scoreA ?? competitors[0]?.score ?? 0); const scoreB = Number(result.scoreB ?? competitors[1]?.score ?? 0); const winnerKey = result.winnerCompetitorKeys?.[0] || (match.winner === competitors[0]?.name ? keyA : match.winner === competitors[1]?.name ? keyB : null); const draw = Boolean(result.draw || (result.winnerCompetitorKeys?.length === 0 && (match.winner === 'DRAW' || scoreA === scoreB)));
      a.played += 1; b.played += 1; a.pointsFor += scoreA; a.pointsAgainst += scoreB; b.pointsFor += scoreB; b.pointsAgainst += scoreA; const points = pointsFor(match, context.tournament);
      if (draw) { a.draws += 1; b.draws += 1; a.points += Number(points.draw ?? 1); b.points += Number(points.draw ?? 1); a.headToHeadByOpponent[keyB] = (a.headToHeadByOpponent[keyB] || 0) + Number(points.draw ?? 1); b.headToHeadByOpponent[keyA] = (b.headToHeadByOpponent[keyA] || 0) + Number(points.draw ?? 1); }
      else if (winnerKey === keyA) { a.wins += 1; b.losses += 1; a.points += Number(points.win ?? 3); b.points += Number(points.loss ?? 0); a.headToHeadByOpponent[keyB] = (a.headToHeadByOpponent[keyB] || 0) + Number(points.win ?? 3); }
      else if (winnerKey === keyB) { b.wins += 1; a.losses += 1; b.points += Number(points.win ?? 3); a.points += Number(points.loss ?? 0); b.headToHeadByOpponent[keyA] = (b.headToHeadByOpponent[keyA] || 0) + Number(points.win ?? 3); }
    }
    for (const row of table.values()) row.difference = row.pointsFor - row.pointsAgainst;
    const rows = rankStandingsRows([...table.values()], this.criteria(context.config, scope.phaseId)); const qualifier = Number(context.config.phases?.find((phase: any) => phase.id === scope.phaseId || phase.kind === 'ROUND_ROBIN')?.classification?.qualifiers || 0);
    return rows.map((row) => ({ ...row, qualified: qualifier > 0 && row.position <= qualifier, classificationMode: scope.groupId ? 'GROUP' : context.tournament.tournamentFormat === 'ROUND_ROBIN' ? 'ROUND_ROBIN' : 'PROGRESSION' }));
  }

  async byTournament(tournamentId: string) { const context = await this.context(tournamentId); if (!context) return []; const matches = await MatchModel.find({ $and: [{ tournamentId, status: 'FINISHED' }, official, confirmed] }).sort({ roundIndex: 1, number: 1 }).lean(); return this.build(context, matches); }
  async byGroup(tournamentId: string, groupId: string) { const context = await this.context(tournamentId); if (!context) return []; const membershipMatches: any[] = await MatchModel.find({ tournamentId, groupId, ...official }).sort({ roundIndex: 1, number: 1 }).lean(); const matches = membershipMatches.filter((match: any) => match.status === 'FINISHED' && (match.result?.status === 'CONFIRMED' || match.result?.status === 'CORRECTED' || (!match.result && match.winner))); return this.build(context, matches, { groupId, membershipMatches }); }
  async byPhase(tournamentId: string, phaseId: string) { const context = await this.context(tournamentId); if (!context) return []; const membershipMatches: any[] = await MatchModel.find({ tournamentId, phaseId, ...official }).sort({ roundIndex: 1, number: 1 }).lean(); const matches = membershipMatches.filter((match: any) => match.status === 'FINISHED' && (match.result?.status === 'CONFIRMED' || match.result?.status === 'CORRECTED' || (!match.result && match.winner))); return this.build(context, matches, { phaseId, membershipMatches }); }
  async byGame(gameSlug: string, competitionId?: string) { const tournament: any = competitionId ? await TournamentModel.findById(competitionId).select('_id').lean() : await MatchModel.findOne({ gameSlug, ...official }).select('tournamentId').lean().then((match: any) => match?.tournamentId ? { _id: match.tournamentId } : null); return tournament ? this.byTournament(String(tournament._id)) : []; }
}
