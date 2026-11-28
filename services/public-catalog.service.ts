import { CatalogGameModel } from '../models/catalog-game.model.js';
import { CategoryModel } from '../models/category.model.js';
import { TournamentModel } from '../models/tournament.model.js';
import { TournamentStatus } from '../enums/tournament.enum.js';
import { JudgeAssignmentModel } from '../models/judge-assignment.model.js';
import { AppError } from '../errors/app.error.js';
import type { ParticipantRepository } from '../repositories/participant.repository.js';

const publicTournament = (tournament: any) => ({
  id: String(tournament._id),
  name: tournament.name,
  slug: tournament.slug,
  edition: tournament.edition ?? null,
  modality: tournament.modality,
  status: tournament.status,
  tournamentFormat: tournament.tournamentFormat ?? null,
  scoringEngine: tournament.scoringEngine ?? null,
  scoringSystem: tournament.scoringSystem,
  maxParticipants: tournament.maxParticipants ?? null,
  registrationStartsAt: tournament.registrationStartsAt ?? null,
  registrationEndsAt: tournament.registrationEndsAt ?? null,
  startsAt: tournament.startsAt ?? null,
  rules: tournament.rules || null,
  judge: tournament.publicLeadJudge ? { name: `${tournament.publicLeadJudge.firstName ?? ''} ${tournament.publicLeadJudge.lastName ?? ''}`.trim(), avatarUrl: tournament.publicLeadJudge.profileImage?.url ?? null } : null,
});

const publicGame = (game: any, tournaments: any[] = [], enrollment = { individual: 0, team: 0 }) => ({
  id: String(game._id),
  name: game.content?.displayName ?? game.source.name,
  slug: game.slug,
  category: game.categoryId ? { name: game.categoryId.name, slug: game.categoryId.slug } : null,
  description: game.content?.description ?? game.source.description,
  supportedModalities: game.supportedModalities,
  media: {
    cover: game.content?.cover?.url ?? game.source.images?.cover?.url ?? null,
    banner: game.content?.banner?.url ?? game.source.images?.banner?.url ?? null,
    logo: game.content?.logo?.url ?? game.source.images?.logo?.url ?? null,
    gallery: (game.content?.gallery ?? []).map((item: any) => item.url),
    trailerUrl: game.content?.trailerUrl ?? null,
  },
  registration: { cost: game.source.registrationCost, deadline: game.source.registrationDeadline, maxParticipants: game.source.maxParticipants },
  featured: game.featured,
  enrollment,
  competitions: tournaments.map(publicTournament),
});

export class PublicCatalogService {
  constructor(private readonly participants?: ParticipantRepository) {}

  private readonly cacheTtlMs = 15_000;
  private readonly gamesCache = new Map<string, { expiresAt: number; value: any[] }>();
  private readonly teamsCache = new Map<string, { expiresAt: number; value: any[] }>();
  private categoriesCache?: { expiresAt: number; value: any[] };

  private filter() { return { active: true, published: true }; }

  private async tournamentsByGameIds(gameIds: any[]) {
    if (!gameIds.length) return new Map<string, any[]>();
    const rows = await TournamentModel.find({ gameId: { $in: gameIds } }).sort({ startsAt: 1, createdAt: -1 }).lean();
    const assignments = await JudgeAssignmentModel.find({ tournamentId: { $in: rows.map((row: any) => row._id) } }).select('tournamentId leadJudgeId').populate({ path: 'leadJudgeId', select: 'firstName lastName profileImage' }).lean();
    const assignmentByTournament = new Map(assignments.map((assignment: any) => [String(assignment.tournamentId), assignment]));
    const publicRows = (rows as any[]).filter((row) => row.status !== TournamentStatus.DRAFT || assignmentByTournament.has(String(row._id)));
    for (const row of publicRows) { const assignment = assignmentByTournament.get(String(row._id)); row.publicLeadJudge = assignment?.leadJudgeId ?? null; }
    const grouped = new Map<string, any[]>();
    for (const row of publicRows) {
      const key = String(row.gameId);
      grouped.set(key, [...(grouped.get(key) ?? []), row]);
    }
    return grouped;
  }

  async categories() {
    if (this.categoriesCache && this.categoriesCache.expiresAt > Date.now()) return this.categoriesCache.value;
    const rows = await CategoryModel.find({ active: true }).sort({ displayOrder: 1, name: 1 }).select('name slug description image').lean();
    const value = rows.map((item: any) => ({ id: String(item._id), name: item.name, slug: item.slug, description: item.description, image: item.image?.url ?? null }));
    this.categoriesCache = { expiresAt: Date.now() + this.cacheTtlMs, value };
    return value;
  }

