import mongoose from 'mongoose';
import { AppError } from '../errors/app.error.js';
import { BuildingModel } from '../models/building.model.js';
import { RoomModel } from '../models/room.model.js';
import { RoomReservationModel } from '../models/room-reservation.model.js';
import { TournamentModel } from '../models/tournament.model.js';
import { JudgeAssignmentModel } from '../models/judge-assignment.model.js';

const blockingStatuses = ['PENDING', 'CONFIRMED'];
const roomFields = 'buildingId code name floor capacity type computerCount internetAvailable projectorAvailable powerOutlets accessibility notes operationalStatus';
const reservationView = (item: any) => ({ id: String(item._id), room: item.roomId ? { id: String(item.roomId._id || item.roomId), code: item.roomId.code, name: item.roomId.name, building: item.roomId.buildingId?.name || item.roomId.buildingId?.code || null } : null, tournament: item.tournamentId ? { id: String(item.tournamentId._id || item.tournamentId), name: item.tournamentId.name } : null, matchId: item.matchId ? String(item.matchId) : null, startsAt: item.startsAt, endsAt: item.endsAt, status: item.status, notes: item.notes || null, requestedBy: item.requestedBy ? String(item.requestedBy._id || item.requestedBy) : null, approvedBy: item.approvedBy ? String(item.approvedBy._id || item.approvedBy) : null, createdAt: item.createdAt, updatedAt: item.updatedAt });

export class SpaceService {
  async buildings() { return BuildingModel.find().sort({ code: 1 }).lean(); }

  async rooms(query: any) {
    const filter: any = {};
    if (query.buildingId) filter.buildingId = query.buildingId;
    if (query.status) filter.operationalStatus = query.status;
    if (query.type) filter.type = query.type;
    if (query.minCapacity) filter.capacity = { $gte: query.minCapacity };
    const rooms: any[] = await RoomModel.find(filter).populate('buildingId', 'name code operationalStatus').select(roomFields).sort({ buildingId: 1, code: 1 }).lean();
    if (!query.startsAt || !query.endsAt) return { data: rooms.map((room) => ({ ...room, id: String(room._id), building: room.buildingId, availability: room.operationalStatus === 'ENABLED' && room.buildingId?.operationalStatus === 'ENABLED' ? 'AVAILABLE' : 'UNAVAILABLE' })), interval: null };
    const reservations: any[] = await RoomReservationModel.find({ roomId: { $in: rooms.map((room) => room._id) }, status: { $in: blockingStatuses }, startsAt: { $lt: query.endsAt }, endsAt: { $gt: query.startsAt } }).select('roomId startsAt endsAt status').lean();
    const byRoom = new Map<string, any[]>(); for (const reservation of reservations) { const key = String(reservation.roomId); byRoom.set(key, [...(byRoom.get(key) || []), reservation]); }
    return { data: rooms.map((room) => ({ ...room, id: String(room._id), building: room.buildingId, availability: room.operationalStatus === 'ENABLED' && room.buildingId?.operationalStatus === 'ENABLED' && !byRoom.get(String(room._id))?.length ? 'AVAILABLE' : 'UNAVAILABLE', conflicts: (byRoom.get(String(room._id)) || []).map((item) => ({ startsAt: item.startsAt, endsAt: item.endsAt, status: item.status })) })), interval: { startsAt: query.startsAt, endsAt: query.endsAt } };
  }

