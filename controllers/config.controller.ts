import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { ConfigModel } from '../models/config.model.js';
import { AppError } from '../errors/app.error.js';
import { competitionLimitSchema, configValueSchema } from '../validators/config.validator.js';

export const updateJudgeRegistrationCode = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { value } = configValueSchema.parse(req.body);
    const config = await ConfigModel.findOne({ key: 'judge_registration_code' }).select('+value');
    if (!config) throw new AppError(404, 'Configuración no encontrada.');
    config.value = await bcrypt.hash(value, 12);
    config.set('updatedBy', req.auth!.userId);
    await config.save();
    res.json({ success: true, message: 'Código de registro actualizado correctamente.' });
  } catch (error) { next(error); }
};

export const updateJudgeCompetitionLimit = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { value } = competitionLimitSchema.parse(req.body);
    const config = await ConfigModel.findOneAndUpdate(
      { key: 'judge_unfinished_competitions_limit' },
      { $set: { value: String(value), description: 'Límite de competiciones no finalizadas por videojuego y edición.', category: 'COMPETITIONS', isActive: true, isSensitive: false, updatedBy: req.auth!.userId } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).select('+value').lean();
    res.json({ success: true, message: 'Límite de competiciones actualizado correctamente.', data: { value: Number(config?.value) } });
  } catch (error) { next(error); }
};

