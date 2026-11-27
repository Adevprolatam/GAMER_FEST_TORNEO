import type { Request, Response, NextFunction } from 'express';
import { PublicCatalogService } from '../services/public-catalog.service.js';
import { publicParticipantsQuerySchema } from '../validators/public-catalog.validator.js';

export const publicCatalogController = (service: PublicCatalogService) => ({
  categories: async (_req: Request, res: Response, next: NextFunction) => { try { res.json({ success: true, message: 'Categorías públicas obtenidas correctamente', data: await service.categories() }); } catch (error) { next(error); } },
  category: async (req: Request, res: Response, next: NextFunction) => { try { const data = await service.category(String(req.params.slug)); if (!data) return res.status(404).json({ success: false, message: 'Categoría no encontrada' }); res.json({ success: true, message: 'Categoría pública obtenida correctamente', data }); } catch (error) { next(error); } },
  games: async (_req: Request, res: Response, next: NextFunction) => { try { res.json({ success: true, message: 'Juegos públicos obtenidos correctamente', data: await service.games() }); } catch (error) { next(error); } },
  featured: async (_req: Request, res: Response, next: NextFunction) => { try { res.json({ success: true, message: 'Juegos destacados obtenidos correctamente', data: await service.games(true) }); } catch (error) { next(error); } },
  game: async (req: Request, res: Response, next: NextFunction) => { try { const data = await service.game(String(req.params.slug)); if (!data) return res.status(404).json({ success: false, message: 'Juego no encontrado' }); res.json({ success: true, message: 'Juego público obtenido correctamente', data }); } catch (error) { next(error); } },
  teams: async (req: Request, res: Response, next: NextFunction) => { try { const data = await service.teams(String(req.params.slug)); if (!data) return res.status(404).json({ success: false, message: 'Juego no encontrado' }); res.json({ success: true, message: 'Equipos públicos obtenidos correctamente', data }); } catch (error) { next(error); } },
  participants: async (req: Request, res: Response, next: NextFunction) => { try { const query = publicParticipantsQuerySchema.parse(req.query); const data = await service.individualParticipants(String(req.params.slug), query.page, query.limit, query.search); if (!data) return res.status(404).json({ success: false, message: 'Juego no encontrado' }); res.json({ success: true, message: 'Participantes públicos obtenidos correctamente', ...data }); } catch (error) { next(error); } },
});
