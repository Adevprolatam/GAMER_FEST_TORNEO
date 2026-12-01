import { MatchModel } from '../models/match.model.js';
import { AppError } from '../errors/app.error.js';
import { StandingsEngine } from './competitive/standings.service.js';

const official = { $or: [{ publicationState: 'OFFICIAL' }, { publicationState: { $exists: false } }] };

export class MatchService {
  private readonly standings = new StandingsEngine();
  private filter(gameSlug: string, competitionId?: string) {
    return { gameSlug, public: true, $and: [official], ...(competitionId ? { tournamentId: competitionId } : {}) };
  }

  async listByGame(gameSlug: string, competitionId?: string) {
    return MatchModel.find(this.filter(gameSlug, competitionId)).select('-resultConfirmedBy -resultCorrectionReason -result.confirmedBy -result.recordedBy -result.correctionReason -judgeId -roomId -scheduleVersion').sort({ startsAt: 1, number: 1, createdAt: 1 }).lean();
  }

  async standingsByGame(gameSlug: string, competitionId?: string) {
    return competitionId ? this.standings.byTournament(competitionId) : this.standings.byGame(gameSlug);
  }

  async list() { return MatchModel.find().sort({ createdAt: -1 }).lean(); }
  async get(id: string) { const match = await MatchModel.findById(id).lean(); if (!match) throw new AppError(404, 'Enfrentamiento no encontrado'); return match; }
  async create(input: any) { return MatchModel.create(input); }
}
