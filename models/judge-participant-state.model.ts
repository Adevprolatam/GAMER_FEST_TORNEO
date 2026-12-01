import { Schema, model } from 'mongoose';

const JudgeParticipantStateSchema = new Schema({
  tournamentId: { type: Schema.Types.ObjectId, ref: 'GamerFestTournament', default: null, index: true },
  gameId: { type: Schema.Types.ObjectId, ref: 'GamerFestCatalogGame', required: true, index: true },
  participantId: { type: String, required: true, trim: true },
  competitorKey: { type: String, default: null, trim: true },
  participantType: { type: String, enum: ['INDIVIDUAL', 'TEAM'], default: null },
  attendance: { type: String, enum: ['PENDING', 'PRESENT', 'ABSENT'], default: 'PENDING' },
  eligibility: { type: String, enum: ['PENDING', 'ELIGIBLE', 'REVIEW', 'INELIGIBLE'], default: 'PENDING' },
  competitiveStatus: { type: String, enum: ['ELIGIBLE', 'IN_COMPETITION', 'QUALIFIED', 'FINALIST', 'CHAMPION', 'ELIMINATED', 'DISQUALIFIED', 'WITHDRAWN'], default: 'ELIGIBLE' },
  reason: { type: String, default: '', maxlength: 1000 },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'GamerFestUser', required: true },
}, { timestamps: true, versionKey: false, collection: 'judge_participant_states' });

JudgeParticipantStateSchema.index({ gameId: 1, participantId: 1 }, { unique: true });
JudgeParticipantStateSchema.index({ tournamentId: 1, competitorKey: 1 }, { unique: true, sparse: true });
export const JudgeParticipantStateModel = model('GamerFestJudgeParticipantState', JudgeParticipantStateSchema, 'judge_participant_states');
