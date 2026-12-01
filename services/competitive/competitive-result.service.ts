import mongoose, { type ClientSession } from 'mongoose';
import { AppError } from '../../errors/app.error.js';
import { CompetitionAuditModel } from '../../models/competition-audit.model.js';
import { JudgeAssignmentModel } from '../../models/judge-assignment.model.js';
import { JudgeParticipantStateModel } from '../../models/judge-participant-state.model.js';
import { MatchModel } from '../../models/match.model.js';
import { TournamentModel } from '../../models/tournament.model.js';
import { evaluateResult, toOfficialResult, type ResultCommand } from './result-engine.service.js';
import { StandingsEngine } from './standings.service.js';
import { evaluateLifecycleOperation } from './lifecycle-policy.service.js';

const activeAssignment = (userId: string) => ({ judgeIds: userId, status: { $in: ['ASSIGNED', 'INCOMPLETE'] } });
const officialFilter = { $or: [{ publicationState: 'OFFICIAL' }, { publicationState: { $exists: false } }] };
const transactionUnsupported = (error: any) => { const message = String(error?.message || '').toLowerCase(); return [20, 251, 263, 303].includes(Number(error?.code)) || message.includes('transaction numbers are only allowed') || message.includes('replica set') || message.includes('mongos'); };
const keyOf = (competitor: any) => competitor?.competitorKey || (competitor?.participantId ? `${competitor.teamId ? 'TEAM' : 'INDIVIDUAL'}:${competitor.participantId}` : null);
const nameOf = (match: any, key: string | null) => match.competitors?.find((item: any) => item.competitorKey === key)?.displayName || [match.sideA, match.sideB].find((item: any) => keyOf(item) === key)?.name || null;

export class CompetitiveResultService {
  private standings = new StandingsEngine();
  private async context(userId: string, matchId: string) {
    const match: any = await MatchModel.findOne({ _id: matchId, ...officialFilter }).lean();
    if (!match) throw new AppError(404, 'PARTIDA_OFICIAL_NO_ENCONTRADA');
    const assignment = await JudgeAssignmentModel.exists({ ...activeAssignment(userId), tournamentId: match.tournamentId });
    if (!assignment) throw new AppError(403, 'No tienes asignaciÃ³n activa para este enfrentamiento.');
    const tournament: any = await TournamentModel.findById(match.tournamentId).lean();
    if (!tournament) throw new AppError(404, 'CompeticiÃ³n no encontrada.');
    if (tournament.status === 'CANCELLED') throw new AppError(409, 'La competiciÃ³n estÃ¡ cancelada y sus resultados son de solo lectura.');
    if (match.status === 'CANCELLED') throw new AppError(409, 'MATCH_CANCELLED');
    if (match.publicationState === 'PENDING' || match.publicationState === 'SUPERSEDED') throw new AppError(409, 'MATCH_NOT_OPERATIONAL');
    return { match, tournament };
  }

  private async dependents(matchId: any, session?: ClientSession) {
    const query: any = { ...officialFilter, 'dependencies.fromMatchId': matchId };
    return session ? MatchModel.find(query).session(session) : MatchModel.find(query);
  }

  private resolvedCompetitors(match: any) {
    return (match.competitors?.length ? match.competitors : [match.sideA, match.sideB]).filter(Boolean).filter((item: any) => keyOf(item));
  }

