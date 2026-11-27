import type { Game, GameParticipant, GameTeam } from '../models/game.model.js';
export type GameListResponse = { success: true; message: string; data: Game[]; pagination: { page: number; limit: number; total: number; totalPages: number } };
export type GameDetail = Game & { participants: GameParticipant[]; teams: GameTeam[] };
