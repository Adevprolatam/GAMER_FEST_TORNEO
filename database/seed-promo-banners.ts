import { closeMongo, connectMongo } from '../config/mongodb.config.js';
import { PromoBannerModel } from '../models/promo-banner.model.js';
async function main() { await connectMongo(); try { const startDate = new Date('2026-11-27T00:00:00.000Z'); const endDate = new Date('2027-12-31T23:59:59.000Z'); await PromoBannerModel.deleteMany({}); await PromoBannerModel.insertMany([{ text: 'El evento comienza aquí', visible: true, startDate, endDate, displayOrder: 0 }, { text: 'GamerFest comienza el 07 de diciembre', visible: true, startDate, endDate, displayOrder: 1 }]); console.log('Promo banners creados correctamente.'); } finally { await closeMongo(); } }
void main().catch((error) => { console.error(error instanceof Error ? error.message : 'Promo banner seed failed'); process.exitCode = 1; });
