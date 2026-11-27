import path from 'node:path';
import { connectMongo, closeMongo } from '../config/mongodb.config.js';
import { cloudinary, cloudinaryConfigured } from '../config/cloudinary.config.js';
import { env } from '../config/env.config.js';
import { BannerHeroModel } from '../models/banner-hero.model.js';

const imagePath = process.argv.find((value) => value.startsWith('--image='))?.slice('--image='.length) ?? 'D:\\Games Assets\\Banner-Hero\\1.jpg';
const argument = (name: string, fallback: string) => process.argv.find((value) => value.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;

async function main() {
  if (!cloudinaryConfigured) throw new Error('Cloudinary no está configurado.');
  await connectMongo();
  try {
    const publicId = argument('public-id', `banners/hero/${path.parse(imagePath).name}`);
    const uploaded = await cloudinary.uploader.upload(path.resolve(imagePath), { folder: env.CLOUDINARY_FOLDER, public_id: publicId, overwrite: true, invalidate: true, resource_type: 'image', use_filename: false });
    const banner = await BannerHeroModel.create({ image: uploaded.secure_url, publicId: uploaded.public_id, subtitle: argument('subtitle', 'GAMERFEST 2026'), title: argument('title', 'El juego comienza aquí.'), description: argument('description', 'Vive la emoción de los torneos, compite y demuestra tu talento en GamerFest.'), buttonText: argument('button', 'Explorar juegos'), href: argument('href', '#games'), visible: true, startDate: new Date(argument('start', '2026-11-27T00:00:00.000Z')), endDate: new Date(argument('end', '2027-12-31T23:59:59.000Z')), displayOrder: Number(argument('order', '0')) });
    console.log(JSON.stringify({ id: banner._id, image: banner.image, title: banner.title }, null, 2));
  } finally { await closeMongo(); }
}
void main().catch((error) => { console.error(error instanceof Error ? error.message : 'Banner creation failed'); process.exitCode = 1; });
