import { Schema, model } from 'mongoose';

export const BUILDING_STATUSES = ['ENABLED', 'DISABLED', 'MAINTENANCE'] as const;

const BuildingSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  code: { type: String, required: true, trim: true, uppercase: true, maxlength: 30, unique: true, index: true },
  description: { type: String, default: null, maxlength: 1000 },
  location: { type: String, default: null, maxlength: 300 },
  operationalStatus: { type: String, enum: BUILDING_STATUSES, default: 'ENABLED', index: true },
}, { timestamps: true, versionKey: false, collection: 'buildings' });

export const BuildingModel = model('GamerFestBuilding', BuildingSchema, 'buildings');
