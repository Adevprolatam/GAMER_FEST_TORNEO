import bcrypt from 'bcryptjs';
import { connectMongo, closeMongo } from '../config/mongodb.config.js';
import { env } from '../config/env.config.js';
import { ConfigModel } from '../models/config.model.js';

const JUDGE_CODE_KEY = 'judge_registration_code';
const JUDGE_LIMIT_KEY = 'judge_unfinished_competitions_limit';

async function main() {
  if (!env.JUDGE_REGISTRATION_CODE) throw new Error('Falta JUDGE_REGISTRATION_CODE para inicializar la configuración.');
  await connectMongo();
  try {
    const codeExists = Boolean(await ConfigModel.exists({ key: JUDGE_CODE_KEY }));
    if (!codeExists) await ConfigModel.create({ key: JUDGE_CODE_KEY, value: await bcrypt.hash(env.JUDGE_REGISTRATION_CODE, 12), description: 'Código de acceso para el registro de jueces.', category: 'AUTH', isActive: true, isSensitive: true, updatedBy: null });
    const limitExists = Boolean(await ConfigModel.exists({ key: JUDGE_LIMIT_KEY }));
    if (!limitExists) await ConfigModel.create({ key: JUDGE_LIMIT_KEY, value: '2', description: 'Límite de competiciones no finalizadas por videojuego y edición.', category: 'COMPETITIONS', isActive: true, isSensitive: false, updatedBy: null });
    console.log(JSON.stringify({ registrationCode: codeExists ? 'preserved' : 'created', unfinishedCompetitionLimit: limitExists ? 'preserved' : 'created' }));
  } finally { await closeMongo(); }
}

void main().catch(async (error) => { console.error(error instanceof Error ? error.message : 'No se pudo inicializar la configuración.'); await closeMongo(); process.exitCode = 1; });
