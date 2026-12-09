import { closeMongo, connectMongo } from '../config/mongodb.config.js';
import { mariaDbApi } from '../config/mariadb-api.config.js';
import { CatalogGameModel } from '../models/catalog-game.model.js';
import { TournamentModel } from '../models/tournament.model.js';
import { UserModel } from '../models/user.model.js';
import { JudgeAssignmentModel } from '../models/judge-assignment.model.js';
import { TournamentParticipantModel } from '../models/tournament-participant.model.js';
import { JudgeOrganizationModel } from '../models/judge-organization.model.js';
import { MatchModel } from '../models/match.model.js';

const main = async () => {
  await connectMongo({ maxAttempts: 1, serverSelectionTimeoutMS: 8_000, connectTimeoutMS: 8_000, socketTimeoutMS: 8_000 });
  try {
    const [games, tournaments, users, assignments, participants, organizations, matches, externalGames] = await Promise.all([
      CatalogGameModel.find().select('_id externalId slug source.name source.maxParticipants supportedModalities active published competitiveConfig competitiveConfigVersion sync').lean(),
      TournamentModel.find({ edition: 'GAMERFEST_2026' }).select('_id name slug gameId modality status publicationState officialOrganizationVersion maxParticipants capacity competitiveConfiguration competitiveConfig').populate('gameId', 'externalId slug source.name content.displayName supportedModalities source.maxParticipants').lean(),
      UserModel.find().select('_id firstName lastName username email role status').lean(),
      JudgeAssignmentModel.find().select('tournamentId judgeIds leadJudgeId status').populate('judgeIds', 'firstName lastName username role status').lean(),
      TournamentParticipantModel.find().select('tournamentId participantId teamId competitorKey participantType selectionStatus snapshot external').lean(),
      JudgeOrganizationModel.find().select('tournamentId version status publicationState publishedVersion participantIds nodes assignments').lean(),
      MatchModel.find().select('tournamentId status publicationState public sourceNodeId competitors phase round roundIndex result').lean(),
      mariaDbApi.gamesList({ page: 1, limit: 100 }),
    ]);

    const externalRows = Array.isArray(externalGames?.rows) ? externalGames.rows : [];
    const externalDetails = await Promise.all(externalRows.map(async (game: any) => {
      const id = String(game.id ?? game.gameId ?? game.game_id ?? '');
      const modality = String(game.modality ?? game.modalidad ?? '').toLowerCase();
      if (modality === 'grupo') {
        const teams = await mariaDbApi.gameTeams(id);
        return { id, participants: null, teams: Array.isArray(teams) ? teams.map((team: any) => ({ id: String(team.teamId ?? team.team_id ?? team.id ?? ''), name: team.teamName ?? team.team_name ?? team.name ?? null, memberCount: Array.isArray(team.members) ? team.members.length : null, status: team.status ?? null })) : [] };
      }
      const rows: any[] = [];
      let page = 1;
      let total = 0;
      do {
        const result = await mariaDbApi.gameParticipants(id, { page, limit: 100 });
        rows.push(...(Array.isArray(result?.rows) ? result.rows : []));
        total = Number(result?.total || rows.length);
        page += 1;
      } while (rows.length < total && page <= 100);
      return { id, participants: rows.map((row: any) => ({ id: String(row.participantId ?? row.participant_id ?? row.userId ?? row.user_id ?? row.id ?? ''), registrationId: row.registrationId ?? row.registration_id ?? null, name: row.name ?? null, status: row.status ?? null })), teams: null };
    }));
    const byGame = new Map(tournaments.map((item: any) => [String(item.gameId?._id), item]));
    const participantCounts = new Map<string, number>();
    for (const row of participants) participantCounts.set(String(row.tournamentId), (participantCounts.get(String(row.tournamentId)) || 0) + 1);
    const matchCounts = new Map<string, { total: number; official: number; public: number; byStatus: Record<string, number>; withResult: number; confirmedResults: number }>();
    for (const row of matches) {
      const key = String(row.tournamentId);
      const item = matchCounts.get(key) || { total: 0, official: 0, public: 0, byStatus: {}, withResult: 0, confirmedResults: 0 };
      item.total += 1;
      if (row.publicationState === 'OFFICIAL' || row.publicationState == null) item.official += 1;
      if (row.public) item.public += 1;
      item.byStatus[String(row.status || 'UNKNOWN')] = (item.byStatus[String(row.status || 'UNKNOWN')] || 0) + 1;
      if (row.result) item.withResult += 1;
      if (row.result?.status === 'CONFIRMED' || row.result?.status === 'CORRECTED') item.confirmedResults += 1;
      matchCounts.set(key, item);
    }

    console.log(JSON.stringify({
      readOnly: true,
      generatedAt: new Date().toISOString(),
      mongo: {
        games: games.map((game: any) => ({ id: String(game._id), externalId: String(game.externalId), slug: game.slug, name: game.content?.displayName || game.source?.name, maxParticipants: game.source?.maxParticipants ?? null, modalities: game.supportedModalities, active: game.active, published: game.published, sync: game.sync || null })),
        users: users.map((user: any) => ({ id: String(user._id), name: `${user.firstName} ${user.lastName}`, username: user.username, role: user.role, status: user.status })),
        tournaments: tournaments.map((item: any) => ({ id: String(item._id), name: item.name, slug: item.slug, game: item.gameId ? { id: String(item.gameId._id), externalId: String(item.gameId.externalId), slug: item.gameId.slug, name: item.gameId.content?.displayName || item.gameId.source?.name } : null, modality: item.modality, status: item.status, publicationState: item.publicationState, officialOrganizationVersion: item.officialOrganizationVersion ?? null, maxParticipants: item.maxParticipants ?? null, capacity: item.capacity || null, selectedParticipants: participantCounts.get(String(item._id)) || 0, matches: matchCounts.get(String(item._id)) || { total: 0, official: 0, public: 0 }, competitiveFormat: item.competitiveConfiguration?.format?.kind || item.tournamentFormat || null })),
        assignments: assignments.map((item: any) => ({ tournamentId: String(item.tournamentId), judgeIds: (item.judgeIds || []).map((judge: any) => ({ id: String(judge._id || judge), name: judge.firstName ? `${judge.firstName} ${judge.lastName}` : null, username: judge.username || null, role: judge.role || null, status: judge.status || null })), leadJudgeId: item.leadJudgeId ? String(item.leadJudgeId) : null, status: item.status })),
        organizations: organizations.map((item: any) => ({ tournamentId: String(item.tournamentId), version: item.version, status: item.status, publicationState: item.publicationState, publishedVersion: item.publishedVersion ?? null, participantCount: item.participantIds?.length || 0, nodeCount: item.nodes?.length || 0, assignmentCount: item.assignments?.length || 0 })),
      },
      mariadb: { totalGames: Number(externalGames?.total || externalRows.length), games: externalRows.map((game: any) => ({ id: String(game.id ?? game.gameId ?? game.game_id ?? ''), name: game.name ?? game.nombre ?? null, modality: game.modality ?? game.modalidad ?? null, maxParticipants: game.maxParticipants ?? game.max_participantes ?? null, status: game.status ?? null, detail: externalDetails.find((item) => item.id === String(game.id ?? game.gameId ?? game.game_id ?? '')) || null })) },
      matchedCatalogGames: games.map((game: any) => ({ externalId: String(game.externalId), mongoName: game.content?.displayName || game.source?.name, externalGame: externalRows.find((row: any) => String(row.id ?? row.gameId ?? row.game_id) === String(game.externalId)) || null, tournament: byGame.get(String(game._id)) ? String(byGame.get(String(game._id))._id) : null })),
    }, null, 2));
  } finally {
    await closeMongo();
  }
};

void main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await closeMongo().catch(() => undefined);
  process.exitCode = 1;
});
