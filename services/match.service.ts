import { MatchModel } from '../models/match.model.js';
import { CatalogGameModel } from '../models/catalog-game.model.js';
import { TournamentModel } from '../models/tournament.model.js';
import { AppError } from '../errors/app.error.js';
import { StandingsEngine } from './competitive/standings.service.js';
import { isPublicCompetition } from './competitive/public-status.service.js';

const official = { $or: [{ publicationState: 'OFFICIAL' }, { publicationState: { $exists: false } }] };

const dependencyLabel = (source: any, sourceMatch?: any) => {
  if (!source || !['MATCH_WINNER', 'MATCH_LOSER'].includes(String(source.type))) return null;
  const kind = source.type === 'MATCH_LOSER' ? 'Perdedor' : 'Ganador';
  const number = sourceMatch?.number ? String(sourceMatch.number).padStart(2, '0') : null;
  return `${kind} de ${number ? `Partida ${number}` : 'partida anterior'}`;
};

const publicCompetitorName = (competitor: any, sourceMatches: Map<string, any>) => {
  if (competitor?.displayName && competitor.displayName !== 'Por determinar') return competitor.displayName;
  const source = competitor?.source;
  return dependencyLabel(source, sourceMatches.get(String(source?.nodeId || ''))) || competitor?.displayName || 'Participante pendiente';
};

export const publicMatchView = (match: any, sourceMatches: Map<string, any>) => {
  const competitors = Array.isArray(match.competitors)
    ? match.competitors.map((competitor: any) => ({ ...competitor, displayName: publicCompetitorName(competitor, sourceMatches) }))
    : [];
  const nameFor = (slot: number, fallback: any) => publicCompetitorName(competitors[slot] || fallback, sourceMatches);
  return {
    ...match,
    competitors,
    sideA: match.sideA ? { ...match.sideA, name: nameFor(0, match.sideA) } : match.sideA,
    sideB: match.sideB ? { ...match.sideB, name: nameFor(1, match.sideB) } : match.sideB,
  };
};

export class MatchService {
  private readonly standings = new StandingsEngine();
  private filter(gameSlug: string, competitionId?: string) {
    return { gameSlug, public: true, $and: [official], ...(competitionId ? { tournamentId: competitionId } : {}) };
  }

  private async publicCompetitionIds(gameSlug: string, competitionId?: string) {
    const game = await CatalogGameModel.findOne({ slug: gameSlug, active: true, published: true }).select('_id').lean();
    if (!game) return [];
    const filter: any = { gameId: game._id };
    if (competitionId) filter._id = competitionId;
    const tournaments = await TournamentModel.find(filter).select('_id status archivedAt publicationState').lean();
    return tournaments.filter(isPublicCompetition).map((tournament: any) => String(tournament._id));
  }

  async listByGame(gameSlug: string, competitionId?: string) {
    const tournamentIds = await this.publicCompetitionIds(gameSlug, competitionId);
    if (!tournamentIds.length) return [];
    const rows = await MatchModel.find({ ...this.filter(gameSlug), tournamentId: { $in: tournamentIds } }).select('-resultConfirmedBy -resultCorrectionReason -result.confirmedBy -result.recordedBy -result.correctionReason -judgeId -roomId -scheduleVersion').sort({ startsAt: 1, roundIndex: 1, number: 1, createdAt: 1 }).lean();
    const sourceMatches = new Map(rows.filter((row: any) => row.sourceNodeId).map((row: any) => [String(row.sourceNodeId), row]));
    return rows.map((row: any) => publicMatchView(row, sourceMatches));
  }

  async standingsByGame(gameSlug: string, competitionId?: string) {
    if (!competitionId || !(await this.publicCompetitionIds(gameSlug, competitionId)).length) return [];
    return this.standings.byTournament(competitionId);
  }

  async list() { return MatchModel.find().sort({ createdAt: -1 }).lean(); }
  async get(id: string) { const match = await MatchModel.findById(id).lean(); if (!match) throw new AppError(404, 'Enfrentamiento no encontrado'); return match; }
  async create(input: any) { return MatchModel.create(input); }
}
