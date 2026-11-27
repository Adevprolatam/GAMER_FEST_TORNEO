import { Schema, model } from 'mongoose';
const PromoBannerSchema = new Schema({ text: { type: String, required: true, trim: true }, link: { type: String, default: null, trim: true }, visible: { type: Boolean, default: true, index: true }, startDate: { type: Date, required: true, index: true }, endDate: { type: Date, required: true, index: true }, displayOrder: { type: Number, default: 0, index: true } }, { timestamps: true, versionKey: false, collection: 'promoBanners' });
PromoBannerSchema.index({ visible: 1, startDate: 1, endDate: 1, displayOrder: 1 });
export const PromoBannerModel = model('GamerFestPromoBanner', PromoBannerSchema);
