import fs from 'node:fs/promises';
import path from 'node:path';
import { closeMongo, connectMongo } from '../config/mongodb.config.js';
import { mariaDbApi } from '../config/mariadb-api.config.js';
import { CatalogGameModel } from '../models/catalog-game.model.js';
import { TournamentModel } from '../models/tournament.model.js';
import { TournamentParticipantModel } from '../models/tournament-participant.model.js';
import { JudgeAssignmentModel } from '../models/judge-assignment.model.js';
import { JudgeOrganizationModel } from '../models/judge-organization.model.js';
import { MatchModel } from '../models/match.model.js';
import { UserModel } from '../models/user.model.js';
import { CompetitionAuditModel } from '../models/competition-audit.model.js';
import { CompetitivePublicationService } from '../services/competitive/publication.service.js';
import { capabilityIssues } from '../services/competitive/capabilities.service.js';
import { validateCompetitiveConfig } from '../validators/competitive-config.validator.js';
import { normalizeExternalParticipantIdentity } from '../utils/competitive-identities.js';

const EDITION = 'GAMERFEST_2026';
const APPLY = process.argv.includes('--apply');
const DRY_RUN = process.argv.includes('--dry-run') || !APPLY;
const ONLY = process.argv.find((argument) => argument.startsWith('--only='))?.slice('--only='.length) || null;
const BACKUP_DIR = path.resolve('database', '.gamerfest-bootstrap-backups');

type Modality = 'INDIVIDUAL' | 'TEAM';
type SeriesFormat = 'SINGLE_GAME' | 'BO1' | 'BO3' | 'BO5';
type ScoringMode = 'GAME_WINS' | 'ROUND_WINS' | 'MAP_WINS' | 'AGGREGATE_SCORE' | 'DIRECT_RESULT' | 'TARGET_SCORE' | 'BATTLE_ROYALE_POINTS';

const fold = (value: unknown) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const judgeAliases: Record<string, string[]> = {
  'fifa-26': ['sebastian santo'],
  'clash-royale': ['luis molina'],
  'dragon-ball-sparking-zero': ['esteban sandoval'],
  'mortal-kombat-xl': ['isaac martinez'],
  valorant: ['esteban sandoval', 'kevin anchatuña'],
  fortnite: ['luis molina'],
  'free-fire': ['christopher adrian guana chasipanta'],
  'king-of-fighters': ['deyvid hidalgo'],
  'smash-bros-ultimate': ['esteban sandoval'],
  'left-4-dead-2': ['alejandro torres', 'lenin anchatuña'],
  'cod-mobile': ['dilan mendoza', 'arturo falconi'],
  '40-cartas-fisicas': ['ronny bastidas'],
};

const knownNotes: Record<string, string[]> = {
  'fifa-26': ['El motor conserva la ida/vuelta como unidades agregadas; no crea dos calendarios independientes por cruce.'],
  'dragon-ball-sparking-zero': ['El cuadro principal se publica; el tercer puesto requiere un nodo de perdedores que el motor actual no genera.'],
  valorant: ['El cuadro principal se publica; el tercer puesto requiere un nodo de perdedores que el motor actual no genera.'],
  'smash-bros-ultimate': ['El cuadro principal se publica; el tercer puesto requiere un nodo de perdedores que el motor actual no genera.'],
  'cod-mobile': ['El cuadro principal se publica; el tercer puesto no está definido en el motor actual y los mapas de la final quedan para el juez.'],
  'king-of-fighters': ['No se publica el cuadro: la transición entre clasificación y fase final no está definida en el reglamento y falta el juez solicitado.'],
  'left-4-dead-2': ['Se sincronizan inscripciones y se deja la propuesta en borrador: el reglamento no define la estructura de llaves y falta un juez.'],
  '40-cartas-fisicas': ['La identidad de Ronny Bastidas no existe entre los jueces activos; se conserva la competición pública sin inventar una cuenta.'],
};

