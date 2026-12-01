import { Schema, model } from 'mongoose';

const GameConfigurationVersionSchema = new Schema({
  gameId: { type: Schema.Types.ObjectId, ref: 'GamerFestCatalogGame', required: true, index: true },
  version: { type: Number, required: true },
  competitiveConfig: { type: Schema.Types.Mixed, required: true },
  changedBy: { type: Schema.Types.ObjectId, ref: 'GamerFestUser', required: true },
}, { timestamps: true, versionKey: false, collection: 'game_configuration_versions' });

GameConfigurationVersionSchema.index({ gameId: 1, version: 1 }, { unique: true });

export const GameConfigurationVersionModel = model('GamerFestGameConfigurationVersion', GameConfigurationVersionSchema, 'game_configuration_versions');