  private async assertCorrectionSafe(match: any, nextWinnerKeys: string[], session?: ClientSession) {
    const dependencyRefs: any[] = [{ 'dependencies.fromMatchId': match._id }];
    if (match.groupId) dependencyRefs.push({ 'dependencies.fromGroupId': match.groupId }, { 'dependencies.fromGroupIds': match.groupId });
    if (match.phaseId) dependencyRefs.push({ 'dependencies.fromPhaseId': match.phaseId });
    const query: any = { ...officialFilter, tournamentId: match.tournamentId, $or: dependencyRefs };
    const dependents: any[] = session ? await MatchModel.find(query).session(session).lean() : await MatchModel.find(query).lean();
    const oldWinnerKeys = match.result?.winnerCompetitorKeys || [];
    const changed = JSON.stringify(oldWinnerKeys) !== JSON.stringify(nextWinnerKeys);
    if (changed && dependents.some((item) => ['IN_PROGRESS', 'FINISHED'].includes(item.status) || ['CONFIRMED', 'CORRECTED'].includes(item.result?.status))) throw new AppError(409, 'CORRECTION_AFFECTS_STARTED_DEPENDENCY');
    return dependents;
  }

  private nextCompetitor(match: any, winnerKey: string | null) {
    if (!winnerKey) return { competitorKey: null, displayName: 'Por determinar', participantId: null, teamId: null, memberNames: [], source: { type: 'MATCH_WINNER', nodeId: match.sourceNodeId || null } };
    const source = this.resolvedCompetitors(match).find((item: any) => keyOf(item) === winnerKey);
    return { competitorKey: winnerKey, displayName: source?.displayName || source?.name || null, participantId: source?.participantId || null, teamId: source?.teamId || null, memberNames: source?.memberNames || [], source: { type: 'MATCH_WINNER', nodeId: match.sourceNodeId || null } };
  }

  private async applyProgression(match: any, winnerKeys: string[], tournament: any, actorId: string, session?: ClientSession) {
    const dependents: any[] = await this.dependents(match._id, session);
    const winnerKey = winnerKeys[0] || null;
    for (const dependent of dependents) {
      const dependencySlots = (dependent.dependencies || []).filter((item: any) => String(item.fromMatchId || '') === String(match._id));
      for (const dependency of dependencySlots) {
        const targetSlot = Number(dependency.targetSlot);
        const competitor = this.nextCompetitor(match, winnerKey);
        if (competitor.competitorKey && dependent.startsAt && dependent.endsAt) {
          const conflictQuery = MatchModel.exists({ $and: [{ _id: { $ne: dependent._id }, ...officialFilter }, { status: { $nin: ['CANCELLED'] }, startsAt: { $lt: dependent.endsAt }, endsAt: { $gt: dependent.startsAt } }, { $or: [{ 'competitors.competitorKey': competitor.competitorKey }, { 'sideA.participantId': competitor.participantId }, { 'sideB.participantId': competitor.participantId }, { 'sideA.teamId': competitor.teamId }, { 'sideB.teamId': competitor.teamId }] }] });
          if (session) conflictQuery.session(session);
          const conflict = await conflictQuery;
          if (conflict) throw new AppError(409, 'CORRECTION_INVALIDATES_SCHEDULE');
        }
        const nextCompetitors = (dependent.competitors || []).map((item: any) => Number(item.slot) === targetSlot ? { ...item, ...competitor } : item);
        const target = targetSlot === 0 ? 'sideA' : 'sideB';
        const legacy = competitor.competitorKey ? { name: competitor.displayName || 'Por determinar', participantId: competitor.participantId, teamId: competitor.teamId, isBye: false, score: null } : { name: 'Por determinar', participantId: null, teamId: null, isBye: false, score: null };
        const update: any = { [`${target}`]: legacy };
        if (dependent.competitors?.length) update.competitors = nextCompetitors;
        const query: any = { _id: dependent._id, ...officialFilter };
        const updated = session ? await MatchModel.findOneAndUpdate(query, { $set: update }, { new: true, runValidators: true, session }).lean() : await MatchModel.findOneAndUpdate(query, { $set: update }, { new: true, runValidators: true }).lean();
        if (!updated) throw new AppError(409, 'DEPENDENCY_PROGRESS_UPDATE_CONFLICT');
      }
    }
    const allDependents = dependents;
    const isRoundRobin = tournament.tournamentFormat === 'ROUND_ROBIN';
    const final = !isRoundRobin && allDependents.length === 0;
    const competitors = this.resolvedCompetitors(match);
    const losers = competitors.filter((item: any) => keyOf(item) && !winnerKeys.includes(keyOf(item)));
    const states = winnerKeys.map((key) => ({ key, status: final ? 'CHAMPION' : isRoundRobin ? 'IN_COMPETITION' : 'QUALIFIED' }));
    if (!isRoundRobin) losers.forEach((loser: any, index: number) => states.push({ key: keyOf(loser), status: final && index === 0 ? 'FINALIST' : 'ELIMINATED' }));
    for (const state of states) {
      const competitor = competitors.find((item: any) => keyOf(item) === state.key);
      if (!competitor?.participantId) continue;
      const filter = { tournamentId: tournament._id, competitorKey: state.key };
      const update = { $set: { tournamentId: tournament._id, gameId: tournament.gameId, participantId: competitor.participantId, competitorKey: state.key, participantType: competitor.teamId ? 'TEAM' : tournament.modality, competitiveStatus: state.status, updatedBy: actorId } };
      if (session) await JudgeParticipantStateModel.updateOne(filter, update, { upsert: true, session });
      else await JudgeParticipantStateModel.updateOne(filter, update, { upsert: true });
    }
    return { dependents, final };
  }

