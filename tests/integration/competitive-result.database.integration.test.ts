import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import { CompetitiveResultService } from '../../services/competitive/competitive-result.service.js';
import { TournamentModel } from '../../models/tournament.model.js';
import { JudgeAssignmentModel } from '../../models/judge-assignment.model.js';
import { MatchModel } from '../../models/match.model.js';
import { JudgeParticipantStateModel } from '../../models/judge-participant-state.model.js';
import { CompetitionAuditModel } from '../../models/competition-audit.model.js';

const enabled = Boolean(process.env.MONGODB_TEST_URI && process.env.MONGODB_TEST_DATABASE);

describe.skipIf(!enabled)('competitive result database integration', () => {
  it('persists one official result and rejects a concurrent stale version', async () => {
    const uri = process.env.MONGODB_TEST_URI!;
    const database = process.env.MONGODB_TEST_DATABASE!;
    await mongoose.connect(uri, { dbName: database });
    const tournamentId = new mongoose.Types.ObjectId();
    const judgeId = new mongoose.Types.ObjectId();
    const gameId = new mongoose.Types.ObjectId();
    try {
      await TournamentModel.create({ _id: tournamentId, name: 'TEST_ONLY', slug: `test-${tournamentId}`, gameId, modality: 'INDIVIDUAL', tournamentFormat: 'SINGLE_ELIMINATION', scoringEngine: 'GAME_WINS', scoringSystem: 'SINGLE_ELIMINATION', createdBy: judgeId, updatedBy: judgeId, competitiveConfiguration: { schemaVersion: 1, participant: { kind: 'INDIVIDUAL', capacityUnit: 'COMPETITOR' }, team: null, format: { kind: 'SINGLE_ELIMINATION', legs: 1 }, defaults: { match: { competitorsPerMatch: 2, seriesFormat: 'BO1', winsRequired: 1, scoringUnit: 'GAME' }, scoring: { mode: 'GAME_WINS', allowDraw: false, points: { win: 3, draw: 1, loss: 0 } }, classification: { tieBreakers: ['POINTS'] } }, phases: [{ id: 'main', kind: 'BRACKET', order: 1, rounds: [] }] } });
      await JudgeAssignmentModel.create({ tournamentId, judgeIds: [judgeId], leadJudgeId: judgeId, status: 'ASSIGNED', createdBy: judgeId, updatedBy: judgeId });
      const match = await MatchModel.create({ tournamentId, gameSlug: 'test-only', phase: 'BRACKET', phaseId: 'main', round: 'Final', number: 1, format: 'BO1', series: { format: 'BO1', winsRequired: 1, scoringUnit: 'GAME' }, publicationState: 'OFFICIAL', public: true, competitors: [{ slot: 0, competitorKey: 'INDIVIDUAL:1', displayName: 'A', participantId: '1', source: { type: 'PARTICIPANT' } }, { slot: 1, competitorKey: 'INDIVIDUAL:2', displayName: 'B', participantId: '2', source: { type: 'PARTICIPANT' } }], sideA: { name: 'A', participantId: '1' }, sideB: { name: 'B', participantId: '2' } });
      const service = new CompetitiveResultService();
      const [first, second] = await Promise.allSettled([service.record(String(judgeId), String(match._id), { expectedResultVersion: 0, status: 'CONFIRMED', scoreA: 1, scoreB: 0 }), service.record(String(judgeId), String(match._id), { expectedResultVersion: 0, status: 'CONFIRMED', scoreA: 0, scoreB: 1 })]);
      expect([first.status, second.status].filter((status) => status === 'fulfilled')).toHaveLength(1);
      expect([first.status, second.status].filter((status) => status === 'rejected')).toHaveLength(1);
      const stored: any = await MatchModel.findById(match._id).lean();
      expect(stored.result.status).toBe('CONFIRMED');
      expect(stored.result.progressionState).toBe('APPLIED');
      expect(stored.resultVersion).toBe(1);
    } finally {
      await CompetitionAuditModel.deleteMany({ tournamentId });
      await JudgeParticipantStateModel.deleteMany({ tournamentId });
      await MatchModel.deleteMany({ tournamentId });
      await JudgeAssignmentModel.deleteMany({ tournamentId });
      await TournamentModel.deleteOne({ _id: tournamentId });
      await mongoose.disconnect();
    }
  }, 30000);
});
