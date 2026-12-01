import { Schema, model } from 'mongoose';

export const RESERVATION_STATUSES = ['PENDING', 'CONFIRMED', 'CANCELLED', 'REJECTED', 'FINISHED'] as const;

const RoomReservationSchema = new Schema({
  roomId: { type: Schema.Types.ObjectId, ref: 'GamerFestRoom', required: true, index: true },
  tournamentId: { type: Schema.Types.ObjectId, ref: 'GamerFestTournament', required: true, index: true },
  matchId: { type: Schema.Types.ObjectId, ref: 'GamerFestMatch', default: null },
  requestedBy: { type: Schema.Types.ObjectId, ref: 'GamerFestUser', required: true, index: true },
  startsAt: { type: Date, required: true, index: true },
  endsAt: { type: Date, required: true },
  status: { type: String, enum: RESERVATION_STATUSES, default: 'PENDING', index: true },
  notes: { type: String, default: null, maxlength: 2000 },
  approvedBy: { type: Schema.Types.ObjectId, ref: 'GamerFestUser', default: null },
}, { timestamps: true, versionKey: false, collection: 'room_reservations' });

RoomReservationSchema.index({ roomId: 1, startsAt: 1, endsAt: 1, status: 1 });
RoomReservationSchema.index({ tournamentId: 1, status: 1 });
export const RoomReservationModel = model('GamerFestRoomReservation', RoomReservationSchema, 'room_reservations');
