import { connectMongo, closeMongo } from '../config/mongodb.config.js';
import { TournamentModel } from '../models/tournament.model.js';
import { TournamentParticipantModel } from '../models/tournament-participant.model.js';
import { JudgeParticipantStateModel } from '../models/judge-participant-state.model.js';
import { JudgeOrganizationModel } from '../models/judge-organization.model.js';
import { MatchModel } from '../models/match.model.js';
import { normalizeLegacyOrganization } from '../services/competitive/legacy-adapters.js';
import { capabilityFor } from '../services/competitive/capabilities.service.js';

const run = async () => {
  await connectMongo({ maxAttempts: 1, serverSelectionTimeoutMS: 5_000, connectTimeoutMS: 5_000, socketTimeoutMS: 5_000 });
  const [tournaments, participants, states, organizations, matches] = await Promise.all([
    TournamentModel.find().select('_id name modality tournamentFormat status competitiveConfiguration competitiveConfig').lean(),
    TournamentParticipantModel.find().select('tournamentId participantId teamId competitorKey participantType').lean(),
    JudgeParticipantStateModel.find().select('gameId tournamentId participantId competitorKey').lean(),
    JudgeOrganizationModel.find().select('_id tournamentId participantType version status nodes participantIds').lean(),
    MatchModel.find().select('_id tournamentId sideA sideB competitors organizationVersion sourceNodeId status').lean(),
  ]);

  const organizationIssues = organizations.flatMap((organization: any) => normalizeLegacyOrganization(organization, organization.participantType || 'INDIVIDUAL').conflicts.map((conflict) => ({ tournamentId: String(organization.tournamentId), ...conflict })));
  const unsupportedFormats = tournaments.filter((item: any) => item.tournamentFormat && capabilityFor(item.tournamentFormat)?.status !== 'ENABLED').map((item: any) => ({ tournamentId: String(item._id), format: item.tournamentFormat, status: item.status }));
  const duplicateParticipantKeys = participants.filter((item: any, index: number, rows: any[]) => rows.findIndex((candidate) => String(candidate.tournamentId) === String(item.tournamentId) && String(candidate.competitorKey || '') === String(item.competitorKey || '')) !== index && item.competitorKey);
  const report = {
    readOnly: true,
    generatedAt: new Date().toISOString(),
    counts: { tournaments: tournaments.length, participants: participants.length, states: states.length, organizations: organizations.length, matches: matches.length },
    legacyStateDocuments: states.filter((item: any) => !item.tournamentId || !item.competitorKey).length,
    legacyMatches: matches.filter((item: any) => !Array.isArray(item.competitors) || item.competitors.length === 0).length,
    organizationsWithDuplicateAssignments: organizationIssues,
    unsupportedFormats,
    duplicateParticipantKeys: duplicateParticipantKeys.map((item: any) => ({ tournamentId: String(item.tournamentId), competitorKey: item.competitorKey })),
  };
  console.log(JSON.stringify(report, null, 2));
};

run().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; }).finally(() => closeMongo().catch(() => undefined));