const placementPoints = () => {
  const points: Record<string, number> = {};
  for (let position = 1; position <= 50; position += 1) points[String(position)] = position === 1 ? 60 : position === 2 ? 53 : position === 3 ? 49 : 51 - position;
  return points;
};

const round = (order: number, seriesFormat: SeriesFormat, scoringUnit: 'GAME' | 'MAP' | 'ROUND' | 'LEG' | 'SESSION' | 'POINT', scoring?: Partial<Record<string, unknown>>, match?: Record<string, unknown>) => ({
  id: order === 1 ? 'preliminary' : `round-${order}`,
  order,
  match: { seriesFormat, winsRequired: seriesFormat === 'BO5' ? 3 : seriesFormat === 'BO3' ? 2 : 1, scoringUnit, ...match },
  ...(scoring ? { scoring } : {}),
});

const bracketConfig = (input: {
  modality: Modality;
  count: number;
  seriesFormat: SeriesFormat;
  scoringUnit: 'GAME' | 'MAP' | 'ROUND' | 'LEG' | 'POINT';
  scoringMode: ScoringMode;
  roundFormats?: SeriesFormat[];
  roundScoring?: Record<number, Partial<Record<string, unknown>>>;
  roundMatches?: Record<number, Record<string, unknown>>;
  team?: { playersPerTeam: number; maxSubstitutes: number; minimumPlayersToStart: number; allowSubstitutions: boolean; substitutionMoments: ('BEFORE_MATCH' | 'BETWEEN_UNITS')[] } | null;
  termination?: Record<string, unknown> | null;
  tieBreakers?: string[];
}) => {
  const rounds = (input.roundFormats || []).map((format, index) => round(index + 1, format, input.scoringUnit, input.roundScoring?.[index + 1], input.roundMatches?.[index + 1]));
  return {
    schemaVersion: 1 as const,
    participant: { kind: input.modality, capacityUnit: 'COMPETITOR' as const, maxEntries: input.count },
    team: input.team ?? null,
    format: { kind: 'SINGLE_ELIMINATION' as const, legs: 1 as const },
    defaults: {
      match: { competitorsPerMatch: 2, seriesFormat: input.seriesFormat, winsRequired: input.seriesFormat === 'BO5' ? 3 : input.seriesFormat === 'BO3' ? 2 : 1, scoringUnit: input.scoringUnit, roundsScorable: null, durationMinutes: null },
      scoring: { mode: input.scoringMode, points: { win: 3, draw: 0, loss: 0 }, allowDraw: false, targetScore: null, pointsByPlacement: null, pointsPerElimination: null, metrics: [] },
      classification: { tieBreakers: input.tieBreakers || ['DIRECT_RESULT'], qualifiers: null, qualifiedPerGroup: null, positionPoints: null },
      termination: input.termination ?? null,
    },
    phases: [{ id: 'main', kind: 'BRACKET' as const, order: 1, distribution: 'REPRODUCIBLE_DRAW' as const, seed: `${EDITION}:reproducible-draw`, rounds }],
  };
};