  private async resolveClassificationDependents(tournament: any, session?: ClientSession) {
    const filter: any = { ...officialFilter, tournamentId: tournament._id, 'dependencies.type': { $in: ['GROUP_RANK', 'GROUP_POSITION', 'PHASE_POSITION', 'BEST_GROUP_POSITION'] }, status: { $nin: ['CANCELLED', 'FINISHED'] } };
    const dependents: any[] = session ? await MatchModel.find(filter).session(session).lean() : await MatchModel.find(filter).lean();
    for (const dependent of dependents) {
      let changed = false; const nextCompetitors = [...(dependent.competitors || [])]; const updates: Record<string, any> = {};
      for (const dependency of dependent.dependencies || []) {
        if (!['GROUP_RANK', 'GROUP_POSITION', 'PHASE_POSITION', 'BEST_GROUP_POSITION'].includes(dependency.type)) continue;
        const groupedRows = dependency.fromGroupIds?.length ? (await Promise.all(dependency.fromGroupIds.map((groupId: string) => this.standings.byGroup(String(tournament._id), String(groupId))))).flat().sort((a: any, b: any) => Number(a.position) - Number(b.position) || String(a.competitorKey).localeCompare(String(b.competitorKey))) : [];
        const rows = groupedRows.length ? groupedRows : dependency.fromGroupId ? await this.standings.byGroup(String(tournament._id), String(dependency.fromGroupId)) : dependency.fromPhaseId ? await this.standings.byPhase(String(tournament._id), String(dependency.fromPhaseId)) : [];
        const rank = Number(dependency.rank || 1); const row = rows.find((item: any) => Number(item.position) === rank);
        if (!row || row.unresolvedTie || !row.competitorKey) continue;
        const competitor = { competitorKey: row.competitorKey, displayName: row.name, participantId: String(row.competitorKey).split(':')[1] || null, teamId: String(row.competitorKey).startsWith('TEAM:') ? String(row.competitorKey).split(':')[1] : null, memberNames: [], source: { type: dependency.type, fromGroupId: dependency.fromGroupId || null, fromPhaseId: dependency.fromPhaseId || null } };
        const index = Number(dependency.targetSlot); const current = nextCompetitors.find((item: any) => Number(item.slot) === index); if (!current || current.competitorKey !== competitor.competitorKey) { const value = { slot: index, ...competitor, score: null, placement: null }; if (current) nextCompetitors[nextCompetitors.indexOf(current)] = value; else nextCompetitors.push(value); updates[`competitors`] = nextCompetitors; updates[index === 0 ? 'sideA' : index === 1 ? 'sideB' : 'sideA'] = { name: competitor.displayName || 'Por determinar', participantId: competitor.participantId, teamId: competitor.teamId, score: null, isBye: false }; changed = true; }
      }
      if (changed) { const query: any = { _id: dependent._id, ...officialFilter, status: { $nin: ['CANCELLED', 'FINISHED'] } }; if (session) await MatchModel.updateOne(query, { $set: updates }, { session }); else await MatchModel.updateOne(query, { $set: updates }); }
    }
  }

