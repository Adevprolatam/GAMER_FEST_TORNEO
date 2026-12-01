import { describe, expect, it, vi } from 'vitest';
import { CompetitionQuotaModel } from '../models/competition-quota.model.js';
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
});
