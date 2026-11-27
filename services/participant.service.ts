import { AppError } from '../errors/app.error.js';
import type { Participant } from '../models/participant.model.js';
import type { ParticipantQuery } from '../validators/participant.validator.js';
import { ParticipantRepository } from '../repositories/participant.repository.js';
const eligible = (status: string, payment: string) => payment === 'verificado' && (status === 'inscrito' || status === 'asistido');
const id = (value: bigint | number | string) => String(value);
export class ParticipantService {
  constructor(private readonly repository: ParticipantRepository) {}
  async list(query: ParticipantQuery) { const [total, ids] = await Promise.all([this.repository.count(query), this.repository.ids(query)]); const [users, rows] = await Promise.all([this.repository.findUsers(ids), this.repository.registrations(ids, query)]); const data = this.map(users, rows); return { data, pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } }; }
  async get(participantId: bigint) { const result = await this.list({ page: 1, limit: 100, search: undefined, gameId: undefined, paymentStatus: undefined, registrationStatus: undefined, modality: undefined }); const participant = result.data.find((item) => item.id === id(participantId)); if (!participant) throw new AppError(404, 'Participante no encontrado'); return participant; }
  private map(users: any[], rows: any[]): Participant[] { return users.map((user) => ({ id: id(user.id), name: user.name, registrations: rows.filter((row) => id(row.participant_id) === id(user.id)).map((row) => ({ id: id(row.registration_id), game: { id: id(row.game_id), name: row.game_name, genre: row.genre, modality: row.modality, maxParticipants: null }, modality: row.modality, status: row.status, paymentStatus: row.payment_status, eligible: eligible(row.status, row.payment_status), ...(row.team_id == null ? {} : { team: { id: id(row.team_id), name: row.team_name } }) })) })); }
}
