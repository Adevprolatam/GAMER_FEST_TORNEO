import { Schema, model } from 'mongoose';

const CategorySchema = new Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
  description: { type: String, default: '' },
  image: { url: { type: String, default: null }, publicId: { type: String, default: null } },
  active: { type: Boolean, default: true },
  displayOrder: { type: Number, default: 0 },
  createdBy: { type: Schema.Types.ObjectId, ref: 'GamerFestUser', required: true },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'GamerFestUser', required: true },
}, { timestamps: true, versionKey: false, collection: 'categories' });

CategorySchema.index({ name: 1 });
CategorySchema.index({ active: 1, displayOrder: 1 });

export const CategoryModel = model('GamerFestCategory', CategorySchema, 'categories');