const configFor = (slug: string, modality: Modality, count: number) => {
  if (slug === 'fifa-26') return bracketConfig({ modality, count, seriesFormat: 'BO1', scoringUnit: 'GAME', scoringMode: 'DIRECT_RESULT', roundFormats: ['BO1', 'BO1', 'BO1', 'BO1', 'BO1', 'BO1'], roundScoring: { 4: { mode: 'AGGREGATE_SCORE' }, 5: { mode: 'AGGREGATE_SCORE' }, 6: { mode: 'AGGREGATE_SCORE' } }, roundMatches: { 4: { scoringUnit: 'LEG', roundsScorable: 2 }, 5: { scoringUnit: 'LEG', roundsScorable: 2 }, 6: { scoringUnit: 'LEG', roundsScorable: 2 } }, tieBreakers: ['AGGREGATE_SCORE', 'PENALTIES'] });
  if (slug === 'clash-royale') return bracketConfig({ modality, count, seriesFormat: 'BO1', scoringUnit: 'GAME', scoringMode: 'GAME_WINS', roundFormats: ['BO1', 'BO1', 'BO1', 'BO1', 'BO3', 'BO3', 'BO3'], tieBreakers: ['GAME_WINS', 'DIRECT_RESULT'] });
  if (slug === 'dragon-ball-sparking-zero') return bracketConfig({ modality, count, seriesFormat: 'BO1', scoringUnit: 'GAME', scoringMode: 'GAME_WINS', roundFormats: ['BO1', 'BO1', 'BO1', 'BO3', 'BO3', 'BO3'], tieBreakers: ['GAME_WINS', 'DIRECT_RESULT'] });
  if (slug === 'mortal-kombat-xl') return bracketConfig({ modality, count, seriesFormat: 'BO3', scoringUnit: 'GAME', scoringMode: 'GAME_WINS', roundFormats: ['BO3', 'BO3', 'BO3', 'BO3', 'BO3', 'BO3'], roundMatches: { 1: { durationMinutes: 99 }, 2: { durationMinutes: 99 }, 3: { durationMinutes: 99 }, 4: { durationMinutes: 99 }, 5: { durationMinutes: 99 }, 6: { durationMinutes: 99 } }, tieBreakers: ['GAME_WINS', 'DIRECT_RESULT'] });
  if (slug === 'valorant') return bracketConfig({ modality, count, seriesFormat: 'BO3', scoringUnit: 'MAP', scoringMode: 'MAP_WINS', team: { playersPerTeam: 5, maxSubstitutes: 0, minimumPlayersToStart: 4, allowSubstitutions: false, substitutionMoments: ['BEFORE_MATCH'] }, roundFormats: ['BO3', 'BO3', 'BO3', 'BO3', 'BO3', 'BO3'], tieBreakers: ['MAP_WINS', 'DIRECT_RESULT'] });
  if (slug === 'free-fire') return bracketConfig({ modality, count, seriesFormat: 'BO1', scoringUnit: 'GAME', scoringMode: 'DIRECT_RESULT', roundFormats: ['BO1', 'BO1', 'BO1', 'BO1', 'BO1', 'BO1'], tieBreakers: ['DIRECT_RESULT'] });
  if (slug === 'smash-bros-ultimate') return bracketConfig({ modality, count, seriesFormat: 'BO3', scoringUnit: 'GAME', scoringMode: 'GAME_WINS', roundFormats: ['BO3', 'BO3', 'BO3', 'BO3', 'BO3', 'BO3'], tieBreakers: ['GAME_WINS', 'DIRECT_RESULT'] });
  if (slug === 'cod-mobile') return bracketConfig({ modality, count, seriesFormat: 'BO3', scoringUnit: 'MAP', scoringMode: 'MAP_WINS', team: { playersPerTeam: 5, maxSubstitutes: 1, minimumPlayersToStart: 4, allowSubstitutions: true, substitutionMoments: ['BETWEEN_UNITS'] }, roundFormats: ['BO3', 'BO3', 'BO3', 'BO3', 'BO3', 'BO5'], tieBreakers: ['MAP_WINS', 'DIRECT_RESULT'] });
  if (slug === '40-cartas-fisicas') return bracketConfig({ modality, count, seriesFormat: 'SINGLE_GAME', scoringUnit: 'POINT', scoringMode: 'TARGET_SCORE', termination: { timeLimitMinutes: 40, timeLimitOutcome: 'HIGHER_SCORE', allowForfeit: true, allowDisqualification: true, allowArbitralDecision: true, maxAdditionalUnits: 1 }, team: { playersPerTeam: 2, maxSubstitutes: 0, minimumPlayersToStart: 2, allowSubstitutions: false, substitutionMoments: ['BEFORE_MATCH'] }, tieBreakers: ['TARGET_SCORE', 'HIGHER_SCORE', 'ARBITRAL_DECISION'] });
  if (slug === 'king-of-fighters') return bracketConfig({ modality, count, seriesFormat: 'BO3', scoringUnit: 'ROUND', scoringMode: 'ROUND_WINS', roundFormats: ['BO3', 'BO3', 'BO3', 'BO3', 'BO3', 'BO3'], tieBreakers: ['ROUND_WINS', 'DIRECT_RESULT'] });
  return bracketConfig({ modality, count, seriesFormat: 'BO1', scoringUnit: 'GAME', scoringMode: 'AGGREGATE_SCORE', roundFormats: ['BO1', 'BO1', 'BO1', 'BO1', 'BO1', 'BO1'], team: slug === 'left-4-dead-2' ? { playersPerTeam: 4, maxSubstitutes: 0, minimumPlayersToStart: 4, allowSubstitutions: false, substitutionMoments: ['BEFORE_MATCH'] } : null });
};

