import { closeMongo, connectMongo } from '../config/mongodb.config.js';
import { BuildingModel } from '../models/building.model.js';
import { RoomModel } from '../models/room.model.js';

const definitions = [{ code: 'A', name: 'Bloque A' }, { code: 'B', name: 'Bloque B' }];

async function main() {
  await connectMongo();
  let buildings = 0; let rooms = 0;
  try {
    for (const definition of definitions) {
      const building = await BuildingModel.findOneAndUpdate({ code: definition.code }, { $setOnInsert: { name: definition.name, code: definition.code, operationalStatus: 'ENABLED' } }, { upsert: true, new: true, setDefaultsOnInsert: true });
      if (building.createdAt?.getTime() === building.updatedAt?.getTime()) buildings += 1;
      for (let number = 401; number <= 410; number += 1) {
        const code = `${definition.code}${number}`;
        const result = await RoomModel.updateOne({ code }, { $setOnInsert: { buildingId: building._id, code, operationalStatus: 'ENABLED' } }, { upsert: true, setDefaultsOnInsert: true });
        if (result.upsertedCount) rooms += result.upsertedCount;
      }
    }
    console.log(JSON.stringify({ buildingsCreated: buildings, roomsCreated: rooms, totalRooms: 20 }, null, 2));
  } finally { await closeMongo(); }
}

main().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