  private async audit(tournamentId: any, matchId: any, actorId: string, action: string, before: any, after: any, reason: string | null, session?: ClientSession) {
    const data = { tournamentId, matchId, actorId, action, reason, before, after };
    if (session) return CompetitionAuditModel.create([data], { session });
    return CompetitionAuditModel.create(data);
  }

  private async updateMatch(match: any, evaluation: ReturnType<typeof evaluateResult>, command: ResultCommand, actorId: string, version: number, status: 'PROVISIONAL' | 'CONFIRMED', session?: ClientSession) {
    const correction = Boolean(match.result?.status === 'CONFIRMED' || match.result?.status === 'CORRECTED' || match.status === 'FINISHED');
    const official = toOfficialResult(evaluation, { ...command, status }, actorId, version, correction);
    const winnerKey = evaluation.winnerCompetitorKeys[0] || null;
    const winnerName = nameOf(match, winnerKey) || (evaluation.winner === 'DRAW' ? 'DRAW' : null);
    const entryByKey = new Map(evaluation.entries.map((entry: any) => [entry.competitorKey, entry]));
    const update: any = { result: official, 'sideA.score': evaluation.scoreA, 'sideB.score': evaluation.scoreB, winner: winnerName, roundScores: evaluation.units.map((unit) => ({ label: `${unit.kind} ${unit.sequence}`, a: unit.scoreA, b: unit.scoreB })), resultConfirmedBy: status === 'CONFIRMED' ? actorId : null, resultConfirmedAt: status === 'CONFIRMED' ? new Date() : null, resultCorrectionReason: command.correctionReason || null };
    if (match.competitors?.length) update.competitors = match.competitors.map((competitor: any) => { const entry: any = entryByKey.get(competitor.competitorKey); return { ...competitor, score: entry?.score ?? (Number(competitor.slot) === 0 ? evaluation.scoreA : Number(competitor.slot) === 1 ? evaluation.scoreB : null), placement: entry?.placement ?? null }; });
    if (status === 'CONFIRMED') update.status = 'FINISHED';
    else if (['SCHEDULED', 'PREPARING', 'FINISHED'].includes(match.status)) update.status = 'IN_PROGRESS';
    const filter: any = { _id: match._id, ...officialFilter, resultVersion: version - 1 };
    const query = session ? MatchModel.findOneAndUpdate(filter, { $set: update, $inc: { resultVersion: 1 } }, { new: true, runValidators: true, session }) : MatchModel.findOneAndUpdate(filter, { $set: update, $inc: { resultVersion: 1 } }, { new: true, runValidators: true });
    const updated = await query.lean();
    if (!updated) throw new AppError(409, 'RESULT_VERSION_CONFLICT');
    return { updated, official };
  }