const fortniteConfig = (count: number) => ({
  schemaVersion: 1 as const,
  participant: { kind: 'INDIVIDUAL' as const, capacityUnit: 'COMPETITOR' as const, maxEntries: count },
  team: null,
  format: { kind: 'BATTLE_ROYALE' as const, legs: 1 as const },
  defaults: {
    match: { competitorsPerMatch: 100, seriesFormat: 'POINTS_WINDOW' as const, winsRequired: 1, scoringUnit: 'SESSION' as const, roundsScorable: null, durationMinutes: null },
    scoring: { mode: 'BATTLE_ROYALE_POINTS' as const, points: null, allowDraw: false, targetScore: null, pointsByPlacement: placementPoints(), pointsPerElimination: 2, metrics: ['MASTERY_VICTORIES', 'ELIMINATIONS', 'AVERAGE_PLACEMENT'] },
    classification: { tieBreakers: ['MASTERY_VICTORIES', 'ELIMINATIONS', 'AVERAGE_PLACEMENT'], qualifiers: null, qualifiedPerGroup: null, positionPoints: null },
    termination: null,
  },
  phases: [{ id: 'lobby', kind: 'LOBBY' as const, order: 1, lobbySize: 100, scoredMatches: 2, distribution: 'REPRODUCIBLE_DRAW' as const, seed: `${EDITION}:fortnite`, rounds: [] }],
});

const gameRules = (slug: string) => ({
  'fifa-26': 'Partido único en fases iniciales; ida y vuelta desde cuartos; 8 minutos; sin gol de visitante.',
  'clash-royale': 'Batalla amistosa 1 vs 1; nivel estandarizado 11; BO1 hasta octavos y BO3 desde cuartos.',
  'dragon-ball-sparking-zero': 'Selección libre de personajes; BO1 hasta octavos y BO3 desde cuartos.',
  'mortal-kombat-xl': 'BO3 de partidas; cada partida se gana con dos rondas; 99 segundos por ronda.',
  valorant: 'Equipos 5 vs 5; mínimo operativo de cuatro jugadores; todas las fases BO3 de mapas.',
  fortnite: 'Solo; dos partidas consecutivas; puntuación por posición más eliminaciones por 2.',
  'free-fire': 'Eliminación directa BO1; Duelo de Escuadras; sala personalizada; no Battle Royale.',
  'smash-bros-ultimate': 'BO3; siete minutos; cuatro vidas en preliminares y tres vidas desde octavos; objetos desactivados.',
  'cod-mobile': 'Equipos 5 vs 5; mínimo operativo cuatro; BO3 salvo gran final BO5; solo teléfonos móviles.',
  '40-cartas-fisicas': 'Parejas 2 vs 2; objetivo 40; máximo 40 minutos; empate con data adicional.',
  'king-of-fighters': 'BO3 de rondas; personajes prohibidos según reglamento; transición de clasificación pendiente.',
  'left-4-dead-2': 'Versus 4 vs 4; ambos equipos juegan supervivientes e infectados; estructura de llaves pendiente.',
}[slug] || 'Reglas pendientes de definición oficial.');

