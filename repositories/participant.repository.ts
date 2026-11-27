import type { RegistrationRow } from '../models/registration.model.js';
import type { ParticipantQuery } from '../validators/participant.validator.js';
import { mariaDbApi } from '../config/mariadb-api.config.js';
import type { MariaDbApiClient } from './mariadb-api.client.js';

export class ParticipantRepository {
  constructor(private readonly client: MariaDbApiClient = mariaDbApi) {}
  async count(query: ParticipantQuery): Promise<number> { return Number((await this.client.participantCount(query)).total); }
  async ids(query: ParticipantQuery): Promise<bigint[]> { return (await this.client.participantIds(query)).map((id) => BigInt(id)); }
  async findUsers(ids: bigint[]): Promise<any[]> { return this.client.participantUsers(ids.map(String)); }
  async registrations(ids: bigint[], query: ParticipantQuery): Promise<RegistrationRow[]> { return this.client.participantRegistrations(ids.map(String), { ...query, search: undefined }); }
  async publicByGame(gameId: string): Promise<any[]> { return this.client.publicByGame(gameId); }
  async publicCountsByGames(gameIds: string[]): Promise<Map<string, { individual: number; team: number }>> {
    const counts = new Map<string, { individual: number; team: number }>();
    if (!gameIds.length) return counts;
    for (const row of await this.client.publicCountsByGames(gameIds)) { const current = counts.get(String(row.game_id)) ?? { individual: 0, team: 0 }; current[row.modality === 'team' ? 'team' : 'individual'] = Number(row.total); counts.set(String(row.game_id), current); }
    return counts;
  }
  async publicTeamsByGame(gameId: string): Promise<any[]> { return this.client.publicTeamsByGame(gameId); }
  async publicParticipantsByGame(gameId: string, page: number, limit: number, search?: string): Promise<{ rows: any[]; total: number }> { return this.client.publicParticipantsByGame(gameId, { page, limit, search }); }
}
