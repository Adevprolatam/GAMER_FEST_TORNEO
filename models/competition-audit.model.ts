import { Schema, model } from 'mongoose';

const CompetitionAuditSchema = new Schema({
  tournamentId: { type: Schema.Types.ObjectId, ref: 'GamerFestTournament', required: true, index: true },
  matchId: { type: Schema.Types.ObjectId, ref: 'GamerFestMatch', default: null, index: true },
  actorId: { type: Schema.Types.ObjectId, ref: 'GamerFestUser', required: true, index: true },
  action: { type: String, required: true, trim: true, maxlength: 80, index: true },
  reason: { type: String, default: null, maxlength: 500 },
  before: { type: Schema.Types.Mixed, default: null },
  after: { type: Schema.Types.Mixed, default: null },
}, { timestamps: true, versionKey: false, collection: 'competition_audits' });

CompetitionAuditSchema.index({ tournamentId: 1, createdAt: -1 });

export const CompetitionAuditModel = model('GamerFestCompetitionAudit', CompetitionAuditSchema, 'competition_audits');