const isEligible = (value: unknown) => ['inscrito', 'asistido', 'active', 'activo'].includes(String(value ?? '').toLowerCase()) || value == null;

const loadExternalRows = async (game: any, modality: Modality) => {
  if (modality === 'TEAM') {
    const rows = await mariaDbApi.gameTeams(String(game.externalId));
    return (Array.isArray(rows) ? rows : []).map((row: any) => ({
      participantId: String(row.teamId ?? row.team_id ?? row.id ?? ''),
      registrationId: row.registrationId ?? row.registration_id ?? null,
      userId: row.userId ?? row.user_id ?? null,
      teamId: String(row.teamId ?? row.team_id ?? row.id ?? ''),
      name: row.teamName ?? row.team_name ?? row.name ?? 'Equipo',
      captainName: row.captainName ?? row.captain_name ?? null,
      members: Array.isArray(row.members) ? row.members : [],
      status: row.status ?? null,
    })).filter((row: any) => row.participantId && isEligible(row.status));
  }
  const rows: any[] = [];
  let page = 1;
  let total = 0;
  do {
    const result = await mariaDbApi.gameParticipants(String(game.externalId), { page, limit: 100 });
    rows.push(...(Array.isArray(result?.rows) ? result.rows : []));
    total = Number(result?.total || rows.length);
    page += 1;
  } while (rows.length < total && page <= 100);
  return rows.map((row: any) => ({
    participantId: String(row.participantId ?? row.participant_id ?? row.userId ?? row.user_id ?? row.id ?? ''),
    registrationId: row.registrationId ?? row.registration_id ?? null,
    userId: row.userId ?? row.user_id ?? null,
    teamId: row.teamId ?? row.team_id ?? null,
    name: row.name ?? 'Participante',
    captainName: null,
    members: [],
    status: row.status ?? null,
  })).filter((row: any) => row.participantId && isEligible(row.status));
};

const matchCounts = async (tournamentId: any) => {
  const matches: any[] = await MatchModel.find({ tournamentId }).select('status publicationState public result').lean();
  return {
    total: matches.length,
    official: matches.filter((item) => item.publicationState === 'OFFICIAL' || item.publicationState == null).length,
    public: matches.filter((item) => item.public).length,
    protected: matches.filter((item) => ['IN_PROGRESS', 'FINISHED'].includes(String(item.status)) || ['CONFIRMED', 'CORRECTED'].includes(String(item.result?.status))).length,
    withResults: matches.filter((item) => item.result).length,
  };
};

const findJudges = (slug: string, users: any[]) => {
  const aliases = judgeAliases[slug] || [];
  return aliases.map((alias) => {
    const wanted = fold(alias);
    const words = wanted.split(' ').filter(Boolean);
    return users.find((user) => {
      if (user.role !== 'JUDGE' || user.status !== 'ACTIVE') return false;
      const candidate = fold(`${user.firstName} ${user.lastName}`);
      return words.every((word) => candidate.split(' ').includes(word));
    }) || null;
  });
};

const tournamentFor = (tournaments: any[], gameId: any) => tournaments.filter((item) => String(item.gameId?._id || item.gameId) === String(gameId) && item.edition === EDITION && item.status !== 'CANCELLED').sort((a, b) => Number(b.publicationState === 'PUBLISHED') - Number(a.publicationState === 'PUBLISHED'))[0] || null;