  async category(slug: string) {
    const category = await CategoryModel.findOne({ slug, active: true }).select('name slug description image').lean();
    if (!category) return null;
    const games = await CatalogGameModel.find({ ...this.filter(), categoryId: category._id }).populate('categoryId', 'name slug').sort({ displayOrder: 1 }).lean();
    const tournaments = await this.tournamentsByGameIds(games.map((game: any) => game._id));
    const enrollment = this.participants ? await this.participants.publicCountsByGames(games.map((game: any) => String(game.externalId))) : new Map();
    return { id: String(category._id), name: category.name, slug: category.slug, description: category.description, image: (category as any).image?.url ?? null, games: games.map((game: any) => publicGame(game, tournaments.get(String(game._id)) ?? [], enrollment.get(String(game.externalId)) ?? { individual: 0, team: 0 })) };
  }

  async games(featured?: boolean) {
    const cacheKey = featured ? 'featured' : 'all';
    const cached = this.gamesCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    const filter: any = this.filter();
    if (featured !== undefined) filter.featured = featured;
    const rows = await CatalogGameModel.find(filter).populate('categoryId', 'name slug').sort({ displayOrder: 1, 'source.name': 1 }).lean();
    const [tournaments, enrollment] = await Promise.all([
      this.tournamentsByGameIds(rows.map((game: any) => game._id)),
      this.participants ? this.participants.publicCountsByGames(rows.map((game: any) => String(game.externalId))) : Promise.resolve(new Map()),
    ]);
    const value = rows.map((game: any) => publicGame(game, tournaments.get(String(game._id)) ?? [], enrollment.get(String(game.externalId)) ?? { individual: 0, team: 0 }));
    this.gamesCache.set(cacheKey, { expiresAt: Date.now() + this.cacheTtlMs, value });
    return value;
  }

  async game(slug: string) {
    const game: any = await CatalogGameModel.findOne({ ...this.filter(), slug }).populate('categoryId', 'name slug').lean();
    if (!game) return null;
    const tournaments = await this.tournamentsByGameIds([game._id]);
    const enrollment = this.participants ? (await this.participants.publicCountsByGames([String(game.externalId)])).get(String(game.externalId)) : undefined;
    const data = publicGame(game, tournaments.get(String(game._id)) ?? [], enrollment ?? { individual: 0, team: 0 });
    const names = this.participants && game.externalId ? await this.participants.publicByGame(game.externalId) : [];
    return { ...data, participants: { count: names.length, data: names.map((item: any) => ({ name: item.name })) } };
  }

  async teams(slug: string) {
    const cached = this.teamsCache.get(slug);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    const game: any = await CatalogGameModel.findOne({ ...this.filter(), slug }).lean();
    if (!game) return null;
    if (!game.supportedModalities.includes('TEAM')) throw new AppError(400, 'Este juego no está habilitado en modalidad grupal.');
    const rows = this.participants ? await this.participants.publicTeamsByGame(String(game.externalId)) : [];
    const value = rows.map((row: any) => {
      let members: string[] = [];
      if (typeof row.miembros === 'string' && row.miembros.trim().startsWith('[')) {
        try {
          const parsed = JSON.parse(row.miembros);
          if (Array.isArray(parsed)) members = parsed.filter((member) => typeof member === 'string');
        } catch { members = []; }
      }
      const captain = row.captain_name ?? null;
      const captainIncluded = Boolean(captain && members.some((member) => member.trim().toLocaleLowerCase() === String(captain).trim().toLocaleLowerCase()));
      return { name: row.team_name, captain, members, totalMembers: members.length + (captain && !captainIncluded ? 1 : 0), status: row.status, eligible: true };
    });
    this.teamsCache.set(slug, { expiresAt: Date.now() + this.cacheTtlMs, value });
    return value;
  }

  async individualParticipants(slug: string, page: number, limit: number, search?: string) {
    const game: any = await CatalogGameModel.findOne({ ...this.filter(), slug }).lean();
    if (!game) return null;
    if (!game.supportedModalities.includes('INDIVIDUAL')) throw new AppError(400, 'Este juego no está habilitado en modalidad individual.');
    const result = this.participants ? await this.participants.publicParticipantsByGame(String(game.externalId), page, limit, search) : { rows: [], total: 0 };
    return { data: result.rows.map((row: any) => ({ name: row.name, status: 'habilitado', eligible: true })), pagination: { page, limit, total: result.total, totalPages: Math.ceil(result.total / limit) } };
  }
}
