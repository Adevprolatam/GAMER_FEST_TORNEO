import type { Participant } from '../models/participant.model.js';
export type ParticipantListResponse = { success: true; message: string; data: Participant[]; pagination: { page: number; limit: number; total: number; totalPages: number } };
export type ParticipantResponse = { success: true; message: string; data: Participant };
