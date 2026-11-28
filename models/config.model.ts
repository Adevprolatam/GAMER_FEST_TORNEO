import { Schema, model, type InferSchemaType } from 'mongoose';

const ConfigSchema = new Schema({
  key: { type: String, required: true, unique: true, trim: true, index: true },
  value: { type: String, required: true, select: false },
  description: { type: String, required: true, trim: true },
  category: { type: String, required: true, trim: true, index: true },
  isActive: { type: Boolean, default: true, index: true },
  isSensitive: { type: Boolean, default: false },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'GamerFestUser', default: null },
}, { collection: 'config', timestamps: true, versionKey: false });

export type ConfigDocument = InferSchemaType<typeof ConfigSchema>;
export const ConfigModel = model('GamerFestConfig', ConfigSchema);