const syncParticipants = async (tournament: any, game: any, rows: any[], actorId: any) => {
  const desired: any[] = rows.map((row) => {
    const identity = normalizeExternalParticipantIdentity({ participantType: tournament.modality, externalGameId: String(game.externalId), externalParticipantId: row.participantId, externalRegistrationId: row.registrationId, externalTeamId: row.teamId, responsibleExternalUserId: row.userId, displayName: row.name, captainName: row.captainName, memberNames: row.members });
    return { tournamentId: tournament._id, gameId: game._id, participantId: row.participantId, teamId: row.teamId || null, competitorKey: identity.competitorKey, participantType: tournament.modality, external: { source: 'MARIADB', externalGameId: String(game.externalId), externalParticipantId: row.participantId, externalRegistrationId: row.registrationId || null, externalTeamId: row.teamId || null, responsibleExternalUserId: row.userId || null }, snapshot: { displayName: identity.displayName, captainName: identity.captainName, memberNames: identity.memberNames }, selectionStatus: 'SELECTED', assignedBy: actorId };
  });
  const desiredIds = new Set(desired.map((row) => row.participantId));
  await TournamentParticipantModel.bulkWrite([
    ...desired.map((row) => ({ updateOne: { filter: { tournamentId: tournament._id, participantId: row.participantId }, update: { $set: row }, upsert: true } })),
    { updateMany: { filter: { tournamentId: tournament._id, participantId: { $nin: [...desiredIds] } }, update: { $set: { selectionStatus: 'REMOVED', assignedBy: actorId } } } },
  ] as any, { ordered: true });
  return desired.length;
};

const applyConfiguration = async (tournament: any, game: any, config: any, actorId: any, count: number) => {
  const externalLimit = Number.isInteger(game.source?.maxParticipants) ? game.source.maxParticipants : null;
  const externalUnit = tournament.modality === 'TEAM' ? 'COMPETITOR' : 'PLAYER';
  await TournamentModel.updateOne({ _id: tournament._id }, { $set: {
    updatedBy: actorId,
    maxParticipants: count,
    capacity: { policy: 'CUSTOM_LIMIT', externalLimit, externalUnit, externalSyncedAt: game.sync?.lastSyncedAt || null, customLimit: count, effectiveLimit: count },
    tournamentFormat: config.format.kind,
    scoringEngine: config.defaults.scoring.mode,
    scoringSystem: config.format.kind === 'BATTLE_ROYALE' ? 'POINTS' : 'SINGLE_ELIMINATION',
    competitionType: tournament.modality === 'TEAM' ? 'TEAM_VS_TEAM' : config.format.kind === 'BATTLE_ROYALE' ? 'BATTLE_ROYALE' : 'DUEL',
    competitiveConfiguration: config,
    competitiveConfigurationVersion: Number(tournament.competitiveConfigurationVersion || 0) + 1,
    competitiveConfig: { ...(tournament.competitiveConfig || {}), bootstrapEdition: EDITION, rulesSource: 'GAMERFEST_ESPE-L_2026', rules: gameRules(String(game.slug)), pendingDecisions: knownNotes[String(game.slug)] || [] },
    rules: gameRules(String(game.slug)),
  } });
};

const applyAssignment = async (tournament: any, judges: any[], actorId: any) => {
  const judgeIds = judges.filter(Boolean).map((judge) => judge._id);
  const status = judgeIds.length === (judgeAliases[String(tournament.gameId?.slug || '')] || []).length ? 'ASSIGNED' : 'INCOMPLETE';
  await JudgeAssignmentModel.findOneAndUpdate(
    { tournamentId: tournament._id },
    { $set: { judgeIds, leadJudgeId: judgeIds[0] || null, status, updatedBy: actorId }, $setOnInsert: { tournamentId: tournament._id, createdBy: actorId } },
    { upsert: true, new: true, runValidators: true },
  );
  return { judgeIds: judgeIds.map(String), status };
};

