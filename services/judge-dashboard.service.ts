import mongoose from 'mongoose';
import { AppError } from '../errors/app.error.js';
import { CatalogGameModel } from '../models/catalog-game.model.js';
import { JudgeAssignmentModel } from '../models/judge-assignment.model.js';
import { MatchModel } from '../models/match.model.js';
import { TournamentModel } from '../models/tournament.model.js';
import { TournamentTemplateModel } from '../models/tournament-template.model.js';
import { JudgeParticipantStateModel } from '../models/judge-participant-state.model.js';
import { GameConfigurationVersionModel } from '../models/game-configuration-version.model.js';
import { TournamentParticipantModel } from '../models/tournament-participant.model.js';
import { JudgeOrganizationModel } from '../models/judge-organization.model.js';
import { mariaDbApi } from '../config/mariadb-api.config.js';
import { cloudinary, cloudinaryConfigured } from '../config/cloudinary.config.js';
import { ConfigModel } from '../models/config.model.js';
import { CompetitionQuotaModel } from '../models/competition-quota.model.js';
import { CompetitionAuditModel } from '../models/competition-audit.model.js';
import { UserModel } from '../models/user.model.js';
import { RoomModel } from '../models/room.model.js';
import { RoomReservationModel } from '../models/room-reservation.model.js';
import { scoringEngineFactory } from './scoring/scoring-engine.factory.js';
import { normalizeExternalParticipantIdentity } from '../utils/competitive-identities.js';
import { CompetitivePublicationService } from './competitive/publication.service.js';
import { CompetitiveResultService } from './competitive/competitive-result.service.js';
import { evaluateLifecycleOperation, lifecycleOperationPolicies } from './competitive/lifecycle-policy.service.js';
import { capabilityIssues } from './competitive/capabilities.service.js';
import { adaptLegacyTournamentConfig, validateCompetitiveConfig } from '../validators/competitive-config.validator.js';
import { capacityUnitForModalities, resolveCompetitionCapacity } from '../utils/competition-capacity.js';
import type { JudgeListQuery } from '../validators/judge-dashboard.validator.js';

const gameFields = 'source.name source.genre source.platform source.description source.images source.maxParticipants content.displayName content.shortDescription content.description content.trailerUrl content.cover content.banner slug supportedModalities externalId competitiveConfig competitiveConfigVersion sync.lastSyncedAt';

const supportedMatchFormats = new Set([1, 3, 5]);

function matchFormatFromConfig(config: any, fallback = 'BO1') {
  const bestOf = Number(config?.bestOf);
  return supportedMatchFormats.has(bestOf) ? `BO${bestOf}` : fallback;
}

function eliminationPhase(size: number, roundIndex: number, rounds: number) {
  const remainingMatches = size / (2 ** (roundIndex + 1));
  if (roundIndex === rounds - 1 || remainingMatches === 1) return 'FINAL';
  if (remainingMatches === 2) return 'SEMI_FINAL';
  if (remainingMatches === 4) return 'QUARTER_FINAL';
  if (remainingMatches === 8) return 'ROUND_OF_16';
  if (remainingMatches === 16) return 'ROUND_OF_32';
  if (remainingMatches === 32) return 'ROUND_OF_64';
  return null;
}

function eliminationMatchFormat(tournament: any, size: number, roundIndex: number, rounds: number) {
  const phase = eliminationPhase(size, roundIndex, rounds);
  const overrides = Array.isArray(tournament.competitiveConfig?.phaseOverrides) ? tournament.competitiveConfig.phaseOverrides : [];
  const override = phase ? overrides.find((item: any) => item?.phase === phase)?.config : null;
  return matchFormatFromConfig(override || tournament.competitiveConfig?.defaultMatchConfig);
}
const activeAssignment = (userId: string) => ({ judgeIds: userId, status: { $in: ['ASSIGNED', 'INCOMPLETE'] } });
const slugify = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const allowedRichTextTags = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li']);
const operationalMatchState = { $or: [{ publicationState: 'OFFICIAL' }, { publicationState: { $exists: false } }] };
const sanitizeRichText = (value: unknown) => String(value ?? '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/\s+on[a-z-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/\s+(?:href|src)\s*=\s*(?:"[^\"]*"|'[^']*'|[^\s>]+)/gi, '').replace(/<(\/?)([a-z0-9]+)(?:\s[^>]*)?>/gi, (match, closing, tag) => allowedRichTextTags.has(String(tag).toLowerCase()) ? `<${closing}${String(tag).toLowerCase()}>` : '');
export const normalizeCompetitionLogistics = (value: any) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const { location: _legacyLocation, ...rest } = value;
  return rest;
};

const gameView = (game: any) => ({ id: String(game._id), externalId: String(game.externalId), name: game.content?.displayName ?? game.source?.name, shortDescription: game.content?.shortDescription ?? null, description: game.content?.description ?? game.content?.shortDescription ?? game.source?.description ?? null, trailerUrl: game.content?.trailerUrl ?? null, genre: game.source?.genre ?? null, platform: game.source?.platform ?? null, slug: game.slug, modality: game.supportedModalities ?? [], cover: game.content?.cover?.url ?? game.source?.images?.cover?.url ?? null, banner: game.content?.banner?.url ?? game.source?.images?.banner?.url ?? null, gallery: (game.content?.gallery || []).map((item: any) => item?.url).filter(Boolean), externalCapacity: { value: game.source?.maxParticipants ?? null, unit: capacityUnitForModalities(game.supportedModalities), syncedAt: game.sync?.lastSyncedAt ?? null, source: 'MARIADB' }, competitiveConfig: game.competitiveConfig ?? null, competitiveConfigVersion: Number(game.competitiveConfigVersion || 0) });
const tournamentCapacity = (tournament: any) => {
  const capacity = tournament.capacity || {};
  const gameLimit = tournament.gameId?.source?.maxParticipants ?? null;
  const inherited = capacity.policy ? capacity.policy !== 'CUSTOM_LIMIT' : tournament.maxParticipants == null;
  const externalUnit = capacity.externalUnit ?? capacityUnitForModalities(tournament.gameId?.supportedModalities);
  return {
    policy: inherited ? 'INHERIT_EXTERNAL' : 'CUSTOM_LIMIT',
    externalLimit: capacity.externalLimit ?? gameLimit,
    externalUnit,
    externalSyncedAt: capacity.externalSyncedAt ?? tournament.gameId?.sync?.lastSyncedAt ?? null,
    customLimit: capacity.customLimit ?? (!inherited ? tournament.maxParticipants ?? null : null),
    effectiveLimit: inherited && externalUnit !== 'UNKNOWN' ? gameLimit : inherited ? null : capacity.customLimit ?? tournament.maxParticipants ?? null,
  };
};
const tournamentView = (tournament: any, assignment?: any, metadata: any = {}) => { const capacity = tournamentCapacity(tournament); return { id: String(tournament._id), name: tournament.name, edition: tournament.edition ?? null, status: tournament.status, visibility: tournament.archivedAt ? 'ARCHIVED' : tournament.publicationState === 'PUBLISHED' ? 'PUBLIC' : 'INTERNAL', publicVisibility: tournament.archivedAt ? false : tournament.publicationState === 'PUBLISHED', publicationState: tournament.publicationState ?? 'DRAFT', archivedAt: tournament.archivedAt ?? null, modality: tournament.modality, eventMode: tournament.eventMode ?? null, logistics: tournament.logistics ?? null, competitionType: tournament.competitionType ?? null, tournamentFormat: tournament.tournamentFormat ?? null, scoringEngine: tournament.scoringEngine ?? null, maxParticipants: capacity.effectiveLimit, capacity, competitiveConfig: tournament.competitiveConfig ?? null, competitiveConfiguration: tournament.competitiveConfiguration ?? null, description: tournament.description ?? '', startsAt: tournament.startsAt ?? null, registrationEndsAt: tournament.registrationEndsAt ?? null, rules: tournament.rules || null, cancellationReason: tournament.cancellationReason ?? null, lastUpdatedAt: tournament.updatedAt ?? null, selectedCompetitorsCount: metadata.selectedCompetitorsCount ?? null, officialMatchesCount: metadata.officialMatchesCount ?? null, reservationsCount: metadata.reservationsCount ?? null, game: tournament.gameId ? gameView(tournament.gameId) : null, assignment: assignment ? { status: assignment.status, isLead: String(assignment.leadJudgeId ?? '') === String(assignment._judgeId ?? '') } : null }; };
const organizationView = (organization: any, tournament: any) => ({
  id: organization?._id ? String(organization._id) : null,
  competitionId: String(tournament._id),
  participantType: tournament.modality,
  format: tournament.tournamentFormat,
  matchFormat: matchFormatFromConfig(tournament.competitiveConfig?.defaultMatchConfig),
  participantIds: organization?.participantIds?.map(String) ?? [],
  configuration: organization?.configuration ?? {},
  phases: organization?.phases ?? [],
  nodes: organization?.nodes ?? [],
  phaseInstances: organization?.phases ?? [],
  assignments: organization?.assignments ?? [],
  edges: organization?.edges ?? [],
  schemaVersion: Number(organization?.schemaVersion ?? 1),
  configurationVersion: Number(organization?.configurationVersion ?? 0),
  status: organization?.status ?? 'DRAFT',
  publicationState: organization?.publicationState ?? 'DRAFT',
  publicationRunId: organization?.publicationRunId ?? null,
  publishedVersion: organization?.publishedVersion ?? null,
  version: Number(organization?.version ?? 0),
  timeZone: 'America/Guayaquil',
  updatedAt: organization?.updatedAt ?? null,
  publishedAt: organization?.publishedAt ?? null,
});

const effectiveCompetitiveConfiguration = (tournament: any) => {
  try {
    return tournament.competitiveConfiguration || (tournament.competitiveConfig ? adaptLegacyTournamentConfig({
      modality: tournament.modality,
      tournamentFormat: tournament.tournamentFormat,
      scoringEngine: tournament.scoringEngine,
      maxParticipants: tournament.maxParticipants,
      competitiveConfig: tournament.competitiveConfig,
    }) : null);
  } catch {
    return null;
  }
};

