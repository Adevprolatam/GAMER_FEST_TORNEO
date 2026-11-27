import { z } from 'zod';
export const participantIdSchema = z.coerce.bigint().positive();
export const participantQuerySchema = z.object({ page: z.coerce.number().int().positive().default(1), limit: z.coerce.number().int().min(1).max(100).default(20), search: z.string().trim().max(100).optional(), gameId: z.coerce.bigint().positive().optional(), paymentStatus: z.enum(['verificado', 'pendiente', 'cancelado']).optional(), registrationStatus: z.enum(['inscrito', 'asistido', 'cancelado']).optional(), modality: z.enum(['individual', 'grupo']).optional() });
export type ParticipantQuery = z.infer<typeof participantQuerySchema>;
