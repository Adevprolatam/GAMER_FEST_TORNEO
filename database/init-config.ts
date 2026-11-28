import bcrypt from 'bcryptjs';
import { connectMongo, closeMongo } from '../config/mongodb.config.js';
import { env } from '../config/env.config.js';
import { ConfigModel } from '../models/config.model.js';

const JUDGE_CODE_KEY = 'judge_registration_code';

async function main() {
  if (!env.JUDGE_REGISTRATION_CODE) throw new Error('Falta JUDGE_REGISTRATION_CODE para inicializar la configuración.');
  await connectMongo();
  try {
    const exists = await ConfigModel.exists({ key: JUDGE_CODE_KEY });
    if (exists) {
      console.log('La configuración judge_registration_code ya existe; no se sobrescribió.');
      return;
    }
    await ConfigModel.create({ key: JUDGE_CODE_KEY, value: await bcrypt.hash(env.JUDGE_REGISTRATION_CODE, 12), description: 'Código de acceso para el registro de jueces.', category: 'AUTH', isActive: true, isSensitive: true, updatedBy: null });
    console.log('Configuración judge_registration_code creada de forma segura.');
  } finally { await closeMongo(); }
}

void main().catch(async (error) => { console.error(error instanceof Error ? error.message : 'No se pudo inicializar la configuración.'); await closeMongo(); process.exitCode = 1; });