export const competitionPreparation = (tournament: any, organization: any, selectedCompetitorsCount: number, officialMatchesCount: number, reservationsCount: number) => {
  const configuration = effectiveCompetitiveConfiguration(tournament);
  const validation = configuration ? validateCompetitiveConfig(configuration) : { config: null, issues: [] };
  const validationIssues = [...(validation.issues || []), ...(validation.config ? capabilityIssues(validation.config) : [])].filter((item: any) => !('severity' in item) || item.severity !== 'WARNING');
  const configurationReady = Boolean(validation.config && validationIssues.length === 0);
  const participantsReady = selectedCompetitorsCount >= 2;
  const organizationReady = Boolean(organization?.nodes?.length || organization?.assignments?.length || organization?.publishedVersion);
  const schedulingRequired = ['PRESENCIAL', 'HIBRIDA'].includes(String(tournament.eventMode)) && officialMatchesCount > 0;
  const schedulingReady = !schedulingRequired || reservationsCount >= officialMatchesCount;
  const publicationReady = tournament.publicationState === 'PUBLISHED' || tournament.officialOrganizationVersion != null;
  const stages = [
    { key: 'configuration', label: 'Configuración válida', ready: configurationReady, required: true },
    { key: 'participants', label: 'Participantes seleccionados', ready: participantsReady, required: true },
    { key: 'organization', label: 'Estructura organizada', ready: organizationReady, required: true },
    { key: 'scheduling', label: 'Programación', ready: schedulingReady, required: schedulingRequired },
    { key: 'publication', label: 'Publicación', ready: publicationReady, required: true },
  ];
  const next = stages.find((stage) => stage.required && !stage.ready);
  const requiredStages = stages.filter((stage) => stage.required);
  return { stages, completed: requiredStages.filter((stage) => stage.ready).length, total: requiredStages.length, nextStep: next?.key || 'results', nextLabel: next?.label || (officialMatchesCount ? 'Consultar partidas' : 'Gestionar resultados') };
};

export class JudgeDashboardService {
  private readonly competitivePublication = new CompetitivePublicationService();
  private readonly competitiveResult = new CompetitiveResultService();

  private async audit(input: { tournamentId: any; actorId: string; action: string; matchId?: any; reason?: string | null; before?: any; after?: any }) {
    await CompetitionAuditModel.create(input);
  }
  private async assignedRows(userId: string) {
    const assignments: any[] = await JudgeAssignmentModel.find(activeAssignment(userId)).select('tournamentId judgeIds leadJudgeId status').lean();
    const tournamentIds = assignments.map((item) => item.tournamentId);
    const filter = tournamentIds.length
      ? { $or: [{ _id: { $in: tournamentIds } }, { createdBy: userId }] }
      : { createdBy: userId };
    const tournaments = await TournamentModel.find(filter).populate('gameId', gameFields).sort({ startsAt: 1, createdAt: -1 }).lean();
    return { assignments, tournaments };
  }

  private async operationalRows(userId: string) {
    const rows = await this.assignedRows(userId);
    return { ...rows, tournaments: rows.tournaments.filter((item: any) => item.status !== 'CANCELLED') };
  }

  private async officialMatches(tournamentId: any) {
    return MatchModel.find({ tournamentId, ...operationalMatchState }).select('status result publicationState').lean();
  }

  private async lifecyclePolicy(tournament: any, organization?: any) {
    const matches = await this.officialMatches(tournament._id);
    return lifecycleOperationPolicies({
      tournamentStatus: tournament.status,
      publicationState: tournament.publicationState,
      hasOfficialOrganization: tournament.officialOrganizationVersion != null || tournament.publicationState === 'PUBLISHED',
      hasOrganization: Boolean(organization?.nodes?.length || organization?.assignments?.length),
      officialMatches: matches,
    });
  }

  private assignmentFor(assignments: any[], tournamentId: string, userId: string) {
    const assignment = assignments.find((item) => String(item.tournamentId) === String(tournamentId));
    if (!assignment) return { tournamentId, judgeIds: [userId], leadJudgeId: userId, status: 'ASSIGNED', _judgeId: userId };
    return { ...assignment, _judgeId: userId };
  }

  private async assignedTournament(userId: string, tournamentId: string) {
    const { assignments, tournaments } = await this.assignedRows(userId);
    const tournament = tournaments.find((item: any) => String(item._id) === String(tournamentId));
    if (!tournament) throw new AppError(404, 'Competición no encontrada o no asignada.');
    return { tournament, assignment: this.assignmentFor(assignments, tournamentId, userId) };
  }

  private async assignedGame(userId: string, gameId: string) {
    const { tournaments } = await this.assignedRows(userId);
    const game = await CatalogGameModel.findById(gameId).lean();
    if (!game) throw new AppError(404, 'Videojuego no encontrado.');
    const tournamentsForGame = tournaments.filter((item: any) => String(item.gameId?._id) === String(game._id));
    if (!tournamentsForGame.length) throw new AppError(403, 'No tienes asignación activa para este videojuego.');
    return { game, tournaments: tournamentsForGame };
  }

  private async competitionLimit() {
    const config: any = await ConfigModel.findOne({ key: 'judge_unfinished_competitions_limit', isActive: true }).select('+value').lean();
    const value = Number(config?.value);
    return Number.isInteger(value) && value > 0 && value <= 100 ? value : 2;
  }

  private async reconcileCompetitionQuota(gameId: any, edition: string) {
    const activeCount = await TournamentModel.countDocuments({ gameId, edition, status: { $nin: ['FINISHED', 'CANCELLED'] } });
    try {
      await CompetitionQuotaModel.updateOne(
        { gameId, edition },
        { $set: { activeCount }, $setOnInsert: { gameId, edition } },
        { upsert: true },
      );
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
      await CompetitionQuotaModel.updateOne({ gameId, edition }, { $set: { activeCount } });
    }
    return activeCount;
  }

  private async reserveCompetitionQuota(gameId: any, edition: string, limit: number) {
    await this.reconcileCompetitionQuota(gameId, edition);
    const reserved = await CompetitionQuotaModel.findOneAndUpdate({ gameId, edition, activeCount: { $lt: limit } }, { $inc: { activeCount: 1 } }, { new: true }).lean();
    if (!reserved) throw new AppError(409, `Se alcanzó el límite de ${limit} competiciones no finalizadas para este videojuego y edición.`);
    return true;
  }

  private async releaseCompetitionQuota(gameId: any, edition: string) {
    await this.reconcileCompetitionQuota(gameId, edition);
  }

  private async statsForGame(game: any) { try { return await mariaDbApi.gameStats(String(game.externalId)); } catch { return null; } }

  private async externalCompetitionRows(tournament: any, search?: string) {
    const game: any = tournament.gameId;
    const externalId = String(game?.externalId ?? '').trim();
    if (!/^\d+$/.test(externalId)) throw new AppError(422, 'El videojuego no tiene un identificador externo de MariaDB válido.');
    if (tournament.modality === 'TEAM') {
      const rows = await mariaDbApi.gameTeams(externalId);
      if (!Array.isArray(rows)) throw new AppError(502, 'El servicio MariaDB devolvió una respuesta inválida para los equipos.');
      return rows;
    }
    // MariaDB-Service accepts at most 100 rows per request.
    const rows: any[] = [];
    let page = 1;
    let total = 0;
    do {
      const result = await mariaDbApi.gameParticipants(externalId, { page, limit: 100, search });
      if (!result || !Array.isArray(result.rows) || !Number.isFinite(Number(result.total))) {
        throw new AppError(502, 'El servicio MariaDB devolvió una respuesta inválida para los participantes.');
      }
      rows.push(...result.rows);
      total = Number(result.total);
      page += 1;
    } while (rows.length < total && page <= 100);
    return rows;
  }

  private normalizeCompetitionRows(tournament: any, rows: any[]) {
    const isTeam = tournament.modality === 'TEAM';
    const byId = new Map<string, any>();
    for (const row of rows) {
      const id = String(isTeam
        ? row.teamId ?? row.team_id ?? row.participantId ?? row.id ?? ''
        : row.participantId ?? row.userId ?? row.user_id ?? row.id ?? '');
      if (!id || byId.has(id)) continue;
      byId.set(id, {
        participantId: id,
        registrationId: row.registrationId ?? row.registration_id ?? null,
        userId: row.userId ?? row.user_id ?? null,
        teamId: isTeam ? id : (row.teamId ?? row.team_id ?? null),
        name: row.name ?? row.teamName ?? row.team_name ?? 'Participante',
        nickname: row.nickname ?? null,
        avatar: row.avatar ?? null,
        teamName: row.teamName ?? row.team_name ?? null,
        captainName: row.captainName ?? row.captain_name ?? null,
        members: Array.isArray(row.members) ? row.members : null,
        responsibleExternalUserId: row.userId ?? row.user_id ?? null,
        status: row.status ?? null,
        eligible: row.status == null || ['inscrito', 'asistido', 'active', 'ACTIVE'].includes(String(row.status).toLowerCase()),
      });
    }
    return [...byId.values()];
  }

  async dashboard(userId: string, gameId?: string) {
    const { assignments, tournaments } = await this.assignedRows(userId);
    const detailedCompetitions = await this.competitions(userId);
    const uniqueGames = [...new Map(tournaments.map((item: any) => [String(item.gameId?._id), item.gameId])).values()].filter(Boolean);
    const stats = await Promise.all(uniqueGames.map(async (game: any) => ({ game: gameView(game), stats: await this.statsForGame(game), competitions: detailedCompetitions.filter((item: any) => String(item.game?.id) === String(game._id)) })));
    const scopedTournaments = gameId ? tournaments.filter((item: any) => String(item.gameId?._id) === String(gameId)) : tournaments;
    const scopedStats = gameId ? stats.filter((item: any) => String(item.game.id) === String(gameId)) : stats;
    const tournamentIds = scopedTournaments.map((item: any) => item._id);
    const matches: any[] = tournamentIds.length ? await MatchModel.find({ tournamentId: { $in: tournamentIds }, ...operationalMatchState }).sort({ startsAt: 1, number: 1 }).limit(100).lean() : [];
    const activeStatuses = new Set(['OPEN', 'CHECK_IN', 'READY', 'IN_PROGRESS', 'PAUSED']);
    return { user: { id: userId }, assignedGames: stats, competitions: detailedCompetitions, metrics: { participantsConfirmed: scopedStats.reduce((sum, item) => sum + Number(item.stats?.totalEligibleParticipants ?? item.stats?.totalEligibleTeams ?? 0), 0), participantsPresent: null, activeCompetitions: scopedTournaments.filter((item: any) => activeStatuses.has(item.status)).length, pendingMatches: matches.filter((match) => ['SCHEDULED', 'PREPARING', 'IN_PROGRESS'].includes(match.status)).length, finishedMatches: matches.filter((match) => match.status === 'FINISHED').length }, nextMatches: matches.slice(0, 8) };
  }

