import { closeMongo, connectMongo } from '../config/mongodb.config.js';
import { MatchModel } from '../models/match.model.js';

async function main() {
  await connectMongo();
  try {
    const match = await MatchModel.create({
      gameSlug: 'left-4-dead-2', phase: 'Eliminación directa', round: 'Cuartos de final', number: 1,
      format: 'BO3', status: 'FINISHED',
      sideA: { name: 'TeamForest', score: 2 }, sideB: { name: 'Team Secret', score: 1 },
      winner: 'TeamForest', roundScores: [{ label: 'Mapa 1', a: 1, b: 0 }, { label: 'Mapa 2', a: 0, b: 1 }, { label: 'Mapa 3', a: 1, b: 0 }],
      startsAt: new Date(), location: 'Arena principal', public: true,
    });
    console.log(`Enfrentamiento de prueba creado: ${String(match._id)}`);
  } finally { await closeMongo(); }
}
main().catch((error) => { console.error(error instanceof Error ? error.message : 'No se pudo crear el enfrentamiento'); process.exitCode = 1; });
