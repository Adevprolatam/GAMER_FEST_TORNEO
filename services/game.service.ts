import { AppError } from '../errors/app.error.js';
import type { Game, GameParticipant, GameTeam } from '../models/game.model.js';
import { GameRepository } from '../repositories/game.repository.js';
import type { GameParticipantQuery, GameQuery } from '../validators/game.validator.js';

const slugify = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const id = (value: bigint | number | string) => String(value);

export class GameService {
  constructor(private readonly repo: GameRepository) {}

  async list(query: GameQuery) {
    const result = await this.repo.list(query);
    return { data: result.rows.map((row: any) => this.game(row)), pagination: { page: query.page, limit: query.limit, total: result.total, totalPages: Math.ceil(result.total / query.limit) } };
  }

  async resolve(identifier: string) {
    const candidates = await this.repo.findCandidates(identifier);
    const matches = /^\d+$/.test(identifier) ? candidates : candidates.filter((row: any) => slugify(row.nombre) === slugify(identifier));
    if (!matches.length) throw new AppError(404, 'Juego no encontrado');
    if (matches.length > 1) throw new AppError(409, 'El identificador del juego es ambiguo');
    return matches[0];
  }

  async detail(identifier: string) {
    const game = await this.resolve(identifier);
    const [participants, teams] = await Promise.all([this.participants(String(game.id), { page: 1, limit: 100, sortBy: 'name', sortOrder: 'asc' }), this.teamData(String(game.id))]);
    return { ...this.game(game), totalParticipants: participants.pagination.total, totalTeams: teams.length, participants: participants.data, teams };
  }

  async participants(identifier: string, query: GameParticipantQuery) {
    const game = await this.resolve(identifier);
    if (game.modalidad !== 'individual') throw new AppError(400, 'Este juego no está habilitado en modalidad individual.');
    const result = await this.repo.participants(String(game.id), query);
    const data = result.rows.map((row: any): GameParticipant => ({
      id: id(row.userId ?? row.user_id ?? row.participantId),
      registrationId: id(row.registrationId ?? row.registration_id),
      name: row.name,
      status: row.status,
      paymentStatus: row.paymentStatus ?? row.payment_status,
      eligible: true,
    }));
    return { data, pagination: { page: query.page, limit: query.limit, total: result.total, totalPages: Math.ceil(result.total / query.limit) } };
  }

  async teamData(gameId: string): Promise<GameTeam[]> {
    const rows = await this.repo.teams(gameId);
    return rows.map((row: any) => {
      let members: string[] | null = null;
      if (typeof row.miembros === 'string' && row.miembros.trim().startsWith('[')) {
        try {
          const parsed = JSON.parse(row.miembros);
          if (Array.isArray(parsed) && parsed.every((item) => typeof item === 'string')) members = parsed;
        } catch { members = null; }
      }
      return { id: id(row.team_id), registrationId: id(row.registration_id), name: row.team_name, captain: row.captain_name ? { id: id(row.user_id), name: row.captain_name } : null, members, totalMembers: members?.length ?? null, status: row.status, paymentStatus: row.payment_status, eligible: true };
    });
  }

  async teams(identifier: string) {
    const game = await this.resolve(identifier);
    if (game.modalidad !== 'grupo') throw new AppError(400, 'Este juego no está habilitado en modalidad grupal.');
    return this.teamData(String(game.id));
  }

  async stats(identifier: string) {
    const game = await this.resolve(identifier);
    const row: any = await this.repo.stats(String(game.id));
    return { totalIndividualRegistrations: Number(row.total_individual), totalGroupRegistrations: Number(row.total_group), totalVerifiedPayments: Number(row.total_verified), totalPendingPayments: Number(row.total_pending), totalCancelledRegistrations: Number(row.total_cancelled), totalEligibleParticipants: Number(row.total_eligible_participants), totalEligibleTeams: Number(row.total_eligible_teams), totalTeamMembers: null };
  }

  private game(row: any): Game {
    return { id: id(row.id), name: row.nombre, slug: slugify(row.nombre), genre: row.genero, modality: row.modalidad, maxParticipants: row.max_participantes == null ? null : Number(row.max_participantes), active: Boolean(row.active), registrationCost: Number(row.costo_inscripcion), registrationDeadline: String(row.fecha_limite_inscripcion), totalParticipants: Number(row.total_participants ?? 0), totalTeams: Number(row.total_teams ?? 0) };
  }
}
