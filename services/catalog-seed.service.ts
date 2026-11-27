import { CategoryModel } from '../models/category.model.js';
import { CatalogGameModel } from '../models/catalog-game.model.js';
import { UserModel } from '../models/user.model.js';
import type { GameRepository } from '../repositories/game.repository.js';
import { CatalogGameService } from './catalog-game.service.js';

const definitions = [
  ['Battle Royale', 'battle-royale', 'Competiciones de supervivencia y enfrentamientos en arenas multijugador.', 1],
  ['Shooter', 'shooter', 'Competiciones de disparos, estrategia táctica y trabajo en equipo.', 2],
  ['Peleas', 'peleas', 'Competiciones de combate y enfrentamientos entre jugadores.', 3],
  ['Deportes', 'deportes', 'Competiciones de simulación deportiva.', 4],
  ['Estrategia', 'estrategia', 'Competiciones de estrategia, planificación y toma de decisiones.', 5],
  ['Juegos de cartas', 'cartas', 'Competiciones de juegos de cartas físicos y tradicionales.', 6],
] as const;
const normalize = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
const genreSlug = (genre: string) => ({ 'battle royale': 'battle-royale', shooter: 'shooter', peleas: 'peleas', deportes: 'deportes', estrategia: 'estrategia', cartas: 'cartas' } as Record<string, string>)[normalize(genre)];

export class CatalogSeedService {
  constructor(private readonly repo: GameRepository) {}
  async run(options: { createMissingCategories: boolean; publishNewGames: boolean; syncExistingGames: boolean; dryRun: boolean }) {
    const admin = await UserModel.findOne({ role: 'ADMIN', status: 'ACTIVE' }).select('_id').lean();
    if (!admin) throw new Error('No existe un administrador activo para auditar la inicialización.');
    const categories = new Map<string, any>(); let created = 0; let existing = 0;
    for (const [name, slug, description, displayOrder] of definitions) {
      let category = await CategoryModel.findOne({ $or: [{ slug }, { name: new RegExp(`^${name}$`, 'i') }] });
      if (!category && options.createMissingCategories && !options.dryRun) category = await CategoryModel.create({ name, slug, description, displayOrder, active: true, createdBy: admin._id, updatedBy: admin._id });
      if (category) { existing++; categories.set(slug, category); } else { created++; categories.set(slug, { slug, active: true }); }
    }
    const result = await this.repo.list({ page: 1, limit: 100, sortBy: 'name', sortOrder: 'asc' } as any); const service = new CatalogGameService(this.repo); const errors: any[] = []; let imported = 0; let published = 0; let synchronized = 0; let skipped = 0; let individual = 0; let team = 0;
    for (const row of result.rows as any[]) { const slug = genreSlug(String(row.genero ?? '')); const category = slug ? categories.get(slug) : undefined; if (!category || !category._id) { skipped++; errors.push({ externalId: String(row.id), name: row.nombre, reason: 'Género sin categoría configurada' }); continue; } const modes = String(row.modalidad).toLowerCase(); if (modes === 'individual') individual++; else if (modes === 'grupo') team++; else { skipped++; errors.push({ externalId: String(row.id), name: row.nombre, reason: `Modalidad desconocida: ${row.modalidad}` }); continue; } const old = await CatalogGameModel.findOne({ externalId: String(row.id) }).select('_id published').lean(); if (old) { if (options.syncExistingGames && !options.dryRun) { await service.sync(String(old._id), String(admin._id)); synchronized++; } else skipped++; continue; } if (!options.dryRun) { const game = await service.import({ externalId: String(row.id), categoryId: String(category._id) }, String(admin._id)); imported++; if (options.publishNewGames && Boolean(row.active)) { await service.publish(String(game._id), true, String(admin._id)); published++; } } else { imported++; if (options.publishNewGames && Boolean(row.active)) published++; } }
    return { categories: { created: options.dryRun ? created : Math.max(0, created - existing), existing }, games: { found: result.rows.length, imported, published, existing: result.rows.length - imported - skipped, synchronized, skipped, failed: errors.length }, modalities: { individual, team }, errors };
  }
}