  async games(userId: string) {
    const detailedCompetitions = await this.competitions(userId);
    const grouped = new Map<string, any>();
    for (const competition of detailedCompetitions as any[]) { const game = competition.game; if (!game) continue; const key = String(game.id); const current = grouped.get(key) ?? { game, competitions: [], stats: null }; current.competitions.push(competition); grouped.set(key, current); }
    return Promise.all([...grouped.values()].map(async (item) => ({ ...item, stats: await this.statsForGame(await CatalogGameModel.findById(item.game.id).lean()) })));
  }

  async participants(userId: string, gameId: string, query: JudgeListQuery) {
    const { game } = await this.assignedGame(userId, gameId);
    const teamMode = Array.isArray(game.supportedModalities) && game.supportedModalities.some((modality: any) => modality === 'TEAM') && (query.modality === 'TEAM' || (!query.modality && game.supportedModalities.length === 1));
    const [result, attendanceRows, gameStats] = await Promise.all([
      teamMode
        ? mariaDbApi.gameTeams(String(game.externalId)).then((teamRows) => {
          const normalized = teamRows.map((row: any) => ({
            participantId: String(row.teamId ?? row.team_id ?? row.id ?? ''),
            userId: row.userId ?? row.user_id ?? null,
            registrationId: row.registrationId ?? row.registration_id ?? null,
            name: row.teamName ?? row.team_name ?? 'Equipo',
            nickname: null,
            email: null,
            phone: null,
            competitiveId: null,
            avatar: null,
            status: row.status ?? null,
            teamId: String(row.teamId ?? row.team_id ?? row.id ?? ''),
            teamName: row.teamName ?? row.team_name ?? 'Equipo',
            captainName: row.captainName ?? row.captain_name ?? null,
            members: Array.isArray(row.members) ? row.members : null,
          })).filter((row: any) => row.participantId);
          const needle = query.search?.toLowerCase();
          const filtered = needle ? normalized.filter((row: any) => `${row.name} ${row.captainName || ''}`.toLowerCase().includes(needle)) : normalized;
          const start = (query.page - 1) * query.limit;
          return { rows: filtered.slice(start, start + query.limit), total: filtered.length };
        })
        : mariaDbApi.gameParticipants(String(game.externalId), { page: query.page, limit: query.limit, search: query.search }),
      JudgeParticipantStateModel.aggregate([{ $match: { gameId: game._id } }, { $group: { _id: '$attendance', total: { $sum: 1 } } }]),
      this.statsForGame(game),
    ]);
    const rows = result.rows;
    const participantIds = rows.map((row) => row.participantId).filter(Boolean);
    const states: any[] = await JudgeParticipantStateModel.find({ gameId: game._id, participantId: { $in: participantIds } }).lean();
    const stateByParticipant = new Map(states.map((state) => [String(state.participantId), state]));
    const data = rows.map((row) => {
      const participantId = row.participantId;
      const state = stateByParticipant.get(participantId);
      const registrationStatus = String(row.status || '').toLowerCase();
      const calculatedEligibility = ['inscrito', 'asistido'].includes(registrationStatus) ? 'ELIGIBLE' : 'REVIEW';
      return {
        participantId,
        userId: row.userId,
        registrationId: row.registrationId,
        name: row.name,
        nickname: row.nickname,
        email: row.email,
        phone: row.phone,
        competitiveId: row.competitiveId,
        avatar: row.avatar,
        status: row.status,
        teamId: row.teamId,
        teamName: row.teamName,
        team_name: row.teamName,
        captainName: row.captainName,
        captain_name: row.captainName,
        members: row.members,
        attendance: state?.attendance || 'PENDING',
        eligibility: state?.eligibility || calculatedEligibility,
        competitiveStatus: state?.competitiveStatus || 'ELIGIBLE',
        reason: state?.reason || null,
        stateReason: state?.reason || null,
        updatedAt: state?.updatedAt || null,
      };
    });
    const attendance = Object.fromEntries(attendanceRows.map((item: any) => [String(item._id), Number(item.total)]));
    const total = Number(result.total || 0);
    const eligible = gameStats?.totalEligibleParticipants ?? gameStats?.totalEligibleTeams ?? null;
    return { data, pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) }, stats: { total, eligible: eligible === null ? null : Number(eligible), present: attendance.PRESENT || 0, absent: attendance.ABSENT || 0, pending: Math.max(0, total - (attendance.PRESENT || 0) - (attendance.ABSENT || 0)) } };
  }
  async updateGame(userId: string, gameId: string, input: any) { const { game } = await this.assignedGame(userId, gameId); const content = input.content || {}; const set: any = { updatedBy: userId }; for (const key of ['shortDescription', 'description', 'trailerUrl']) if (Object.prototype.hasOwnProperty.call(content, key)) set[`content.${key}`] = content[key]; if (Object.keys(set).length === 1) return gameView(game); const updated = await CatalogGameModel.findByIdAndUpdate(game._id, { $set: set }, { new: true, runValidators: true }).lean(); if (!updated) throw new AppError(404, 'Videojuego no encontrado.'); return gameView(updated); }
  async updateGameConfiguration(userId: string, gameId: string, input: any) {
    const { game, tournaments } = await this.assignedGame(userId, gameId);
    if (tournaments.some((item: any) => item.status !== 'DRAFT')) throw new AppError(409, 'Las reglas están bloqueadas porque existe una competición que ya no está en borrador.');
    const currentConfig = game.competitiveConfig && typeof game.competitiveConfig === 'object' && !Array.isArray(game.competitiveConfig) ? game.competitiveConfig : {};
    const nextConfig = input.competitiveConfig === null ? null : { ...currentConfig, ...input.competitiveConfig };
    if (nextConfig && typeof nextConfig.rules === 'string') nextConfig.rules = sanitizeRichText(nextConfig.rules);
    const version = Number(game.competitiveConfigVersion || 0) + 1;
    const updated = await CatalogGameModel.findByIdAndUpdate(game._id, { $set: { competitiveConfig: nextConfig, competitiveConfigVersion: version, updatedBy: userId } }, { new: true, runValidators: true }).lean();
    if (!updated) throw new AppError(404, 'Videojuego no encontrado.');
    await GameConfigurationVersionModel.create({ gameId: game._id, version, competitiveConfig: nextConfig || {}, changedBy: userId });
    return gameView(updated);
  }
  async updateGameMedia(userId: string, gameId: string, input: any) {
    const { game } = await this.assignedGame(userId, gameId);
    if (!cloudinaryConfigured) throw new AppError(503, 'El almacenamiento de imágenes no está configurado.');
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(input.dataUri);
    if (!match) throw new AppError(422, 'La imagen debe ser JPEG, PNG o WebP.');
    const buffer = Buffer.from(match[2].replace(/\s/g, ''), 'base64');
    if (buffer.length > 5 * 1024 * 1024) throw new AppError(422, 'La imagen no puede superar 5 MB.');
    const signature = match[1].toLowerCase() === 'image/jpeg' ? buffer.subarray(0, 3).toString('hex') === 'ffd8ff' : match[1].toLowerCase() === 'image/png' ? buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' : buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!signature) throw new AppError(422, 'La firma del archivo no coincide con su tipo.');
    const uploaded = await cloudinary.uploader.upload(input.dataUri, { folder: 'gamerfest/games', public_id: `${game.slug}-${input.kind}`, resource_type: 'image', overwrite: true, invalidate: true });
    const updated = await CatalogGameModel.findByIdAndUpdate(game._id, { $set: { [`content.${input.kind}`]: { url: uploaded.secure_url, publicId: uploaded.public_id, origin: 'CLOUDINARY' }, updatedBy: userId } }, { new: true, runValidators: true }).lean();
    if (!updated) { await cloudinary.uploader.destroy(uploaded.public_id, { resource_type: 'image' }); throw new AppError(404, 'Videojuego no encontrado.'); }
    return gameView(updated);
  }
  async updateParticipantState(userId: string, gameId: string, participantId: string, input: any) { const { game } = await this.assignedGame(userId, gameId); if (input.competitiveStatus === 'DISQUALIFIED' && !input.reason?.trim()) throw new AppError(422, 'La descalificación requiere un motivo.'); const state = await JudgeParticipantStateModel.findOneAndUpdate({ gameId: game._id, participantId }, { $set: { ...input, gameId: game._id, participantId, updatedBy: userId } }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }).lean(); return state; }
  async updateParticipantsState(userId: string, gameId: string, input: any) { const { game } = await this.assignedGame(userId, gameId); if (input.state.competitiveStatus === 'DISQUALIFIED' && !input.state.reason?.trim()) throw new AppError(422, 'La descalificación requiere un motivo.'); const participantIds = [...new Set(input.participantIds.map(String))]; await JudgeParticipantStateModel.bulkWrite(participantIds.map((participantId) => ({ updateOne: { filter: { gameId: game._id, participantId }, update: { $set: { ...input.state, gameId: game._id, participantId, updatedBy: userId } }, upsert: true } })), { ordered: false }); return { updatedCount: participantIds.length, participantIds }; }
  async competitions(userId: string) {
    const { assignments, tournaments } = await this.assignedRows(userId);
    return Promise.all(tournaments.map(async (item: any) => {
      const [selectedCompetitorsCount, officialMatchesCount, officialMatches, reservationsCount, organization] = await Promise.all([
        TournamentParticipantModel.countDocuments({ tournamentId: item._id }),
        MatchModel.countDocuments({ tournamentId: item._id, ...operationalMatchState }),
        this.officialMatches(item._id),
        RoomReservationModel.countDocuments({ tournamentId: item._id, status: { $in: ['PENDING', 'CONFIRMED', 'FINISHED'] } }),
        JudgeOrganizationModel.findOne({ tournamentId: item._id }).select('status publicationState version publishedVersion nodes assignments participantIds').lean(),
      ]);
      const policy = lifecycleOperationPolicies({
        tournamentStatus: item.status,
        publicationState: item.publicationState,
        hasOfficialOrganization: item.officialOrganizationVersion != null || item.publicationState === 'PUBLISHED',
        hasOrganization: Boolean(organization?.nodes?.length || organization?.assignments?.length),
        officialMatches,
        hasReservations: reservationsCount > 0,
        archived: Boolean(item.archivedAt),
      });
      const view = tournamentView(item, assignments.find((assignment) => String(assignment.tournamentId) === String(item._id)), { selectedCompetitorsCount, officialMatchesCount, reservationsCount });
      const visibility = item.archivedAt ? 'ARCHIVED' : item.publicationState === 'PUBLISHED' ? 'PUBLIC' : 'INTERNAL';
      return {
        ...view,
        visibility,
        publicVisibility: visibility === 'PUBLIC',
        publicationState: item.publicationState ?? 'DRAFT',
        officialOrganizationVersion: item.officialOrganizationVersion ?? null,
        organization: organization ? { exists: true, status: organization.status ?? 'DRAFT', publicationState: organization.publicationState ?? 'DRAFT', version: Number(organization.version || 0), publishedVersion: organization.publishedVersion ?? null, participantCount: organization.participantIds?.length ?? 0, nodeCount: organization.nodes?.length ?? 0, assignmentCount: organization.assignments?.length ?? 0 } : { exists: false, status: 'DRAFT', publicationState: 'DRAFT', version: 0, publishedVersion: null, participantCount: 0, nodeCount: 0, assignmentCount: 0 },
        operationPolicy: policy,
        progress: competitionPreparation(item, organization, selectedCompetitorsCount, officialMatchesCount, reservationsCount),
      };
    }));
  }
  async competitionSuggestions(userId: string, gameId: string) { const { game } = await this.assignedGame(userId, gameId); return TournamentTemplateModel.find({ gameId: game._id, active: true, reviewStatus: 'READY' }).sort({ version: -1, createdAt: -1 }).lean(); }
  async competitionParticipants(userId: string, competitionId: string, search?: string) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    const result = this.normalizeCompetitionRows(tournament, await this.externalCompetitionRows(tournament, search));
    const assignedRows: any[] = await TournamentParticipantModel.find({ tournamentId: tournament._id }).lean();
    const assigned = new Map(assignedRows.map((row) => [String(row.participantId), row]));
    const rows = result.map((row: any) => ({ ...row, assigned: assigned.has(row.participantId) }))
      .filter((row: any) => !search || `${row.name} ${row.nickname || ''} ${row.teamName || ''}`.toLowerCase().includes(search.toLowerCase()));
    const capacity = tournamentCapacity(tournament);
    return { data: rows, assignedCount: assignedRows.length, assignedParticipantIds: assignedRows.map((row) => String(row.participantId)), total: rows.length, maxParticipants: capacity.effectiveLimit, capacity, capacityWarning: capacity.effectiveLimit !== null && assignedRows.length > capacity.effectiveLimit ? `El cupo externo actual (${capacity.effectiveLimit}) es menor que los competidores ya seleccionados (${assignedRows.length}). Revisa la configuración; no se eliminaron participantes.` : null };
  }
  async setCompetitionParticipants(userId: string, competitionId: string, participantIds: string[]) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    const existingOrganization: any = await JudgeOrganizationModel.findOne({ tournamentId: tournament._id }).select('nodes assignments').lean();
    const policy = await this.lifecyclePolicy(tournament, existingOrganization);
    if (!policy.canSelectParticipants.allowed) throw new AppError(409, policy.canSelectParticipants.message);
    const game: any = tournament.gameId;
    const sourceRows = this.normalizeCompetitionRows(tournament, await this.externalCompetitionRows(tournament)).map((row: any) => ({ ...row, externalGameId: String(game.externalId), participantType: tournament.modality }));
    const sourceById = new Map(sourceRows.filter((row: any) => row.participantId).map((row: any) => [row.participantId, row]));
    const uniqueIds = [...new Set(participantIds.map(String))];
    if (uniqueIds.some((id) => !sourceById.has(id))) throw new AppError(422, 'Uno o más participantes no pertenecen a la competición seleccionada.');
    const capacity = tournamentCapacity(tournament);
    if (capacity.effectiveLimit !== null && uniqueIds.length > capacity.effectiveLimit) throw new AppError(422, `La selección supera el cupo máximo de la competición (${capacity.effectiveLimit}).`);
    await TournamentParticipantModel.deleteMany({ tournamentId: tournament._id });
    if (uniqueIds.length) await TournamentParticipantModel.insertMany(uniqueIds.map((participantId) => {
      const source = sourceById.get(participantId);
      const identity = normalizeExternalParticipantIdentity({ participantType: tournament.modality, externalGameId: String(game.externalId), externalParticipantId: participantId, externalRegistrationId: source?.registrationId, externalTeamId: source?.teamId, responsibleExternalUserId: source?.responsibleExternalUserId, displayName: source?.name || '', captainName: source?.captainName, memberNames: source?.members });
      return { tournamentId: tournament._id, gameId: game._id, participantId, teamId: source?.teamId ?? null, competitorKey: identity.competitorKey, participantType: tournament.modality, external: { source: identity.source, externalGameId: identity.externalGameId, externalParticipantId: identity.externalParticipantId, externalRegistrationId: identity.externalRegistrationId, externalTeamId: identity.externalTeamId, responsibleExternalUserId: identity.responsibleExternalUserId }, snapshot: { displayName: identity.displayName, captainName: identity.captainName, memberNames: identity.memberNames }, assignedBy: userId };
    }), { ordered: true });
    await TournamentModel.findByIdAndUpdate(tournament._id, { $set: { updatedBy: userId } });
    await this.audit({ tournamentId: tournament._id, actorId: userId, action: 'PARTICIPANTS_ASSIGNED', after: { participantCount: uniqueIds.length, participantIds: uniqueIds } });
    return { ...(await this.competitionParticipants(userId, competitionId)), reviewRequired: Boolean(policy.canSelectParticipants.requiresReview), reviewMessage: policy.canSelectParticipants.reviewMessage || null };
  }

  async organization(userId: string, competitionId: string) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    const organization = await JudgeOrganizationModel.findOne({ tournamentId: tournament._id }).lean();
    return { competition: tournamentView(tournament), organization: organizationView(organization, tournament), operationPolicy: await this.lifecyclePolicy(tournament, organization) };
  }

  async generateOrganization(userId: string, competitionId: string, participantIds?: string[]) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    const existingOrganization: any = await JudgeOrganizationModel.findOne({ tournamentId: tournament._id }).select('nodes assignments').lean();
    const policy = await this.lifecyclePolicy(tournament, existingOrganization);
    if (!policy.canGenerateStructure.allowed) throw new AppError(409, policy.canGenerateStructure.message);
    if (Array.isArray(participantIds)) await this.setCompetitionParticipants(userId, competitionId, participantIds);
    return { ...(await this.competitivePublication.generateInitial(String(tournament._id))), operationPolicy: await this.lifecyclePolicy(tournament, existingOrganization) };
  }

  async validateOrganization(userId: string, competitionId: string, input: any) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    return this.competitivePublication.validate(String(tournament._id), input);
  }

  async publicationStatus(userId: string, competitionId: string) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    return this.competitivePublication.publicationStatus(String(tournament._id));
  }

  async reconcilePublication(userId: string, competitionId: string, expectedVersion: number) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    return this.competitivePublication.reconcile(String(tournament._id), expectedVersion);
  }

  async saveOrganization(userId: string, competitionId: string, input: any) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    const currentOrganization: any = await JudgeOrganizationModel.findOne({ tournamentId: tournament._id }).select('nodes assignments').lean();
    const policy = await this.lifecyclePolicy(tournament, currentOrganization);
    if (!policy.canSaveDraft.allowed) throw new AppError(409, policy.canSaveDraft.message);
    if (Array.isArray(input.participantIds)) await this.setCompetitionParticipants(userId, competitionId, input.participantIds);
    const engineSaved = await this.competitivePublication.saveDraft(String(tournament._id), userId, input);
    await this.audit({ tournamentId: tournament._id, actorId: userId, action: 'ORGANIZATION_SAVED', after: { version: engineSaved.organization.version, participantCount: engineSaved.organization.participantIds.length } });
    return { ...organizationView(engineSaved.organization, tournament), validation: engineSaved.validation, operationPolicy: await this.lifecyclePolicy(tournament, engineSaved.organization) };
    /* Legacy organization persistence remains below for old records only. */
    /* istanbul ignore next */
    if (!tournament.modality || !tournament.tournamentFormat) throw new AppError(422, 'Completa la modalidad y el formato competitivo antes de organizar participantes.');
    if (['FINISHED', 'CANCELLED', 'IN_PROGRESS'].includes(tournament.status)) throw new AppError(409, 'La organización está bloqueada porque la competición ya comenzó o finalizó.');
    const current: any = await JudgeOrganizationModel.findOne({ tournamentId: tournament._id }).lean();
    const currentVersion = Number(current?.version ?? 0);
    if (currentVersion !== Number(input.expectedVersion ?? 0)) throw new AppError(409, 'La organización cambió en otra sesión. Recarga antes de guardar.');

    await this.setCompetitionParticipants(userId, competitionId, input.participantIds);
    const data = {
      tournamentId: tournament._id,
      gameId: tournament.gameId._id,
      participantType: tournament.modality,
      format: tournament.tournamentFormat,
      matchFormat: matchFormatFromConfig(tournament.competitiveConfig?.defaultMatchConfig),
      participantIds: [...new Set(input.participantIds.map(String))],
      configuration: input.configuration,
      phases: input.phases,
      nodes: input.nodes,
      status: 'DRAFT',
      updatedBy: userId,
      version: currentVersion + 1,
    };
    let saved: any;
    try {
      saved = current
        ? await JudgeOrganizationModel.findOneAndUpdate({ tournamentId: tournament._id, version: currentVersion }, { $set: data }, { new: true, runValidators: true }).lean()
        : await JudgeOrganizationModel.create(data);
    } catch (error: any) {
      if (error?.code === 11000) throw new AppError(409, 'La organización cambió en otra sesión. Recarga antes de guardar.');
      throw error;
    }
    if (!saved) throw new AppError(409, 'La organización cambió en otra sesión. Recarga antes de guardar.');
    await this.audit({ tournamentId: tournament._id, actorId: userId, action: 'ORGANIZATION_SAVED', after: { version: saved.version, participantCount: data.participantIds.length } });
    return organizationView(saved, tournament);
  }

  async publishOrganization(userId: string, competitionId: string, expectedVersion: number) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    const currentOrganization: any = await JudgeOrganizationModel.findOne({ tournamentId: tournament._id }).select('nodes assignments').lean();
    const policy = await this.lifecyclePolicy(tournament, currentOrganization);
    if (!policy.canPublishOrganization.allowed) throw new AppError(409, policy.canPublishOrganization.message);
    const result = await this.competitivePublication.publish(String(tournament._id), expectedVersion);
    return { ...organizationView(result.organization, result.tournament), publication: result, operationPolicy: await this.lifecyclePolicy(result.tournament, result.organization) };
    /* Legacy publication remains below for old records only. */
    /* istanbul ignore next */
    if (!tournament.modality || !tournament.tournamentFormat) throw new AppError(422, 'Completa la modalidad y el formato competitivo antes de publicar la organización.');
    if (['FINISHED', 'CANCELLED', 'IN_PROGRESS'].includes(tournament.status)) throw new AppError(409, 'La organización está bloqueada porque la competición ya comenzó o finalizó.');
    const current: any = await JudgeOrganizationModel.findOne({ tournamentId: tournament._id }).lean();
    if (!current) throw new AppError(409, 'Guarda un borrador de organización antes de publicarlo.');
    if (Number(current.version) !== Number(expectedVersion)) throw new AppError(409, 'La organización cambió en otra sesión. Recarga antes de publicar.');
    if (!current.participantIds?.length) throw new AppError(422, 'No puedes publicar una organización sin participantes reales.');
    if (['SINGLE_ELIMINATION', 'DOUBLE_ELIMINATION', 'ROUND_ROBIN', 'GROUPS', 'GROUPS_AND_BRACKET'].includes(String(tournament.tournamentFormat || '')) && current.participantIds.length < 2) throw new AppError(422, 'Este formato requiere al menos dos participantes reales.');
    const published: any = await JudgeOrganizationModel.findOneAndUpdate({ tournamentId: tournament._id, version: expectedVersion, status: { $ne: 'PUBLISHED' } }, { $set: { status: 'PUBLISHED', updatedBy: userId, publishedAt: new Date() }, $inc: { version: 1 } }, { new: true, runValidators: true }).lean();
    if (!published) throw new AppError(409, 'La organización cambió mientras se publicaba.');
    await this.audit({ tournamentId: tournament._id, actorId: userId, action: 'ORGANIZATION_PUBLISHED', after: { version: published.version, participantCount: published.participantIds.length } });
    return organizationView(published, tournament);
  }

  private async competitionEntrants(tournament: any) {
    const assignedRows: any[] = await TournamentParticipantModel.find({ tournamentId: tournament._id }).lean();
    if (!assignedRows.length) throw new AppError(422, 'Organiza los participantes de la competición antes de generar enfrentamientos.');
    const assignedById = new Map(assignedRows.map((row) => [String(row.participantId), row]));
    const source = this.normalizeCompetitionRows(tournament, await this.externalCompetitionRows(tournament));
    const entrants = source.map((row: any) => {
      const assigned = assignedById.get(row.participantId);
      return { id: row.participantId, name: row.name, teamId: assigned?.teamId ?? row.teamId ?? null };
    }).filter((item: any) => item.id && item.name && assignedById.has(item.id));
    if (!entrants.length) throw new AppError(422, 'Los participantes organizados ya no están disponibles en el videojuego.');
    return { entrants, assignedIds: new Set(assignedById.keys()) };
  }

  private competitionCapacity(game: any, input: any, previous?: any) {
    const policy = input.capacityPolicy ?? previous?.capacity?.policy ?? (input.maxParticipants !== undefined || previous?.maxParticipants !== null && previous?.maxParticipants !== undefined ? 'CUSTOM_LIMIT' : 'INHERIT_EXTERNAL');
    const customLimit = input.customCapacityLimit !== undefined ? input.customCapacityLimit : input.maxParticipants !== undefined ? input.maxParticipants : previous?.capacity?.customLimit ?? previous?.maxParticipants;
    try {
      return resolveCompetitionCapacity({ policy, externalLimit: game.source?.maxParticipants, externalUnit: capacityUnitForModalities(game.supportedModalities), customLimit });
    } catch (error: any) {
      throw new AppError(422, 'Define un límite personalizado válido para la competición.');
    }
  }

  private competitiveConfiguration(input: any, capacity: any, fallback: any = {}) {
    const raw = input.competitiveConfiguration || (input.competitiveConfig ? adaptLegacyTournamentConfig({ modality: input.modality, tournamentFormat: input.tournamentFormat, scoringEngine: input.scoringEngine, maxParticipants: capacity.effectiveLimit, competitiveConfig: input.competitiveConfig }) : fallback.competitiveConfiguration || adaptLegacyTournamentConfig({ modality: fallback.modality || input.modality, tournamentFormat: fallback.tournamentFormat || input.tournamentFormat, scoringEngine: fallback.scoringEngine || input.scoringEngine, maxParticipants: capacity.effectiveLimit ?? fallback.maxParticipants, competitiveConfig: fallback.competitiveConfig }));
    const config = { ...raw, participant: { ...raw.participant, maxEntries: capacity.effectiveLimit ?? raw.participant?.maxEntries ?? null } };
    const validation = validateCompetitiveConfig(config);
    const issues = [...validation.issues, ...(validation.config ? capabilityIssues(validation.config) : [])].filter((item) => !('severity' in item) || item.severity !== 'WARNING');
    if (!validation.config || issues.length) throw new AppError(422, `La configuración competitiva no es válida: ${issues.map((item) => item.message).join(' ') || 'revisa los campos obligatorios.'}`);
    return validation.config;
  }

  async createCompetition(userId: string, gameId: string, input: any) {
    const { game } = await this.assignedGame(userId, gameId);
    if (!game.supportedModalities.includes(input.modality)) throw new AppError(422, 'La modalidad no está habilitada para este videojuego.');
    const capacity = this.competitionCapacity(game, input);
    const competitiveConfiguration = this.competitiveConfiguration(input, capacity);
    const edition = input.edition || 'GAMERFEST_2026';
    const limit = await this.competitionLimit();
    await this.reserveCompetitionQuota(game._id, edition, limit);
    const slug = `${slugify(input.name)}-${String(game._id).slice(-6)}`;
    const { capacityPolicy, customCapacityLimit, competitiveConfiguration: _ignored, ...rest } = input;
    let tournament: any = null;
    try {
      tournament = await TournamentModel.create({ ...rest, logistics: normalizeCompetitionLogistics(input.logistics), slug, gameId: game._id, status: 'DRAFT', createdBy: userId, updatedBy: userId, edition, quotaReserved: true, maxParticipants: capacity.effectiveLimit, capacity: { policy: capacity.policy, externalLimit: capacity.externalLimit, externalUnit: capacity.externalUnit, externalSyncedAt: game.sync?.lastSyncedAt ?? null, customLimit: capacity.customLimit, effectiveLimit: capacity.effectiveLimit }, competitiveConfig: input.competitiveConfig || {}, competitiveConfiguration, competitiveConfigurationVersion: competitiveConfiguration.schemaVersion });
      await JudgeAssignmentModel.create({ tournamentId: tournament._id, judgeIds: [userId], leadJudgeId: userId, status: 'ASSIGNED', createdBy: userId, updatedBy: userId });
      await this.audit({ tournamentId: tournament._id, actorId: userId, action: 'COMPETITION_CREATED', after: { status: 'DRAFT', gameId: game._id, edition, capacityPolicy: capacity.policy, effectiveLimit: capacity.effectiveLimit } });
      return tournamentView({ ...tournament.toObject(), gameId: game }, { status: 'ASSIGNED', leadJudgeId: userId, _judgeId: userId });
    } catch (error: any) {
      if (tournament?._id) {
        await Promise.allSettled([
          JudgeAssignmentModel.deleteOne({ tournamentId: tournament._id }),
          TournamentModel.deleteOne({ _id: tournament._id, status: 'DRAFT' }),
        ]);
      }
      await this.releaseCompetitionQuota(game._id, edition);
      if (error?.code === 11000) throw new AppError(409, 'No se pudo crear la competición porque el nombre o el límite cambió simultáneamente.');
      throw error;
    }
  }
  async updateCompetition(userId: string, competitionId: string, input: any) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    const game: any = tournament.gameId;
    const existingMatches = await this.officialMatches(tournament._id);
    const configurationPolicy = evaluateLifecycleOperation('canEditConfiguration', { tournamentStatus: tournament.status, publicationState: tournament.publicationState, officialMatches: existingMatches });
    if (!configurationPolicy.allowed) throw new AppError(409, configurationPolicy.message);
    if (input.modality && !game.supportedModalities.includes(input.modality)) throw new AppError(422, 'La modalidad no está habilitada para este videojuego.');
    const normalizedInput = input.logistics === undefined ? input : { ...input, logistics: normalizeCompetitionLogistics(input.logistics) };
    const next = { ...tournament, ...normalizedInput };
    const capacity = this.competitionCapacity(game, normalizedInput, tournament);
    const competitiveConfiguration = this.competitiveConfiguration({ ...next, modality: normalizedInput.modality || tournament.modality, competitiveConfiguration: normalizedInput.competitiveConfiguration || (normalizedInput.competitiveConfig ? undefined : tournament.competitiveConfiguration), competitiveConfig: normalizedInput.competitiveConfig || tournament.competitiveConfig }, capacity, tournament);
    const allowed = ['name', 'description', 'modality', 'eventMode', 'logistics', 'competitionType', 'tournamentFormat', 'scoringEngine', 'scoringSystem', 'registrationStartsAt', 'registrationEndsAt', 'startsAt', 'rules', 'competitiveConfig'];
    const set: any = { updatedBy: userId, maxParticipants: capacity.effectiveLimit, capacity: { policy: capacity.policy, externalLimit: capacity.externalLimit, externalUnit: capacity.externalUnit, externalSyncedAt: game?.sync?.lastSyncedAt ?? null, customLimit: capacity.customLimit, effectiveLimit: capacity.effectiveLimit }, competitiveConfiguration, competitiveConfigurationVersion: Number(tournament.competitiveConfigurationVersion || 0) + 1 };
    for (const key of allowed) if (normalizedInput[key] !== undefined) set[key] = normalizedInput[key];
    const updated = await TournamentModel.findByIdAndUpdate(tournament._id, { $set: set }, { new: true, runValidators: true }).populate('gameId', gameFields).lean();
    if (!updated) throw new AppError(404, 'Competición no encontrada.');
    return tournamentView(updated, { status: 'ASSIGNED', leadJudgeId: userId, _judgeId: userId });
  }

  async refreshGameCapacity(userId: string, gameId: string) {
    const { game } = await this.assignedGame(userId, gameId);
    const rows = await mariaDbApi.gameCandidates(String(game.externalId));
    const source = rows.find((row: any) => String(row.id ?? row.game_id ?? '') === String(game.externalId)) || rows[0];
    if (!source) throw new AppError(404, 'El videojuego no existe actualmente en MariaDB.');
    const externalLimit = source.max_participantes === null || source.max_participantes === undefined ? null : Number(source.max_participantes);
    if (externalLimit !== null && (!Number.isInteger(externalLimit) || externalLimit < 0)) throw new AppError(502, 'MariaDB devolvió un cupo externo inválido.');
    const updated = await CatalogGameModel.findByIdAndUpdate(game._id, { $set: { 'source.maxParticipants': externalLimit, 'sync.status': 'SYNCED', 'sync.lastSyncedAt': new Date(), 'sync.lastAttemptAt': new Date(), updatedBy: userId } }, { new: true, runValidators: true }).lean();
    if (!updated) throw new AppError(404, 'Videojuego no encontrado.');
    return { game: gameView(updated), previousLimit: game.source?.maxParticipants ?? null, currentLimit: externalLimit, refreshedAt: updated.sync?.lastSyncedAt ?? null };
  }
  async deleteCompetition(userId: string, competitionId: string) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    const [officialMatches, hasReservations] = await Promise.all([
      this.officialMatches(tournament._id),
      RoomReservationModel.exists({ tournamentId: tournament._id, status: { $in: ['PENDING', 'CONFIRMED', 'FINISHED'] } }),
    ]);
    const deletePolicy = evaluateLifecycleOperation('canDeleteDraft', { tournamentStatus: tournament.status, officialMatches, hasReservations: Boolean(hasReservations) });
    if (!deletePolicy.allowed) throw new AppError(409, deletePolicy.message);
    await this.audit({ tournamentId: tournament._id, actorId: userId, action: 'COMPETITION_DELETED', before: { name: tournament.name, gameId: tournament.gameId?._id || tournament.gameId, edition: tournament.edition, status: tournament.status } });
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await JudgeOrganizationModel.deleteOne({ tournamentId: tournament._id }).session(session);
        await TournamentParticipantModel.deleteMany({ tournamentId: tournament._id }).session(session);
        await JudgeAssignmentModel.deleteOne({ tournamentId: tournament._id }).session(session);
        const deleted = await TournamentModel.deleteOne({ _id: tournament._id, status: 'DRAFT' }).session(session);
        if (!deleted.deletedCount) throw new AppError(409, 'La competición cambió mientras se procesaba la eliminación.');
      });
    } finally {
      await session.endSession();
    }
    await this.releaseCompetitionQuota(tournament.gameId?._id || tournament.gameId, tournament.edition);
    return { id: String(tournament._id) };
  }
  async archiveCompetition(userId: string, competitionId: string) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    const policy = evaluateLifecycleOperation('canArchiveCompetition', { tournamentStatus: tournament.status, archived: Boolean(tournament.archivedAt) });
    if (!policy.allowed) throw new AppError(409, policy.message);
    const updated = await TournamentModel.findOneAndUpdate({ _id: tournament._id, archivedAt: null }, { $set: { archivedAt: new Date(), archivedBy: userId, updatedBy: userId } }, { new: true, runValidators: true }).populate('gameId', gameFields).lean();
    if (!updated) throw new AppError(409, 'La competición cambió mientras se archivaba.');
    await this.audit({ tournamentId: tournament._id, actorId: userId, action: 'COMPETITION_ARCHIVED', before: { archivedAt: null }, after: { archivedAt: updated.archivedAt } });
    return tournamentView(updated, { status: 'ASSIGNED', leadJudgeId: userId, _judgeId: userId });
  }
  async restoreCompetition(userId: string, competitionId: string) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    const policy = evaluateLifecycleOperation('canRestoreCompetition', { tournamentStatus: tournament.status, archived: Boolean(tournament.archivedAt) });
    if (!policy.allowed) throw new AppError(409, policy.message);
    const updated = await TournamentModel.findOneAndUpdate({ _id: tournament._id, archivedAt: { $ne: null } }, { $set: { archivedAt: null, archivedBy: null, updatedBy: userId } }, { new: true, runValidators: true }).populate('gameId', gameFields).lean();
    if (!updated) throw new AppError(409, 'La competición cambió mientras se restauraba.');
    await this.audit({ tournamentId: tournament._id, actorId: userId, action: 'COMPETITION_RESTORED' });
    return tournamentView(updated, { status: 'ASSIGNED', leadJudgeId: userId, _judgeId: userId });
  }
  async reopenCompetition(userId: string, competitionId: string) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    const [officialMatches, hasReservations] = await Promise.all([this.officialMatches(tournament._id), RoomReservationModel.exists({ tournamentId: tournament._id, status: { $in: ['PENDING', 'CONFIRMED', 'FINISHED'] } })]);
    const policy = evaluateLifecycleOperation('canReopenCompetition', { tournamentStatus: tournament.status, publicationState: tournament.publicationState, officialMatches, hasReservations: Boolean(hasReservations) });
    if (!policy.allowed) throw new AppError(409, policy.message);
    const limit = await this.competitionLimit();
    await this.reserveCompetitionQuota(tournament.gameId._id || tournament.gameId, tournament.edition, limit);
    let updated;
    try {
      updated = await TournamentModel.findOneAndUpdate({ _id: tournament._id, status: 'CANCELLED' }, { $set: { status: 'DRAFT', publicationState: 'DRAFT', cancellationReason: null, quotaReserved: true, updatedBy: userId } }, { new: true, runValidators: true }).populate('gameId', gameFields).lean();
      if (!updated) throw new AppError(409, 'La competición cambió mientras se reabría.');
    } catch (error) {
      await this.releaseCompetitionQuota(tournament.gameId._id || tournament.gameId, tournament.edition);
      throw error;
    }
    await this.audit({ tournamentId: tournament._id, actorId: userId, action: 'COMPETITION_REOPENED', before: { status: 'CANCELLED' }, after: { status: 'DRAFT' } });
    return tournamentView(updated, { status: 'ASSIGNED', leadJudgeId: userId, _judgeId: userId });
  }
  async resetOrganization(userId: string, competitionId: string) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    const [organization, officialMatches] = await Promise.all([JudgeOrganizationModel.findOne({ tournamentId: tournament._id }).lean(), this.officialMatches(tournament._id)]);
    const policy = evaluateLifecycleOperation('canResetOrganization', { tournamentStatus: tournament.status, publicationState: tournament.publicationState, hasOrganization: Boolean(organization), officialMatches });
    if (!policy.allowed) throw new AppError(409, policy.message);
    await JudgeOrganizationModel.deleteOne({ tournamentId: tournament._id });
    await MatchModel.deleteMany({ tournamentId: tournament._id, publicationState: 'PENDING' });
    const updated = await TournamentModel.findByIdAndUpdate(tournament._id, { $set: { officialOrganizationVersion: null, publicationState: 'DRAFT', updatedBy: userId }, $unset: { 'competitiveConfig.selectedParticipants': 1, 'competitiveConfig.bracketGeneratedAt': 1 } }, { new: true, runValidators: true }).populate('gameId', gameFields).lean();
    await this.audit({ tournamentId: tournament._id, actorId: userId, action: 'ORGANIZATION_RESET', before: { organizationId: organization?._id ?? null } });
    return tournamentView(updated, { status: 'ASSIGNED', leadJudgeId: userId, _judgeId: userId });
  }
  async duplicateCompetition(userId: string, competitionId: string) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    const duplicatePolicy = evaluateLifecycleOperation('canDuplicateCompetition', { tournamentStatus: tournament.status, archived: Boolean(tournament.archivedAt) });
    if (!duplicatePolicy.allowed) throw new AppError(409, duplicatePolicy.message);
    const limit = await this.competitionLimit();
    await this.reserveCompetitionQuota(tournament.gameId._id || tournament.gameId, tournament.edition, limit);
    const name = `${tournament.name} (copia)`;
    const copy: any = (tournament as any).toObject ? (tournament as any).toObject() : { ...tournament };
    delete copy._id; delete copy.createdAt; delete copy.updatedAt; delete copy.__v;
    copy.gameId = tournament.gameId._id || tournament.gameId;
    copy.name = name;
    copy.slug = `${slugify(name)}-${String(tournament.gameId._id || tournament.gameId).slice(-6)}-${Date.now().toString(36)}`;
    copy.status = 'DRAFT'; copy.publicationState = 'DRAFT'; copy.officialOrganizationVersion = null; copy.cancellationReason = null; copy.archivedAt = null; copy.archivedBy = null; copy.quotaReserved = true; copy.createdBy = userId; copy.updatedBy = userId;
    let created: any = null;
    try {
      created = await TournamentModel.create(copy);
      await JudgeAssignmentModel.create({ tournamentId: created._id, judgeIds: [userId], leadJudgeId: userId, status: 'ASSIGNED', createdBy: userId, updatedBy: userId });
      await this.audit({ tournamentId: created._id, actorId: userId, action: 'COMPETITION_DUPLICATED', after: { sourceTournamentId: tournament._id, status: created.status } });
      return tournamentView({ ...created.toObject(), gameId: tournament.gameId }, { status: 'ASSIGNED', leadJudgeId: userId, _judgeId: userId });
    } catch (error) {
      if (created?._id) {
        await Promise.allSettled([
          JudgeAssignmentModel.deleteOne({ tournamentId: created._id }),
          TournamentModel.deleteOne({ _id: created._id, status: 'DRAFT' }),
        ]);
      }
      await this.releaseCompetitionQuota(tournament.gameId._id || tournament.gameId, tournament.edition);
      throw error;
    }
  }
  async changeCompetitionStatus(userId: string, competitionId: string, status: string, reason?: string) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    if (status === 'CANCELLED') {
      const cancelPolicy = evaluateLifecycleOperation('canCancelCompetition', { tournamentStatus: tournament.status, archived: Boolean(tournament.archivedAt) });
      if (!cancelPolicy.allowed) throw new AppError(409, cancelPolicy.message);
    }
    if (status === 'IN_PROGRESS') {
      const startPolicy = evaluateLifecycleOperation('canStartCompetition', { tournamentStatus: tournament.status, publicationState: tournament.publicationState, hasOfficialOrganization: tournament.officialOrganizationVersion != null || tournament.publicationState === 'PUBLISHED', officialMatches: await this.officialMatches(tournament._id) });
      if (!startPolicy.allowed) throw new AppError(409, startPolicy.message);
    }
    const transitions: Record<string, string[]> = { DRAFT: ['OPEN', 'READY', 'CANCELLED'], OPEN: ['CHECK_IN', 'CANCELLED'], CHECK_IN: ['READY', 'CANCELLED'], READY: ['IN_PROGRESS', 'CANCELLED'], IN_PROGRESS: ['PAUSED', 'FINISHED'], PAUSED: ['IN_PROGRESS', 'FINISHED'], FINISHED: [], CANCELLED: [] };
    if (!transitions[tournament.status]?.includes(status)) throw new AppError(409, `No se puede pasar de ${tournament.status} a ${status}.`);
    if (status === 'CANCELLED' && !reason?.trim()) throw new AppError(422, 'La cancelación requiere un motivo.');
    const terminal = ['FINISHED', 'CANCELLED'];
    const terminalTransition = terminal.includes(status) && !terminal.includes(tournament.status);
    const releaseQuota = terminalTransition && Boolean(tournament.quotaReserved);
    const set: any = { status, updatedBy: userId };
    if (status === 'CANCELLED') set.cancellationReason = reason!.trim();
    if (releaseQuota) set.quotaReserved = false;
    const updated = await TournamentModel.findOneAndUpdate({ _id: tournament._id, status: tournament.status }, { $set: set }, { new: true, runValidators: true }).populate('gameId', gameFields).lean();
    if (!updated) throw new AppError(409, 'La competición cambió mientras se procesaba la operación.');
    await this.audit({ tournamentId: tournament._id, actorId: userId, action: `STATUS_${status}`, reason: status === 'CANCELLED' ? reason : null, before: { status: tournament.status }, after: { status } });
    if (terminalTransition) await this.releaseCompetitionQuota(tournament.gameId._id || tournament.gameId, tournament.edition);
    return tournamentView(updated, { status: 'ASSIGNED', leadJudgeId: userId, _judgeId: userId });
  }
  async generateRoundRobin(userId: string, competitionId: string, input: any) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    if (tournament.tournamentFormat !== 'ROUND_ROBIN') throw new AppError(422, 'La competición no está configurada como liga todos contra todos.');
    const generationPolicy = evaluateLifecycleOperation('canGenerateStructure', { tournamentStatus: tournament.status, publicationState: tournament.publicationState, hasOfficialOrganization: tournament.officialOrganizationVersion != null || tournament.publicationState === 'PUBLISHED', officialMatches: await this.officialMatches(tournament._id) });
    if (!generationPolicy.allowed) throw new AppError(409, generationPolicy.message);
    if (await MatchModel.exists({ tournamentId: tournament._id })) throw new AppError(409, 'Esta competición ya tiene enfrentamientos generados.');
    const game: any = tournament.gameId;
    const { entrants, assignedIds } = await this.competitionEntrants(tournament);
    const selectedIds = input.participantIds?.map(String);
    if (selectedIds?.some((id: string) => !assignedIds.has(id))) throw new AppError(422, 'Uno o más participantes no están organizados en esta competición.');
    const selected = selectedIds?.length ? entrants.filter((item: any) => selectedIds.includes(item.id)) : entrants;
    if (selectedIds?.length !== selected.length) throw new AppError(422, 'Uno o más participantes no pertenecen al videojuego asignado.');
    if (selected.length < 2) throw new AppError(422, 'Se necesitan al menos dos participantes elegibles.');
    const bestOf = Number(tournament.competitiveConfig?.defaultMatchConfig?.bestOf);
    const format = [1, 3, 5].includes(bestOf) ? `BO${bestOf}` : 'BO1';
    const records: any[] = [];
    let number = 1;
    for (let index = 0; index < selected.length; index += 1) {
      for (let opponent = index + 1; opponent < selected.length; opponent += 1) {
        const a = selected[index];
        const b = selected[opponent];
        records.push({ tournamentId: tournament._id, gameSlug: game.slug, phase: 'Liga', round: 'Todos contra todos', roundIndex: 0, number: number++, format, status: 'SCHEDULED', sideA: { name: a.name, participantId: a.id, teamId: a.teamId, score: null }, sideB: { name: b.name, participantId: b.id, teamId: b.teamId, score: null }, public: true });
      }
    }
    const created = await MatchModel.insertMany(records, { ordered: true });
    await TournamentModel.findByIdAndUpdate(tournament._id, { $set: { status: 'READY', updatedBy: userId, 'competitiveConfig.selectedParticipants': selected, 'competitiveConfig.bracketGeneratedAt': new Date() } });
    await this.audit({ tournamentId: tournament._id, actorId: userId, action: 'MATCHES_GENERATED', after: { format: 'ROUND_ROBIN', participantCount: selected.length, matchCount: created.length } });
    return { matches: created, participantCount: selected.length, bracketSize: null, rounds: 1 };
  }
  async generateDirectElimination(userId: string, competitionId: string, input: any) {
    const { tournament } = await this.assignedTournament(userId, competitionId);
    if (tournament.competitiveConfiguration) throw new AppError(409, 'LEGACY_GENERATE_REQUIRES_ORGANIZATION_FLOW');
    if (tournament.tournamentFormat === 'ROUND_ROBIN') return this.generateRoundRobin(userId, competitionId, input);
    if (tournament.tournamentFormat !== 'SINGLE_ELIMINATION') throw new AppError(422, 'La generación automática disponible actualmente es eliminación directa.');
    const generationPolicy = evaluateLifecycleOperation('canGenerateStructure', { tournamentStatus: tournament.status, publicationState: tournament.publicationState, hasOfficialOrganization: tournament.officialOrganizationVersion != null || tournament.publicationState === 'PUBLISHED', officialMatches: await this.officialMatches(tournament._id) });
    if (!generationPolicy.allowed) throw new AppError(409, generationPolicy.message);
    if (await MatchModel.exists({ tournamentId: tournament._id })) throw new AppError(409, 'Esta competición ya tiene enfrentamientos generados.');
    const game: any = tournament.gameId;
    const { entrants, assignedIds } = await this.competitionEntrants(tournament);
    const selectedIds = input.participantIds?.map(String);
    if (selectedIds?.some((id: string) => !assignedIds.has(id))) throw new AppError(422, 'Uno o más participantes no están organizados en esta competición.');
    const selected = selectedIds?.length ? entrants.filter((item: any) => selectedIds.includes(item.id)) : entrants;
    if (selectedIds?.length !== selected.length) throw new AppError(422, 'Uno o más participantes no pertenecen al videojuego asignado.');
    if (selected.length < 2) throw new AppError(422, 'Se necesitan al menos dos participantes elegibles.');
    const size = 2 ** Math.ceil(Math.log2(selected.length));
    const rounds = Math.log2(size);
    const roundMatches: any[][] = [];
    for (let roundIndex = 0; roundIndex < rounds; roundIndex += 1) {
      const count = size / (2 ** (roundIndex + 1));
      roundMatches.push(Array.from({ length: count }, (_, index) => ({ roundIndex, number: index + 1, phase: 'Eliminación directa', round: roundIndex === rounds - 1 ? 'Final' : `Ronda ${roundIndex + 1}`, gameSlug: game.slug, tournamentId: tournament._id, format: 'BO1', status: 'SCHEDULED', sideA: { name: 'Por determinar', score: null }, sideB: { name: 'Por determinar', score: null }, public: true })));
    }
    roundMatches.forEach((round, roundIndex) => round.forEach((match) => { match.format = eliminationMatchFormat(tournament, size, roundIndex, rounds); }));
    const first = roundMatches[0];
    for (let index = 0; index < first.length; index += 1) { const a = selected[index * 2] || null; const b = selected[index * 2 + 1] || null; first[index].sideA = a ? { name: a.name, participantId: a.id, teamId: a.teamId, score: null } : { name: 'BYE', isBye: true, score: null }; first[index].sideB = b ? { name: b.name, participantId: b.id, teamId: b.teamId, score: null } : { name: 'BYE', isBye: true, score: null }; if (a && !b) { first[index].status = 'FINISHED'; first[index].winner = a.name; } else if (!a && b) { first[index].status = 'FINISHED'; first[index].winner = b.name; } else if (!a && !b) { first[index].status = 'CANCELLED'; } }
    const created: any[][] = []; for (const round of roundMatches) created.push(await MatchModel.create(round));
    for (let roundIndex = 0; roundIndex < created.length - 1; roundIndex += 1) for (let index = 0; index < created[roundIndex].length; index += 1) await MatchModel.findByIdAndUpdate(created[roundIndex][index]._id, { $set: { nextMatchId: created[roundIndex + 1][Math.floor(index / 2)]._id, nextSlot: index % 2 === 0 ? 'A' : 'B' } });
    for (let roundIndex = 0; roundIndex < created.length - 1; roundIndex += 1) for (const match of created[roundIndex]) if (match.status === 'FINISHED' && match.winner) { const next = created[roundIndex + 1].find((item) => String(item._id) === String(match.nextMatchId)); if (next) { const winner = match.sideA.name === match.winner ? match.sideA : match.sideB; next[match.nextSlot === 'A' ? 'sideA' : 'sideB'] = winner; await next.save(); } }
    await TournamentModel.findByIdAndUpdate(tournament._id, { $set: { status: 'READY', updatedBy: userId, 'competitiveConfig.selectedParticipants': selected, 'competitiveConfig.bracketGeneratedAt': new Date() } });
    await this.audit({ tournamentId: tournament._id, actorId: userId, action: 'MATCHES_GENERATED', after: { format: 'SINGLE_ELIMINATION', participantCount: selected.length, matchCount: created.flat().length } });
    return { matches: created.flat(), participantCount: selected.length, bracketSize: size, rounds };
  }
  async competitionAudit(userId: string, competitionId: string) { const { tournament } = await this.assignedTournament(userId, competitionId); return CompetitionAuditModel.find({ tournamentId: tournament._id }).sort({ createdAt: -1 }).limit(200).populate('actorId', 'firstName lastName username').lean(); }
  async competitionJudges(userId: string, competitionId: string) {
    const { assignment } = await this.assignedTournament(userId, competitionId);
    const judges: any[] = await UserModel.find({ _id: { $in: assignment.judgeIds || [] }, role: 'JUDGE', status: 'ACTIVE' }).select('firstName lastName profileImage').sort({ lastName: 1, firstName: 1 }).lean();
    return judges.map((judge) => ({ id: String(judge._id), name: `${judge.firstName || ''} ${judge.lastName || ''}`.trim(), avatarUrl: judge.profileImage?.url || null }));
  }
  async competition(userId: string, competitionId: string) { const { tournament, assignment } = await this.assignedTournament(userId, competitionId); const matches = await MatchModel.find({ tournamentId: tournament._id, ...operationalMatchState }).sort({ startsAt: 1, number: 1 }).lean(); return { competition: tournamentView(tournament, assignment), matches }; }
  async scheduleMatch(userId: string, matchId: string, input: any) {
    const { tournaments } = await this.operationalRows(userId);
    const match: any = await MatchModel.findOne({ _id: matchId, ...operationalMatchState }).lean();
    if (!match) throw new AppError(404, 'Enfrentamiento no encontrado.');
    const tournament: any = tournaments.find((item: any) => String(item._id) === String(match.tournamentId));
    if (tournament?.status === 'CANCELLED') throw new AppError(409, 'La competiciÃ³n estÃ¡ cancelada y sus datos son de solo lectura.');
    if (!tournament) throw new AppError(403, 'No tienes asignación activa para este enfrentamiento.');
    const schedulePolicy = evaluateLifecycleOperation('canScheduleMatch', { tournamentStatus: tournament.status, match });
    if (!schedulePolicy.allowed) throw new AppError(409, schedulePolicy.message);
    if (['FINISHED', 'CANCELLED'].includes(match.status)) throw new AppError(409, 'El enfrentamiento ya no admite planificación.');
    if (match.competitors?.some((competitor: any) => ['MATCH_WINNER', 'MATCH_LOSER', 'GROUP_RANK'].includes(competitor.source?.type) && !competitor.competitorKey)) throw new AppError(409, 'MATCH_DEPENDENCIES_UNRESOLVED');
    const startsAt = new Date(input.startsAt);
    const endsAt = new Date(input.endsAt);
    const participantIds = [match.sideA?.participantId, match.sideB?.participantId, match.sideA?.teamId, match.sideB?.teamId].filter(Boolean).map(String);
    const overlap: any = { _id: { $ne: match._id }, tournamentId: match.tournamentId, status: { $nin: ['FINISHED', 'CANCELLED'] }, startsAt: { $lt: endsAt }, endsAt: { $gt: startsAt }, $and: [operationalMatchState] };
    if (participantIds.length) overlap.$or = [{ 'sideA.participantId': { $in: participantIds } }, { 'sideB.participantId': { $in: participantIds } }, { 'sideA.teamId': { $in: participantIds } }, { 'sideB.teamId': { $in: participantIds } }];
    if (await MatchModel.exists(overlap)) throw new AppError(409, 'Uno de los participantes ya tiene otro enfrentamiento en ese horario.');
    const predecessors: any[] = await MatchModel.find({ ...operationalMatchState, $or: [{ nextMatchId: match._id }, { 'dependencies.fromMatchId': match._id }], status: { $ne: 'CANCELLED' } }).select('endsAt number').lean();
    if (predecessors.some((item) => !item.endsAt)) throw new AppError(409, 'Planifica primero los enfrentamientos precedentes para respetar las dependencias de la ronda.');
    if (predecessors.some((item) => startsAt < new Date(item.endsAt))) throw new AppError(409, 'El enfrentamiento comienza antes de que termine una ronda precedente.');
    let room: any = null;
    if (input.roomId) {
      room = await RoomModel.findById(input.roomId).populate('buildingId', 'operationalStatus').lean();
      if (!room) throw new AppError(404, 'Aula no encontrada.');
      if (room.operationalStatus !== 'ENABLED' || room.buildingId?.operationalStatus !== 'ENABLED') throw new AppError(409, 'El aula o su bloque no está habilitado.');
      const roomConflict = await RoomReservationModel.exists({ roomId: room._id, matchId: { $ne: match._id }, status: { $in: ['PENDING', 'CONFIRMED'] }, startsAt: { $lt: endsAt }, endsAt: { $gt: startsAt } });
      if (roomConflict) throw new AppError(409, 'El aula no está disponible para el horario seleccionado.');
    }
    if (input.judgeId) {
      const judgeAssigned = await JudgeAssignmentModel.exists({ tournamentId: tournament._id, judgeIds: input.judgeId, status: { $in: ['ASSIGNED', 'INCOMPLETE'] } });
      if (!judgeAssigned) throw new AppError(422, 'El juez seleccionado no está asignado a esta competición.');
    }
    const session = await mongoose.startSession();
    let updated: any;
    try {
      await session.withTransaction(async () => {
        const reservation: any = await RoomReservationModel.findOne({ matchId: match._id, status: { $in: ['PENDING', 'CONFIRMED'] } }).session(session);
        if (input.roomId) {
          if (reservation) { reservation.roomId = room._id; reservation.tournamentId = tournament._id; reservation.startsAt = startsAt; reservation.endsAt = endsAt; reservation.status = 'PENDING'; reservation.requestedBy = userId; await reservation.save({ session }); }
          else await RoomReservationModel.create([{ roomId: room._id, tournamentId: tournament._id, matchId: match._id, requestedBy: userId, startsAt, endsAt, status: 'PENDING' }], { session });
        } else if (reservation) { reservation.status = 'CANCELLED'; await reservation.save({ session }); }
        updated = await MatchModel.findOneAndUpdate({ _id: match._id, status: match.status, scheduleVersion: Number(match.scheduleVersion || 0) }, { $set: { startsAt, endsAt, roomId: input.roomId || null, judgeId: input.judgeId || null, location: room?.code ?? null }, $inc: { scheduleVersion: 1 } }, { new: true, runValidators: true, session }).lean();
        if (!updated) throw new AppError(409, 'La partida cambió mientras se guardaba la planificación.');
      });
    } finally { await session.endSession(); }
    await this.audit({ tournamentId: tournament._id, actorId: userId, matchId: match._id, action: 'MATCH_SCHEDULED', before: { startsAt: match.startsAt, endsAt: match.endsAt, roomId: match.roomId, judgeId: match.judgeId }, after: { startsAt, endsAt, roomId: input.roomId || null, judgeId: input.judgeId || null, location: room?.code ?? null } });
    return updated;
  }
  async updateMatchResult(userId: string, matchId: string, input: any) {
    return this.competitiveResult.record(userId, matchId, input);
    /* Legacy score-only result flow is retained below only as unreachable source compatibility. */
    /* istanbul ignore next */
    const { tournaments } = await this.operationalRows(userId);
    const match: any = await MatchModel.findById(matchId).lean();
    if (!match) throw new AppError(404, 'Enfrentamiento no encontrado.');
    const tournament: any = tournaments.find((item: any) => String(item._id) === String(match.tournamentId));
    if (!tournament) throw new AppError(403, 'No tienes asignación activa para este enfrentamiento.');
    if (['FINISHED', 'CANCELLED'].includes(match.status) && !input.correctionReason?.trim()) throw new AppError(409, 'El resultado ya está confirmado; una corrección requiere un motivo.');
    const engine = scoringEngineFactory(tournament.scoringEngine);
    if (!engine) throw new AppError(422, 'El motor de puntuación de esta competición no está disponible.');
    const targetScore = tournament.competitiveConfig?.defaultMatchConfig?.targetScore;
    if (tournament.scoringEngine === 'TARGET_SCORE' && targetScore == null) throw new AppError(422, 'La puntuación objetivo no está configurada.');
    const result = engine.evaluate({ a: input.scoreA, b: input.scoreB, targetScore });
    if (!result.finished) throw new AppError(422, result.reason || 'El resultado todavía requiere un desempate configurado.');
    if (result.winner === 'DRAW' && tournament.competitiveConfig?.defaultMatchConfig?.allowDraw !== true) throw new AppError(422, 'El empate no está permitido por la configuración de la competición.');
    const winnerSide = result.winner === 'A' ? match.sideA : result.winner === 'B' ? match.sideB : null;
    const winnerName = winnerSide?.name || null;
    const updated = await MatchModel.findOneAndUpdate({ _id: match._id, status: match.status, resultVersion: Number(match.resultVersion || 0) }, { $set: { 'sideA.score': input.scoreA, 'sideB.score': input.scoreB, winner: winnerName, status: 'FINISHED', resultConfirmedBy: userId, resultConfirmedAt: new Date(), resultCorrectionReason: input.correctionReason?.trim() || null }, $inc: { resultVersion: 1 } }, { new: true, runValidators: true }).lean();
    if (!updated) throw new AppError(409, 'El enfrentamiento cambió mientras se confirmaba el resultado.');
    await this.audit({ tournamentId: tournament._id, matchId: match._id, actorId: userId, action: input.correctionReason?.trim() ? 'MATCH_RESULT_CORRECTED' : 'MATCH_RESULT_CONFIRMED', reason: input.correctionReason?.trim() || null, before: { scoreA: match.sideA?.score ?? null, scoreB: match.sideB?.score ?? null, status: match.status }, after: { scoreA: input.scoreA, scoreB: input.scoreB, winner: winnerName, status: 'FINISHED', resultVersion: Number(match.resultVersion || 0) + 1 } });
    if (winnerSide && match.nextMatchId && match.nextSlot) {
      const next: any = await MatchModel.findById(match.nextMatchId).lean();
      if (next && !['FINISHED', 'CANCELLED'].includes(next.status)) {
        const slot = match.nextSlot === 'A' ? 'sideA' : 'sideB';
        const current = next[slot];
        if (current?.participantId && current.participantId !== winnerSide.participantId) throw new AppError(409, 'La siguiente ronda ya contiene un participante distinto.');
        await MatchModel.findOneAndUpdate({ _id: next._id, status: next.status }, { $set: { [slot]: { ...winnerSide, score: null } } }, { new: true, runValidators: true });
      }
    }
    return updated;
  }
  async matches(userId: string, query: JudgeListQuery) { const { tournaments } = await this.assignedRows(userId); const ids = tournaments.map((item: any) => item._id); const filter: any = { tournamentId: { $in: ids }, ...operationalMatchState }; if (query.status) filter.status = query.status; const [data, total] = await Promise.all([MatchModel.find(filter).sort({ startsAt: 1, number: 1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(), MatchModel.countDocuments(filter)]); return { data, pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) } }; }
}
