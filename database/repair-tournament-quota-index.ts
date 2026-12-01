import { connectMongo, closeMongo } from '../config/mongodb.config.js';
import { TournamentModel } from '../models/tournament.model.js';

const quotaKey = ['edition', 'gameId', 'modality'];

const main = async () => {
  await connectMongo();
  try {
    const indexes = await TournamentModel.collection.indexes();
    const obsolete = indexes.filter((index) => index.unique && Object.keys(index.key || {}).join(',') === quotaKey.join(','));
    for (const index of obsolete) {
      if (index.name) await TournamentModel.collection.dropIndex(index.name);
    }
    console.log(JSON.stringify({ dropped: obsolete.map((index) => index.name).filter(Boolean), message: obsolete.length ? 'Índice único retirado.' : 'No había índice único incompatible.' }));
  } finally {
    await closeMongo();
  }
};

void main().catch(async (error) => { console.error(error instanceof Error ? error.message : 'No se pudo reparar el índice de competiciones.'); await closeMongo(); process.exitCode = 1; });
