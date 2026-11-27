import type { Request, Response } from 'express';
export const getPublicEvent = (_req: Request, res: Response) => res.json({ success: true, data: { eyebrow: 'PRÓXIMAMENTE', title: 'El evento comienza aquí', description: 'Prepárate para vivir GamerFest 2026.', status: 'UPCOMING' } });
