import { Schema, model } from 'mongoose';

const CompetitionQuotaSchema = new Schema({
  gameId: { type: Schema.Types.ObjectId, ref: 'GamerFestCatalogGame', required: true },
  edition: { type: String, required: true, trim: true },
  activeCount: { type: Number, required: true, min: 0, default: 0 },
}, { timestamps: true, versionKey: false, collection: 'competition_quotas' });

CompetitionQuotaSchema.index({ gameId: 1, edition: 1 }, { unique: true });

export const CompetitionQuotaModel = model('GamerFestCompetitionQuota', CompetitionQuotaSchema, 'competition_quotas');
