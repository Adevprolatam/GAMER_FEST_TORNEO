import type { NextFunction, Request, Response } from 'express';
import { SpaceService } from '../services/space.service.js';
import { buildingIdSchema, buildingSchema, reservationIdSchema, reservationSchema, reservationStatusSchema, roomIdSchema, roomSchema, spaceQuerySchema } from '../validators/space.validator.js';

const service = new SpaceService();
const userId = (req: Request) => req.auth!.userId;
const role = (req: Request) => req.auth!.role;

export const listBuildings = async (_req: Request, res: Response, next: NextFunction) => { try { res.json({ success: true, data: await service.buildings() }); } catch (error) { next(error); } };
export const listRooms = async (req: Request, res: Response, next: NextFunction) => { try { res.json({ success: true, ...(await service.rooms(spaceQuerySchema.parse(req.query))) }); } catch (error) { next(error); } };
export const createBuilding = async (req: Request, res: Response, next: NextFunction) => { try { res.status(201).json({ success: true, message: 'Bloque creado correctamente.', data: await service.createBuilding(buildingSchema.parse(req.body)) }); } catch (error) { next(error); } };
export const updateBuilding = async (req: Request, res: Response, next: NextFunction) => { try { res.json({ success: true, message: 'Bloque actualizado correctamente.', data: await service.updateBuilding(buildingIdSchema.parse(req.params).id, buildingSchema.partial().parse(req.body)) }); } catch (error) { next(error); } };
export const createRoom = async (req: Request, res: Response, next: NextFunction) => { try { res.status(201).json({ success: true, message: 'Aula creada correctamente.', data: await service.createRoom(roomSchema.parse(req.body)) }); } catch (error) { next(error); } };
export const updateRoom = async (req: Request, res: Response, next: NextFunction) => { try { res.json({ success: true, message: 'Aula actualizada correctamente.', data: await service.updateRoom(roomIdSchema.parse(req.params).id, roomSchema.partial().parse(req.body)) }); } catch (error) { next(error); } };
export const listReservations = async (req: Request, res: Response, next: NextFunction) => { try { res.json({ success: true, data: await service.reservations(userId(req), role(req), req.query) }); } catch (error) { next(error); } };
export const createReservation = async (req: Request, res: Response, next: NextFunction) => { try { res.status(201).json({ success: true, message: role(req) === 'ADMIN' ? 'Reserva confirmada correctamente.' : 'Solicitud de reserva enviada.', data: await service.createReservation(userId(req), role(req), reservationSchema.parse(req.body)) }); } catch (error) { next(error); } };
export const changeReservationStatus = async (req: Request, res: Response, next: NextFunction) => { try { const { status } = reservationStatusSchema.parse(req.body); res.json({ success: true, message: status === 'CANCELLED' ? 'Reserva cancelada correctamente.' : 'Estado de reserva actualizado.', data: await service.changeReservationStatus(userId(req), role(req), reservationIdSchema.parse(req.params).id, status) }); } catch (error) { next(error); } };
