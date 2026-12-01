import { Schema, model } from 'mongoose';

const TournamentParticipantSchema = new Schema({
  tournamentId: { type: Schema.Types.ObjectId, ref: 'GamerFestTournament', required: true, index: true },
  gameId: { type: Schema.Types.ObjectId, ref: 'GamerFestCatalogGame', required: true, index: true },
  participantId: { type: String, required: true, trim: true },
  teamId: { type: String, default: null, trim: true },
  competitorKey: { type: String, default: null, trim: true },
  participantType: { type: String, enum: ['INDIVIDUAL', 'TEAM'], default: null },
  external: { source: { type: String, enum: ['MARIADB'], default: 'MARIADB' }, externalGameId: { type: String, default: null }, externalParticipantId: { type: String, default: null }, externalRegistrationId: { type: String, default: null }, externalTeamId: { type: String, default: null }, responsibleExternalUserId: { type: String, default: null } },
  snapshot: { displayName: { type: String, default: '' }, captainName: { type: String, default: null }, memberNames: { type: [String], default: [] } },
  selectionStatus: { type: String, enum: ['SELECTED', 'REMOVED', 'REQUIRES_REVIEW'], default: 'SELECTED' },
  assignedBy: { type: Schema.Types.ObjectId, ref: 'GamerFestUser', required: true },
}, { timestamps: true, versionKey: false, collection: 'tournament_participants' });

TournamentParticipantSchema.index({ tournamentId: 1, participantId: 1 }, { unique: true });
TournamentParticipantSchema.index({ tournamentId: 1, gameId: 1 });
TournamentParticipantSchema.index({ tournamentId: 1, competitorKey: 1 }, { unique: true, sparse: true });

export const TournamentParticipantModel = model('GamerFestTournamentParticipant', TournamentParticipantSchema, 'tournament_participants');
