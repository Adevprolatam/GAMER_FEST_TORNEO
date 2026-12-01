import { randomUUID } from 'node:crypto';
import { AppError } from '../errors/app.error.js';
import { logger } from '../config/logger.config.js';

type ClientConfig = { baseUrl: string; apiKey?: string };

export type MariaDbGameParticipant = {
  participantId: string;
  userId: string | null;
  registrationId: string;
  name: string | null;
  nickname: string | null;
  email: string | null;
  phone: string | null;
  competitiveId: string | null;
  avatar: string | null;
  status: string;
  paymentStatus: string | null;
  teamId: string | null;
  teamName: string | null;
  captainName: string | null;
  members: string[] | null;
};

export class MariaDbApiClient {
  private readonly baseUrl: string;
  private readonly apiKey?: string;

  constructor(config: ClientConfig) { this.baseUrl = config.baseUrl.replace(/\/+$/, ''); this.apiKey = config.apiKey; }

  private async get<T>(path: string, query: Record<string, unknown> = {}, retry = true): Promise<T> {
    if (!this.apiKey) throw new AppError(503, 'Servicio MariaDB no configurado.');
    const url = new URL(`${this.baseUrl}/${path.replace(/^\/+/, '')}`);
    for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== '') url.searchParams.set(key, Array.isArray(value) ? value.join(',') : String(value));
    const requestId = randomUUID();
    let response: Response;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(8000), headers: { Accept: 'application/json', Authorization: `Bearer ${this.apiKey}`, 'X-Request-Id': requestId } });
    } catch (error) {
      logger.warn({ requestId, path, error: error instanceof Error ? error.message : 'network error' }, '[MARIADB_API] Request failed');
      if (retry) return this.get<T>(path, query, false);
      throw new AppError(503, 'Servicio MariaDB no disponible.');
    }
    const body = await response.json().catch(() => null) as { success?: boolean; message?: string; data?: T } | null;
    if (!response.ok) {
      const transient = response.status === 502 || response.status === 503 || response.status === 504;
      if (retry && transient) return this.get<T>(path, query, false);
      if (response.status === 401) throw new AppError(503, 'El servicio MariaDB rechazó la autenticación interna.');
      if (response.status >= 500) throw new AppError(503, 'El servicio MariaDB no está disponible temporalmente.');
      const normalizedStatus = response.status === 401 || response.status >= 500 ? 503 : response.status;
      throw new AppError(normalizedStatus, body?.message || (normalizedStatus === 503 ? 'Servicio MariaDB no disponible.' : 'Servicio MariaDB rechazó la solicitud.'));
    }
    if (!body?.success) throw new AppError(503, 'Respuesta inválida del servicio MariaDB.');
    if (!body || typeof body.success !== 'boolean' || !Object.prototype.hasOwnProperty.call(body, 'data')) throw new AppError(502, 'Respuesta inválida del servicio MariaDB.');
    return body.data as T;
  }

  healthReady(): Promise<{ status: string }> { return this.get<{ status: string }>('health/ready'); }
  participantCount(query: Record<string, unknown>) { return this.get<{ total: number }>('participants/count', query); }
  participantIds(query: Record<string, unknown>) { return this.get<string[]>('participants/ids', query); }
  participantUsers(ids: string[]) { return this.get<any[]>('participants/users', { ids }); }
  participantRegistrations(ids: string[], query: Record<string, unknown>) { return this.get<any[]>('participants/registrations', { ...query, ids }); }
  publicByGame(gameId: string) { return this.get<any[]>(`participants/public/by-game/${encodeURIComponent(gameId)}`); }
  publicCountsByGames(gameIds: string[]) { return this.get<Array<{ game_id: string; modality: string; total: number }>>('participants/public/counts', { ids: gameIds }); }
  publicTeamsByGame(gameId: string) { return this.get<any[]>(`participants/public/teams/${encodeURIComponent(gameId)}`); }
  publicParticipantsByGame(gameId: string, query: Record<string, unknown>) { return this.get<{ rows: any[]; total: number }>(`participants/public/${encodeURIComponent(gameId)}`, query); }
  gamesList(query: Record<string, unknown>) { return this.get<{ rows: any[]; total: number }>('games', query); }
  gameCandidates(identifier: string) { return this.get<any[]>(`games/candidates/${encodeURIComponent(identifier)}`); }
  gameParticipants(gameId: string, query: Record<string, unknown>) { return this.get<{ rows: MariaDbGameParticipant[]; total: number }>(`games/${encodeURIComponent(gameId)}/participants`, query); }
  gameTeams(gameId: string) { return this.get<any[]>(`games/${encodeURIComponent(gameId)}/teams`); }
  gameStats(gameId: string) { return this.get<any>(`games/${encodeURIComponent(gameId)}/stats`); }
}
