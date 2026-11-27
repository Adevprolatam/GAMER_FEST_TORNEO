import { CategoryModel } from '../models/category.model.js';
import { AppError } from '../errors/app.error.js';

const slugify = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export class CategoryService {
  async list(q: any) { const filter: any = {}; if (q.search) filter.$or = [{ name: new RegExp(q.search, 'i') }, { description: new RegExp(q.search, 'i') }]; if (q.active !== undefined) filter.active = q.active; const sort = { [q.sortBy]: q.sortOrder === 'desc' ? -1 : 1 } as any; const [rows, total] = await Promise.all([CategoryModel.find(filter).sort(sort).skip((q.page - 1) * q.limit).limit(q.limit).lean(), CategoryModel.countDocuments(filter)]); return { data: rows, pagination: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) } }; }
  async get(id: string) { const category = await CategoryModel.findById(id).lean(); if (!category) throw new AppError(404, 'Categoría no encontrada'); return category; }
  async create(input: any, userId: string) { const slug = slugify(input.name); try { return await CategoryModel.create({ ...input, slug, createdBy: userId, updatedBy: userId }); } catch (e: any) { if (e?.code === 11000) throw new AppError(409, 'La categoría ya existe'); throw e; } }
  async update(id: string, input: any, userId: string) { const data = { ...input }; if (input.name) data.slug = slugify(input.name); const category = await CategoryModel.findByIdAndUpdate(id, { $set: { ...data, updatedBy: userId } }, { new: true, runValidators: true }).lean(); if (!category) throw new AppError(404, 'Categoría no encontrada'); return category; }
  async status(id: string, active: boolean, userId: string) { return this.update(id, { active }, userId); }
  async remove(id: string) { void id; throw new AppError(409, 'La eliminación física de categorías se habilitará cuando exista el catálogo de juegos'); }
}
