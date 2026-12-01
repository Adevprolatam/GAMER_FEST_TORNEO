import { closeMongo, connectMongo } from '../config/mongodb.config.js';
import { CatalogGameModel } from '../models/catalog-game.model.js';
import { TournamentModel } from '../models/tournament.model.js';
import { TournamentParticipantModel } from '../models/tournament-participant.model.js';
import { JudgeOrganizationModel } from '../models/judge-organization.model.js';
import { MatchModel } from '../models/match.model.js';
import { RoomReservationModel } from '../models/room-reservation.model.js';

async function main() {
  await connectMongo({ maxAttempts: 1, serverSelectionTimeoutMS: 5_000, connectTimeoutMS: 5_000, socketTimeoutMS: 5_000 });
  try {
    const games: any[] = await CatalogGameModel.find({ $or: [{ 'source.name': /40 \(cartas físicas\)/i }, { 'content.displayName': /40 \(cartas físicas\)/i }] }).select('_id externalId source.name source.maxParticipants active published supportedModalities sync').lean();
    const result = [];
    for (const game of games) {
      const tournaments: any[] = await TournamentModel.find({ gameId: game._id }).select('_id name status publicationState archivedAt cancellationReason modality createdAt updatedAt').sort({ createdAt: 1 }).lean();
      const tournamentIds = tournaments.map((item) => item._id);
      const [participants, organizations, matches, reservations] = await Promise.all([
        TournamentParticipantModel.find({ tournamentId: { $in: tournamentIds } }).select('tournamentId participantType participantId teamId competitorKey').lean(),
        JudgeOrganizationModel.find({ tournamentId: { $in: tournamentIds } }).select('tournamentId status version publicationState participantIds nodes assignments updatedAt').lean(),
        MatchModel.find({ tournamentId: { $in: tournamentIds } }).select('tournamentId status publicationState result organizationVersion startsAt').lean(),
        RoomReservationModel.find({ tournamentId: { $in: tournamentIds } }).select('tournamentId status matchId startsAt endsAt').lean(),
      ]);
      result.push({
        game: { id: String(game._id), externalId: String(game.externalId), name: game.source?.name, active: game.active, published: game.published, supportedModalities: game.supportedModalities, externalMaxParticipants: game.source?.maxParticipants ?? null, sync: game.sync ?? null },
        tournaments: tournaments.map((tournament) => ({ ...tournament, _id: String(tournament._id), participants: participants.filter((row) => String(row.tournamentId) === String(tournament._id)).length, organizations: organizations.filter((row) => String(row.tournamentId) === String(tournament._id)).map((row) => ({ status: row.status, version: row.version, publicationState: row.publicationState, participantCount: row.participantIds?.length ?? 0, nodeCount: row.nodes?.length ?? 0, assignmentCount: row.assignments?.length ?? 0 })), matches: matches.filter((row) => String(row.tournamentId) === String(tournament._id)).map((row) => ({ status: row.status, publicationState: row.publicationState, hasResult: Boolean(row.result), organizationVersion: row.organizationVersion })), reservations: reservations.filter((row) => String(row.tournamentId) === String(tournament._id)).map((row) => ({ status: row.status, matchId: row.matchId ? String(row.matchId) : null })) })),
      });
    }
    console.log(JSON.stringify({ readOnly: true, generatedAt: new Date().toISOString(), results: result }, null, 2));
  } finally { await closeMongo(); }
}

void main().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
