import path from 'node:path';
import { connectMongo, closeMongo } from '../config/mongodb.config.js';
import { cloudinary, cloudinaryConfigured } from '../config/cloudinary.config.js';
import { env } from '../config/env.config.js';
import { BannerHeroModel } from '../models/banner-hero.model.js';

const imagePath = process.argv.find((value) => value.startsWith('--image='))?.slice('--image='.length) ?? 'D:\\Games Assets\\Banner-Hero\\1.jpg';

async function main() {
  if (!cloudinaryConfigured) throw new Error('Cloudinary no está configurado.');
  await connectMongo();
  try {
    const uploaded = await cloudinary.uploader.upload(path.resolve(imagePath), { folder: env.CLOUDINARY_FOLDER, public_id: 'banners/hero/gamerfest-2026', overwrite: true, invalidate: true, resource_type: 'image', use_filename: false });
    const banner = await BannerHeroModel.create({ image: uploaded.secure_url, publicId: uploaded.public_id, subtitle: 'GAMERFEST 2026', title: 'El juego comienza aquí.', description: 'Vive la emoción de los torneos, compite y demuestra tu talento en GamerFest.', buttonText: 'Explorar juegos', href: '#games', visible: true, startDate: new Date('2026-11-27T00:00:00.000Z'), endDate: new Date('2027-12-31T23:59:59.000Z'), displayOrder: 0 });
    console.log(JSON.stringify({ id: banner._id, image: banner.image, title: banner.title }, null, 2));
  } finally { await closeMongo(); }
}
void main().catch((error) => { console.error(error instanceof Error ? error.message : 'Banner creation failed'); process.exitCode = 1; });