const prepareAndPublish = async (tournament: any, config: any, actorId: any, publish: boolean) => {
  const publication = new CompetitivePublicationService();
  const generated = await publication.generateInitial(String(tournament._id));
  const current = await JudgeOrganizationModel.findOne({ tournamentId: tournament._id }).select('version').lean();
  const saved = await publication.saveDraft(String(tournament._id), String(actorId), { ...generated.draft, expectedVersion: Number(current?.version || 0) });
  if (!publish) return { version: saved.organization.version, published: false, matchCount: 0 };
  const published = await publication.publish(String(tournament._id), Number(saved.organization.version));
  return { version: published.organization.publishedVersion, published: true, matchCount: published.matchIds.length, publicationRunId: published.publicationRunId };
};

const main = async () => {
  await connectMongo({ maxAttempts: 1, serverSelectionTimeoutMS: 8_000, connectTimeoutMS: 8_000, socketTimeoutMS: 8_000 });
  try {
    const [games, tournaments, users] = await Promise.all([
      CatalogGameModel.find({ active: true }).select('_id externalId slug source.maxParticipants supportedModalities sync').lean(),
      TournamentModel.find({ edition: EDITION }).populate('gameId', 'externalId slug source.maxParticipants supportedModalities sync').lean(),
      UserModel.find().select('_id firstName lastName role status').lean(),
    ]);
    const actor = users.find((user: any) => user.role === 'ADMIN' && user.status === 'ACTIVE');
    if (!actor) throw new Error('No existe un administrador activo para ejecutar el bootstrap.');
    const catalogByExternalId = new Map(games.map((game: any) => [String(game.externalId), game]));
    const results: any[] = [];
    const backupRows: any[] = [];
    let backupFile: string | null = null;
    if (APPLY) {
      await fs.mkdir(BACKUP_DIR, { recursive: true });
      backupFile = path.join(BACKUP_DIR, `bootstrap-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
      await fs.writeFile(backupFile, '[]', 'utf8');
    }
    const specs = [
      ['4', 'fifa-26'], ['5', 'clash-royale'], ['6', 'dragon-ball-sparking-zero'], ['7', 'mortal-kombat-xl'], ['2', 'valorant'], ['8', 'fortnite'], ['9', 'free-fire'], ['10', 'king-of-fighters'], ['11', 'smash-bros-ultimate'], ['3', 'left-4-dead-2'], ['1', 'cod-mobile'], ['12', '40-cartas-fisicas'],
    ] as const;
    const externalRowsBySlug = new Map<string, any[]>();
    const externalErrors = new Map<string, string>();
    await Promise.all(specs.map(async ([externalId, slug]) => {
      const game: any = catalogByExternalId.get(externalId);
      if (!game) return;
      try { externalRowsBySlug.set(slug, await loadExternalRows(game, game.supportedModalities.includes('TEAM') ? 'TEAM' : 'INDIVIDUAL')); }
      catch (error) { externalErrors.set(slug, error instanceof Error ? error.message : 'MARIADB_READ_FAILED'); }
    }));

    for (const [externalId, slug] of specs.filter(([, slug]) => !ONLY || slug === ONLY)) {
      try {
      const game: any = catalogByExternalId.get(externalId);
      if (!game) { results.push({ game: slug, status: 'PENDING', reason: 'CATALOG_GAME_NOT_FOUND' }); continue; }
      const modality: Modality = game.supportedModalities.includes('TEAM') ? 'TEAM' : 'INDIVIDUAL';
      const tournament: any = tournamentFor(tournaments, game._id);
      if (!tournament) { results.push({ game: slug, status: 'PENDING', reason: 'NON_CANCELLED_TOURNAMENT_NOT_FOUND' }); continue; }
      if (externalErrors.has(slug)) { results.push({ game: slug, tournamentId: String(tournament._id), status: 'PENDING', reason: externalErrors.get(slug) }); continue; }
      const rows = externalRowsBySlug.get(slug) || [];
      const judges = findJudges(slug, users);
      const counts = await matchCounts(tournament._id);
      const before = { tournament: { id: String(tournament._id), status: tournament.status, publicationState: tournament.publicationState, maxParticipants: tournament.maxParticipants, capacity: tournament.capacity }, assignment: await JudgeAssignmentModel.findOne({ tournamentId: tournament._id }).lean(), participants: await TournamentParticipantModel.find({ tournamentId: tournament._id }).lean(), organization: await JudgeOrganizationModel.findOne({ tournamentId: tournament._id }).lean(), matches: await MatchModel.find({ tournamentId: tournament._id }).lean() };
      backupRows.push({ game: slug, ...before });
      if (backupFile) await fs.writeFile(backupFile, JSON.stringify(backupRows, null, 2), 'utf8');
      const config = slug === 'fortnite' ? fortniteConfig(rows.length) : configFor(slug, modality, rows.length);
      const validation = validateCompetitiveConfig(config);
      const issues = [...validation.issues, ...(validation.config ? capabilityIssues(validation.config) : [])].filter((item: any) => item.severity !== 'WARNING');
      const unresolvedJudges = judges.filter((judge) => !judge).length;
      const proposalOnly = ['king-of-fighters', 'left-4-dead-2'].includes(slug);
      const row: any = { game: slug, tournamentId: String(tournament._id), judges: judges.filter(Boolean).map((judge) => `${judge.firstName} ${judge.lastName}`), unresolvedJudges, participants: rows.length, teams: modality === 'TEAM' ? rows.length : 0, capacity: rows.length, existing: { status: tournament.status, publicationState: tournament.publicationState, ...counts }, issues: issues.map((item: any) => item.code), notes: knownNotes[slug] || [], status: 'PENDING' as string };
      if (issues.length) { row.status = 'ERROR'; row.reason = 'INVALID_COMPETITIVE_CONFIGURATION'; results.push(row); continue; }
      if (DRY_RUN) { row.status = proposalOnly ? 'PENDING_PROPOSAL' : 'READY_TO_APPLY'; results.push(row); continue; }
      if (counts.protected > 0) { row.status = 'PENDING_PROTECTED_MATCHES'; row.reason = 'PROTECTED_OFFICIAL_ACTIVITY'; results.push(row); continue; }
      await syncParticipants(tournament, game, rows, actor._id);
      await applyConfiguration(tournament, game, config, actor._id, rows.length);
      const assignment = await applyAssignment(tournament, judges, actor._id);
      await CompetitionAuditModel.create({ tournamentId: tournament._id, actorId: actor._id, action: 'GAMERFEST_BOOTSTRAP_APPLIED', before: { selected: before.participants.length, status: before.tournament.status, publicationState: before.tournament.publicationState }, after: { selected: rows.length, capacity: rows.length, assignment } });
      if (proposalOnly) { row.status = 'APPLIED_DRAFT_ONLY'; results.push(row); continue; }
      const published = await prepareAndPublish(tournament, config, actor._id, true);
      row.status = 'PUBLISHED';
      row.organizationVersion = published.version;
      row.matches = published.matchCount;
      row.publicationRunId = published.publicationRunId;
      results.push(row);
      } catch (error) {
        results.push({ game: slug, status: 'ERROR', reason: error instanceof Error ? error.message : 'BOOTSTRAP_OPERATION_FAILED' });
      }
    }
    const missingAdditionalGames = ['tetris', 'snake', 'pacman', 'metal-slug'].map((game) => ({ game, status: 'PENDING', reason: 'NO_MARIADB_OR_MONGO_CATALOG_GAME' }));
    if (APPLY) {
      console.log(JSON.stringify({ mode: 'apply', actorId: String(actor._id), backupFile, results: [...results, ...missingAdditionalGames] }, null, 2));
    } else {
      console.log(JSON.stringify({ mode: 'dry-run', actorId: String(actor._id), results: [...results, ...missingAdditionalGames] }, null, 2));
    }
  } finally { await closeMongo(); }
};

void main().catch(async (error) => { console.error(error instanceof Error ? error.message : error); await closeMongo().catch(() => undefined); process.exitCode = 1; });
