import mongoose from 'mongoose';
import { closeMongo, connectMongo } from '../config/mongodb.config.js';
import { TournamentModel } from '../models/tournament.model.js';
import { TournamentParticipantModel } from '../models/tournament-participant.model.js';
import { JudgeParticipantStateModel } from '../models/judge-participant-state.model.js';
import { JudgeOrganizationModel } from '../models/judge-organization.model.js';
import { MatchModel } from '../models/match.model.js';

const run = async () => {
  await connectMongo({ maxAttempts: 1, serverSelectionTimeoutMS: 5_000, connectTimeoutMS: 5_000, socketTimeoutMS: 5_000 });
  const db = mongoose.connection.db!;
  const hello = await db.command({ hello: 1 });
  const indexes = {
    tournaments: await TournamentModel.collection.indexes(),
    tournamentParticipants: await TournamentParticipantModel.collection.indexes(),
    judgeParticipantStates: await JudgeParticipantStateModel.collection.indexes(),
    judgeOrganizations: await JudgeOrganizationModel.collection.indexes(),
    matches: await MatchModel.collection.indexes(),
  };
  const session = await mongoose.startSession();
  let transaction: { supported: boolean; readOnly: boolean; error?: string } = { supported: false, readOnly: true };
  try {
    session.startTransaction({ readConcern: { level: 'majority' } });
    await TournamentModel.findOne().select('_id').session(session).lean();
    await session.abortTransaction();
    transaction = { supported: true, readOnly: true };
  } catch (error: any) {
    if (session.inTransaction()) await session.abortTransaction().catch(() => undefined);
    transaction = { supported: false, readOnly: true, error: String(error?.message || error) };
  } finally { await session.endSession(); }
  console.log(JSON.stringify({ readOnly: true, hello: { setName: hello.setName || null, logicalSessionTimeoutMinutes: hello.logicalSessionTimeoutMinutes || null }, transaction, indexes }, null, 2));
};

run().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; }).finally(() => closeMongo().catch(() => undefined));