  async record(userId: string, matchId: string, input: ResultCommand & { expectedResultVersion?: number }) {
    const { match, tournament } = await this.context(userId, matchId);
    const correctionRequested = Boolean(match.result?.status === 'CONFIRMED' || match.result?.status === 'CORRECTED' || match.status === 'FINISHED');
    const resultPolicy = evaluateLifecycleOperation(correctionRequested ? 'canCorrectResult' : 'canRegisterResult', { tournamentStatus: tournament.status, match, correctionReason: input.correctionReason });
    if (!resultPolicy.allowed) throw new AppError(correctionRequested ? 422 : 409, resultPolicy.message);
    const expected = input.expectedResultVersion === undefined ? Number(match.resultVersion || 0) : input.expectedResultVersion;
    if (expected !== Number(match.resultVersion || 0)) throw new AppError(409, 'RESULT_VERSION_CONFLICT');
    const correction = Boolean(match.result?.status === 'CONFIRMED' || match.result?.status === 'CORRECTED' || match.status === 'FINISHED');
    if (correction && !input.correctionReason?.trim()) throw new AppError(422, 'CORRECTION_REASON_REQUIRED');
    if (correction && input.status !== 'CONFIRMED') throw new AppError(409, 'CORRECTION_REQUIRES_CONFIRMATION');
    const evaluation = evaluateResult({ match, tournament }, input);
    const dependents = correction ? await this.assertCorrectionSafe(match, evaluation.winnerCompetitorKeys) : await this.dependents(match._id);
    const version = expected + 1;
    const session = await mongoose.startSession();
    try {
      try {
        let result: any;
        await session.withTransaction(async () => {
          const changed = await this.updateMatch(match, evaluation, input, userId, version, input.status, session);
          if (input.status === 'CONFIRMED') {
            await this.applyProgression(changed.updated, evaluation.winnerCompetitorKeys, tournament, userId, session);
            await MatchModel.updateOne({ _id: match._id, resultVersion: version }, { $set: { 'result.progressionState': 'APPLIED' } }, { session });
            const refreshed = await MatchModel.findById(match._id).session(session).lean();
            if (!refreshed) throw new AppError(409, 'RESULT_VERSION_CONFLICT');
            changed.updated = refreshed;
            changed.official.progressionState = 'APPLIED';
          }
          await this.audit(tournament._id, match._id, userId, correction ? 'MATCH_RESULT_CORRECTED' : input.status === 'CONFIRMED' ? 'MATCH_RESULT_CONFIRMED' : 'MATCH_RESULT_PROVISIONAL', { result: match.result || null, status: match.status }, { result: changed.official, dependentMatchIds: dependents.map((item: any) => String(item._id)) }, input.correctionReason || null, session);
          result = changed.updated;
        });
        if (input.status === 'CONFIRMED') await this.resolveClassificationDependents(tournament);
        return result;
      } catch (error) {
        if (!transactionUnsupported(error)) throw error;
        const changed = await this.updateMatch(match, evaluation, input, userId, version, input.status === 'CONFIRMED' ? 'PROVISIONAL' : 'PROVISIONAL');
        if (input.status === 'CONFIRMED') {
          await this.applyProgression(changed.updated, evaluation.winnerCompetitorKeys, tournament, userId);
          const finalResult = { ...changed.updated.result, status: correction ? 'CORRECTED' : 'CONFIRMED', progressionState: 'APPLIED', confirmedBy: userId, confirmedAt: new Date() };
          const finalized = await MatchModel.findOneAndUpdate({ _id: match._id, resultVersion: version, ...officialFilter }, { $set: { result: finalResult, status: 'FINISHED', resultConfirmedBy: userId, resultConfirmedAt: new Date() } }, { new: true, runValidators: true }).lean();
          if (!finalized) throw new AppError(409, 'RESULT_RECOVERY_CONFLICT');
          await this.resolveClassificationDependents(tournament);
          await this.audit(tournament._id, match._id, userId, correction ? 'MATCH_RESULT_CORRECTED' : 'MATCH_RESULT_CONFIRMED', { result: match.result || null, status: match.status }, { result: finalResult, dependentMatchIds: dependents.map((item: any) => String(item._id)) }, input.correctionReason || null);
          return finalized;
        }
        await this.audit(tournament._id, match._id, userId, 'MATCH_RESULT_PROVISIONAL', { result: match.result || null }, { result: changed.updated.result }, input.correctionReason || null);
        return changed.updated;
      }
    } finally { await session.endSession(); }
  }
}
