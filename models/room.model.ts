import { Schema, model } from 'mongoose';
import { BUILDING_STATUSES } from './building.model.js';

const RoomSchema = new Schema({
  buildingId: { type: Schema.Types.ObjectId, ref: 'GamerFestBuilding', required: true, index: true },
  code: { type: String, required: true, trim: true, uppercase: true, maxlength: 40, unique: true, index: true },
  name: { type: String, default: null, trim: true, maxlength: 120 },
  floor: { type: Number, default: null, min: 0 },
  capacity: { type: Number, default: null, min: 1 },
  type: { type: String, default: null, trim: true, maxlength: 80 },
  computerCount: { type: Number, default: null, min: 0 },
  internetAvailable: { type: Boolean, default: null },
  projectorAvailable: { type: Boolean, default: null },
  powerOutlets: { type: Number, default: null, min: 0 },
  accessibility: { type: String, default: null, maxlength: 500 },
  notes: { type: String, default: null, maxlength: 2000 },
  operationalStatus: { type: String, enum: BUILDING_STATUSES, default: 'ENABLED', index: true },
}, { timestamps: true, versionKey: false, collection: 'rooms' });

RoomSchema.index({ buildingId: 1, code: 1 }, { unique: true });
export const RoomModel = model('GamerFestRoom', RoomSchema, 'rooms');
