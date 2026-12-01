import type { Request, Response, NextFunction } from 'express';
import { MatchService } from '../services/match.service.js';
import { matchCreateSchema, matchIdSchema } from '../validators/match.validator.js';
import { publicCompetitionQuerySchema } from '../validators/public-catalog.validator.js';

const service = new MatchService();

export const listPublicMatches = async (req: Request, res: Response, next: NextFunction) => { try { const { competitionId } = publicCompetitionQuerySchema.parse(req.query); res.json({ success: true, message: 'Enfrentamientos obtenidos correctamente', data: await service.listByGame(String(req.params.slug), competitionId) }); } catch (e) { next(e); } };
export const listPublicStandings = async (req: Request, res: Response, next: NextFunction) => { try { const { competitionId } = publicCompetitionQuerySchema.parse(req.query); res.json({ success: true, message: 'Clasificación obtenida correctamente', data: await service.standingsByGame(String(req.params.slug), competitionId) }); } catch (e) { next(e); } };
export const listMatches = async (_req: Request, res: Response, next: NextFunction) => { try { res.json({ success: true, message: 'Enfrentamientos obtenidos correctamente', data: await service.list() }); } catch (e) { next(e); } };
export const getMatch = async (req: Request, res: Response, next: NextFunction) => { try { res.json({ success: true, message: 'Enfrentamiento obtenido correctamente', data: await service.get(matchIdSchema.parse(req.params).id) }); } catch (e) { next(e); } };
export const createMatch = async (req: Request, res: Response, next: NextFunction) => { try { res.status(201).json({ success: true, message: 'Enfrentamiento creado correctamente', data: await service.create(matchCreateSchema.parse(req.body)) }); } catch (e) { next(e); } };
