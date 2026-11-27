import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { closeMongo, connectMongo } from '../config/mongodb.config.js';
import { cloudinary, cloudinaryConfigured } from '../config/cloudinary.config.js';
import { env } from '../config/env.config.js';
import { CatalogGameModel } from '../models/catalog-game.model.js';

const defaultDirectory = 'D:\\Games Assets\\Banner';
const assetToSlug: Record<string, string> = {
  '40': '40-cartas-fisicas',
  clashroyal: 'clash-royale',
  cod: 'cod-mobile',
  dragonaball: 'dragon-ball-sparking-zero',
  fifa: 'fifa-26',
  fornithe: 'fortnite',
  freefire: 'free-fire',
  'kingoffighters2002': 'king-of-fighters',
  left4dead2: 'left-4-dead-2',
  mortalcombat: 'mortal-kombat-xl',
  smashbros: 'smash-bros-ultimate',
  valorant: 'valorant',
};

const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

async function main() {
  const directory = process.argv.find((value) => value.startsWith('--directory='))?.split('=')[1] ?? defaultDirectory;
  const dryRun = process.argv.includes('--dry-run');
  if (!cloudinaryConfigured) throw new Error('Cloudinary no está configurado; no se ejecutó ninguna operación.');
  await connectMongo();
  try {
    const games = await CatalogGameModel.find({ active: true }).select('_id slug source.name updatedBy').lean();
    const files = (await readdir(directory, { withFileTypes: true })).filter((entry) => entry.isFile() && /\.(jpe?g|png|webp)$/i.test(entry.name));
    const gameBySlug = new Map(games.map((game: any) => [String(game.slug), game]));
    const results: Array<Record<string, string>> = [];
    const processedSlugs = new Set<string>();
    for (const file of files) {
      const key = normalize(path.parse(file.name).name);
      const slug = assetToSlug[key] ?? games.find((game: any) => normalize(String(game.slug)) === key || normalize(String(game.source?.name)) === key)?.slug;
      if (!slug) { results.push({ file: file.name, status: 'SKIPPED', reason: 'No coincide con un juego del catálogo' }); continue; }
      const game: any = gameBySlug.get(String(slug));
      if (!game) { results.push({ file: file.name, status: 'SKIPPED', reason: `Juego no encontrado: ${slug}` }); continue; }
      if (processedSlugs.has(String(game.slug))) { results.push({ file: file.name, status: 'SKIPPED', reason: `Banner duplicado para ${game.slug}` }); continue; }
      processedSlugs.add(String(game.slug));
      const publicId = `games/${game.slug}/banner`;
      if (!dryRun) {
        const uploaded = await cloudinary.uploader.upload(path.join(directory, file.name), { folder: env.CLOUDINARY_FOLDER, public_id: publicId, overwrite: true, invalidate: true, resource_type: 'image', use_filename: false });
        await CatalogGameModel.updateOne({ _id: game._id }, { $set: { 'content.banner': { url: uploaded.secure_url, publicId: uploaded.public_id, origin: 'CLOUDINARY' }, updatedBy: game.updatedBy } });
      }
      results.push({ file: file.name, game: String(game.source?.name ?? game.slug), status: dryRun ? 'DRY_RUN' : 'UPDATED', publicId });
    }
    console.log(JSON.stringify({ directory, dryRun, processed: results.length, results }, null, 2));
  } finally {
    await closeMongo();
  }
}

void main().catch((error) => { console.error(error instanceof Error ? error.message : 'Upload failed'); process.exitCode = 1; });