  async createBuilding(input: any) { try { const building = await BuildingModel.create({ ...input, code: input.code.toUpperCase() }); return { ...building.toObject(), id: String(building._id) }; } catch (error: any) { if (error?.code === 11000) throw new AppError(409, 'El código del bloque ya existe.'); throw error; } }
  async updateBuilding(id: string, input: any) { try { const building = await BuildingModel.findByIdAndUpdate(id, { $set: { ...input, ...(input.code ? { code: input.code.toUpperCase() } : {}) } }, { new: true, runValidators: true }).lean(); if (!building) throw new AppError(404, 'Bloque no encontrado.'); return { ...building, id: String(building._id) }; } catch (error: any) { if (error?.code === 11000) throw new AppError(409, 'El código del bloque ya existe.'); throw error; } }
  async createRoom(input: any) { if (!await BuildingModel.exists({ _id: input.buildingId })) throw new AppError(404, 'Bloque no encontrado.'); try { const room = await RoomModel.create({ ...input, code: input.code.toUpperCase() }); return { ...room.toObject(), id: String(room._id) }; } catch (error: any) { if (error?.code === 11000) throw new AppError(409, 'El código del aula ya existe.'); throw error; } }
  async updateRoom(id: string, input: any) { if (input.buildingId && !await BuildingModel.exists({ _id: input.buildingId })) throw new AppError(404, 'Bloque no encontrado.'); try { const room = await RoomModel.findByIdAndUpdate(id, { $set: { ...input, ...(input.code ? { code: input.code.toUpperCase() } : {}) } }, { new: true, runValidators: true }).lean(); if (!room) throw new AppError(404, 'Aula no encontrada.'); return { ...room, id: String(room._id) }; } catch (error: any) { if (error?.code === 11000) throw new AppError(409, 'El código del aula ya existe.'); throw error; } }

  private async competitionForUser(userId: string, role: string, tournamentId: string) {
    const tournament: any = await TournamentModel.findById(tournamentId).select('name status gameId maxParticipants').lean();
    if (!tournament) throw new AppError(404, 'Competición no encontrada.');
    if (role === 'JUDGE') { const assignment = await JudgeAssignmentModel.findOne({ tournamentId, judgeIds: userId, status: { $in: ['ASSIGNED', 'INCOMPLETE'] } }).lean(); if (!assignment) throw new AppError(403, 'No tienes autorización para reservar espacios de esta competición.'); }
    return tournament;
  }

  async reservations(userId: string, role: string, query: any = {}) {
    const filter: any = role === 'ADMIN' ? {} : { requestedBy: userId };
    if (query.status) filter.status = query.status;
    const rows = await RoomReservationModel.find(filter).populate({ path: 'roomId', select: roomFields, populate: { path: 'buildingId', select: 'name code' } }).populate('tournamentId', 'name').sort({ startsAt: 1 }).limit(300).lean();
    return rows.map(reservationView);
  }

  async createReservation(userId: string, role: string, input: any) {
    const tournament: any = await this.competitionForUser(userId, role, input.tournamentId);
    const room: any = await RoomModel.findById(input.roomId).populate('buildingId', 'operationalStatus').lean();
    if (!room) throw new AppError(404, 'Aula no encontrada.');
    if (room.operationalStatus !== 'ENABLED' || room.buildingId?.operationalStatus !== 'ENABLED') throw new AppError(409, 'El aula o su bloque no está habilitado.');
    if (room.capacity !== null && tournament.maxParticipants !== null && tournament.maxParticipants !== undefined && room.capacity < tournament.maxParticipants) throw new AppError(422, 'La capacidad registrada del aula es menor al cupo de la competición.');
    const session = await mongoose.startSession(); let created: any;
    try { await session.withTransaction(async () => { const conflict = await RoomReservationModel.findOne({ roomId: room._id, status: { $in: blockingStatuses }, startsAt: { $lt: input.endsAt }, endsAt: { $gt: input.startsAt } }).session(session).lean(); if (conflict) throw new AppError(409, 'El aula no está disponible para el horario seleccionado.'); [created] = await RoomReservationModel.create([{ ...input, requestedBy: userId, status: role === 'ADMIN' ? 'CONFIRMED' : 'PENDING' }], { session }); }); } finally { await session.endSession(); }
    return reservationView(created);
  }

  async changeReservationStatus(userId: string, role: string, id: string, status: string) {
    const reservation: any = await RoomReservationModel.findById(id); if (!reservation) throw new AppError(404, 'Reserva no encontrada.');
    if (role !== 'ADMIN' && (String(reservation.requestedBy) !== userId || status !== 'CANCELLED')) throw new AppError(403, 'No tienes permisos para cambiar esta reserva.');
    if (role === 'ADMIN' && status === 'CONFIRMED') reservation.approvedBy = userId;
    reservation.status = status; await reservation.save(); return reservationView(reservation);
  }
}
