import type { GameParticipantQuery, GameQuery } from '../validators/game.validator.js';
import { mariaDbApi } from '../config/mariadb-api.config.js';
import type { MariaDbApiClient } from './mariadb-api.client.js';

export class GameRepository {
  constructor(private readonly client: MariaDbApiClient = mariaDbApi) {}
  list(query: GameQuery) { return this.client.gamesList(query); }
  findCandidates(identifier: string) { return this.client.gameCandidates(identifier); }
  participants(gameId: string, query: GameParticipantQuery) { return this.client.gameParticipants(gameId, query); }
  teams(gameId: string) { return this.client.gameTeams(gameId); }
  stats(gameId: string) { return this.client.gameStats(gameId); }
}
