import { describe, expect, it, vi } from 'vitest';
import { CompetitionQuotaModel } from '../models/competition-quota.model.js';
import { JudgeAssignmentModel } from '../models/judge-assignment.model.js';
import { TournamentModel } from '../models/tournament.model.js';
import { JudgeDashboardService, normalizeCompetitionLogistics } from './judge-dashboard.service.js';

describe('judge competition quota', () => {
  it('keeps virtual platform data but removes free-text physical location', () => {
    expect(normalizeCompetitionLogistics({ location: 'Aula 401', platform: 'Discord', notes: 'Turno 1' })).toEqual({ platform: 'Discord', notes: 'Turno 1' });
  });

  it('reconciles a stale counter before reserving a slot', async () => {
    const service = new JudgeDashboardService();
    const gameId = '6b07053450d39c8e3a9d082f';
    const edition = 'GAMERFEST_2026';
    const countDocuments = vi.spyOn(TournamentModel, 'countDocuments').mockResolvedValue(1 as never);
    const updateOne = vi.spyOn(CompetitionQuotaModel, 'updateOne').mockResolvedValue({ acknowledged: true } as never);
    const findOneAndUpdate = vi.spyOn(CompetitionQuotaModel, 'findOneAndUpdate').mockReturnValue({
      lean: vi.fn().mockResolvedValue({ activeCount: 2 }),
    } as never);

    await (service as any).reserveCompetitionQuota(gameId, edition, 2);

    expect(countDocuments).toHaveBeenCalledWith({ gameId, edition, status: { $nin: ['FINISHED', 'CANCELLED'] } });
    expect(updateOne).toHaveBeenCalledWith(
      { gameId, edition },
      { $set: { activeCount: 1 }, $setOnInsert: { gameId, edition } },
      { upsert: true },
    );
    expect(findOneAndUpdate).toHaveBeenCalledWith(
      { gameId, edition, activeCount: { $lt: 2 } },
      { $inc: { activeCount: 1 } },
      { new: true },
    );

    vi.restoreAllMocks();
  });

  it('persists the creating judge assignment so the new competition remains visible after reload', async () => {
    const service = new JudgeDashboardService();
    const userId = '6b0b4ac5976203f42df067ea';
    const game = {
      _id: '6b070bc87b996c4a07485be1',
      externalId: '8',
      supportedModalities: ['INDIVIDUAL'],
      source: { name: 'Fortnite', maxParticipants: 100 },
      content: {},
      sync: {},
    };
    const tournament = {
      _id: '6b102884aa2a6569dcaa1b83',
      toObject: () => ({
        _id: '6b102884aa2a6569dcaa1b83',
        name: 'Fortnite Battle Royal',
        edition: 'GAMERFEST_2026',
        status: 'DRAFT',
        publicationState: 'DRAFT',
        modality: 'INDIVIDUAL',
        gameId: game,
        capacity: { policy: 'INHERIT_EXTERNAL', effectiveLimit: 100 },
      }),
    };

    vi.spyOn(service as any, 'assignedGame').mockResolvedValue({ game });
    vi.spyOn(service as any, 'competitionCapacity').mockReturnValue({ policy: 'INHERIT_EXTERNAL', externalLimit: 100, externalUnit: 'COMPETITOR', externalSyncedAt: null, customLimit: null, effectiveLimit: 100 });
    vi.spyOn(service as any, 'competitiveConfiguration').mockReturnValue({ schemaVersion: 1 });
    vi.spyOn(service as any, 'competitionLimit').mockResolvedValue(2);
    vi.spyOn(service as any, 'reserveCompetitionQuota').mockResolvedValue(true);
    vi.spyOn(service as any, 'releaseCompetitionQuota').mockResolvedValue(0);
    vi.spyOn(service as any, 'audit').mockResolvedValue(undefined);
    vi.spyOn(TournamentModel, 'create').mockResolvedValue(tournament as never);
    const createAssignment = vi.spyOn(JudgeAssignmentModel, 'create').mockResolvedValue([] as never);

    await service.createCompetition(userId, String(game._id), {
      name: 'Fortnite Battle Royal',
      modality: 'INDIVIDUAL',
      eventMode: 'VIRTUAL',
      competitionType: 'BATTLE_ROYALE',
      tournamentFormat: 'BATTLE_ROYALE',
      scoringEngine: 'BATTLE_ROYALE_POINTS',
      scoringSystem: 'POINTS',
      competitiveConfig: {},
    });

    expect(createAssignment).toHaveBeenCalledWith(expect.objectContaining({
      tournamentId: tournament._id,
      judgeIds: [userId],
      leadJudgeId: userId,
      status: 'ASSIGNED',
      createdBy: userId,
      updatedBy: userId,
    }));

    vi.restoreAllMocks();
  });
});
