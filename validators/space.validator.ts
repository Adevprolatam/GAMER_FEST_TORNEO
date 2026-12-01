import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Identificador inválido');
const date = z.coerce.date();
const status = z.enum(['ENABLED', 'DISABLED', 'MAINTENANCE']);
const roomStatus = z.enum(['ENABLED', 'DISABLED', 'MAINTENANCE']);

export const buildingIdSchema = z.object({ id: objectId });
export const roomIdSchema = z.object({ id: objectId });
export const reservationIdSchema = z.object({ id: objectId });
export const spaceQuerySchema = z.object({ buildingId: objectId.optional(), status: roomStatus.optional(), type: z.string().trim().max(80).optional(), minCapacity: z.coerce.number().int().positive().optional(), startsAt: date.optional(), endsAt: date.optional() }).superRefine((value, ctx) => { if ((value.startsAt && !value.endsAt) || (!value.startsAt && value.endsAt)) ctx.addIssue({ code: 'custom', message: 'Debes enviar inicio y fin del intervalo.' }); if (value.startsAt && value.endsAt && value.startsAt >= value.endsAt) ctx.addIssue({ code: 'custom', message: 'El final debe ser posterior al inicio.' }); });
export const buildingSchema = z.object({ name: z.string().trim().min(1).max(120), code: z.string().trim().min(1).max(30), description: z.string().trim().max(1000).nullable().optional(), location: z.string().trim().max(300).nullable().optional(), operationalStatus: status.optional() });
export const roomSchema = z.object({ buildingId: objectId, code: z.string().trim().min(1).max(40), name: z.string().trim().max(120).nullable().optional(), floor: z.number().int().min(0).nullable().optional(), capacity: z.number().int().positive().nullable().optional(), type: z.string().trim().max(80).nullable().optional(), computerCount: z.number().int().min(0).nullable().optional(), internetAvailable: z.boolean().nullable().optional(), projectorAvailable: z.boolean().nullable().optional(), powerOutlets: z.number().int().min(0).nullable().optional(), accessibility: z.string().trim().max(500).nullable().optional(), notes: z.string().trim().max(2000).nullable().optional(), operationalStatus: roomStatus.optional() });
export const reservationSchema = z.object({ roomId: objectId, tournamentId: objectId, matchId: objectId.nullable().optional(), startsAt: date, endsAt: date, notes: z.string().trim().max(2000).nullable().optional() }).superRefine((value, ctx) => { if (value.startsAt >= value.endsAt) ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'El final debe ser posterior al inicio.' }); });
export const reservationStatusSchema = z.object({ status: z.enum(['PENDING', 'CONFIRMED', 'CANCELLED', 'REJECTED', 'FINISHED']) });
