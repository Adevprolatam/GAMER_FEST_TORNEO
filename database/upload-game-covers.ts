import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { closeMongo, connectMongo } from '../config/mongodb.config.js';
import { cloudinary, cloudinaryConfigured } from '../config/cloudinary.config.js';
import { env } from '../config/env.config.js';
import { CatalogGameModel } from '../models/catalog-game.model.js';

const defaultDirectory = 'D:\\Games Assets\\Portadas';
const assetToSlug: Record<string, string> = {
  clashroyal: 'clash-royale',
  cuarenta: '40-cartas-fisicas',
  co3xw1webpthekingoffighters2002: 'king-of-fighters',
  dragonball: 'dragon-ball-sparking-zero',
  fornite: 'fortnite',
  left4dead2: 'left-4-dead-2',
  mortal: 'mortal-kombat-xl',
  supersmashbrosultimate: 'smash-bros-ultimate',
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
      const stem = path.parse(file.name).name;
      const slug = assetToSlug[normalize(stem)] ?? games.find((game: any) => normalize(String(game.slug)) === normalize(stem) || normalize(String(game.source?.name)) === normalize(stem))?.slug;
      if (!slug) { results.push({ file: file.name, status: 'SKIPPED', reason: 'No coincide con un juego del catálogo' }); continue; }
      const game: any = gameBySlug.get(String(slug));
      if (!game) { results.push({ file: file.name, status: 'SKIPPED', reason: `Juego no encontrado: ${slug}` }); continue; }
      if (processedSlugs.has(String(game.slug))) { results.push({ file: file.name, status: 'SKIPPED', reason: `Portada duplicada para ${game.slug}` }); continue; }
      processedSlugs.add(String(game.slug));

      const publicId = `games/${game.slug}/cover`;
      if (!dryRun) {
        const uploaded = await cloudinary.uploader.upload(path.join(directory, file.name), { folder: env.CLOUDINARY_FOLDER, public_id: publicId, overwrite: true, invalidate: true, resource_type: 'image', use_filename: false });
        await CatalogGameModel.updateOne({ _id: game._id }, { $set: { 'content.cover': { url: uploaded.secure_url, publicId: uploaded.public_id, origin: 'CLOUDINARY' }, updatedBy: game.updatedBy } });
      }
      results.push({ file: file.name, game: String(game.source?.name ?? game.slug), status: dryRun ? 'DRY_RUN' : 'UPDATED', publicId });
    }

    console.log(JSON.stringify({ directory, dryRun, processed: results.length, results }, null, 2));
  } finally {
    await closeMongo();
  }
}

void main().catch((error) => { console.error(error instanceof Error ? error.message : 'Upload failed'); process.exitCode = 1; });
