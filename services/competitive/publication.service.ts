import mongoose, { type ClientSession } from 'mongoose';
import { AppError } from '../../errors/app.error.js';
import { TournamentModel } from '../../models/tournament.model.js';
import { TournamentParticipantModel } from '../../models/tournament-participant.model.js';
import { JudgeOrganizationModel } from '../../models/judge-organization.model.js';
import { MatchModel } from '../../models/match.model.js';
import { RoomModel } from '../../models/room.model.js';
import { RoomReservationModel } from '../../models/room-reservation.model.js';
import { JudgeAssignmentModel } from '../../models/judge-assignment.model.js';
import { adaptLegacyTournamentConfig, validateCompetitiveConfig } from '../../validators/competitive-config.validator.js';
import { capabilityIssues } from './capabilities.service.js';
import { generateInitialStructure } from './structure-generator.service.js';
import { normalizeDraft, validateDraft } from './organization-draft.service.js';
import { compileDraftToMatches } from './match-compiler.service.js';
import { buildCompetitorKey } from '../../utils/competitive-identities.js';
import { normalizeLegacyMatch } from './legacy-adapters.js';
import type { CompetitiveConfig } from '../../interfaces/competitive-domain.js';
import { evaluateLifecycleOperation } from './lifecycle-policy.service.js';
import type { CompetitiveDraft, DraftSchedule, MatchCompilationDraft, SelectedCompetitor } from '../../interfaces/competitive-engine.js';

const blockingReservationStatuses = ['PENDING', 'CONFIRMED'];
const officialFilter = { $or: [{ publicationState: 'OFFICIAL' }, { publicationState: { $exists: false } }] };

const configIssueDetails = (issues: Array<{ code: string; path: string; message: string }>) => issues.map((item) => {
  const phaseMatch = item.path.match(/^phases\.([^\.]+)/);
  const expectedByCode: Record<string, string> = {
    BATTLE_ROYALE_MIN_COMPETITORS: 'Al menos 3 competidores por partida.',
    BATTLE_ROYALE_PLACEMENT_POINTS_REQUIRED: 'Puntos por posición configurados.',
    CUMULATIVE_POINTS_RULES_REQUIRED: 'Reglas de puntuación acumulada.',
    GROUP_CONFIGURATION_REQUIRED: 'Cantidad de grupos y clasificados por grupo.',
    BO3_WINS_REQUIRED: 'Dos victorias requeridas para BO3.',
    BO5_WINS_REQUIRED: 'Tres victorias requeridas para BO5.',
  };
  return {
    field: item.path,
    reason: item.message,
    phase: phaseMatch ? phaseMatch[1] : 'Configuración general',
    expected: expectedByCode[item.code] || 'Un valor compatible con la regla indicada.',
    action: phaseMatch ? `Revisa la configuración de la fase ${phaseMatch[1]}.` : 'Revisa la configuración competitiva antes de generar la estructura.',
    code: item.code,
  };
});

const isTransactionUnsupported = (error: any) => {
  const message = String(error?.message || '').toLowerCase();
  return [20, 251, 263, 303].includes(Number(error?.code)) || message.includes('transaction numbers are only allowed') || message.includes('replica set') || message.includes('mongos');
};

const dateValue = (value: unknown): Date | null => {
  if (!value) return null;
  const result = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(result.getTime()) ? null : result;
};

const selectedFromRows = (rows: any[], modality: 'INDIVIDUAL' | 'TEAM'): SelectedCompetitor[] => rows.map((row) => ({
  competitorKey: row.competitorKey || buildCompetitorKey(modality, row.participantId),
  participantType: row.participantType || modality,
  participantId: String(row.participantId),
  teamId: row.teamId ? String(row.teamId) : null,
  displayName: row.snapshot?.displayName || row.displayName || row.participantId,
  external: row.external ? { source: 'MARIADB', externalGameId: String(row.external.externalGameId || ''), externalParticipantId: String(row.external.externalParticipantId || row.participantId), externalRegistrationId: row.external.externalRegistrationId || null, externalTeamId: row.external.externalTeamId || null, responsibleExternalUserId: row.external.responsibleExternalUserId || null, displayName: row.snapshot?.displayName || row.participantId, captainName: row.snapshot?.captainName || null, memberNames: row.snapshot?.memberNames || [] } : null,
}));

const toLegacyCompetitor = (competitor: MatchCompilationDraft['competitors'][number]) => ({ name: competitor.displayName || 'Por determinar', participantId: competitor.participantId, teamId: competitor.teamId, isBye: competitor.source.type === 'BYE', score: null });

const structuralSignature = (match: any) => {
  const normalized = normalizeLegacyMatch(match);
  return JSON.stringify({ phaseId: normalized.phaseId, groupId: match.groupId || null, lobbyId: match.lobbyId || null, bracket: match.bracket || null, competitors: (match.competitors || normalized.competitors).map((item: any) => ({ key: item.competitorKey, source: item.source?.type })), format: match.format, effectiveConfiguration: match.effectiveConfiguration || null, dependencies: (match.dependencies || []).map((item: any) => ({ type: item.type, node: item.fromNodeId, phase: item.fromPhaseId, group: item.fromGroupId, groups: item.fromGroupIds, rank: item.rank, target: item.targetSlot })) });
};

const compiledSignature = (match: MatchCompilationDraft) => JSON.stringify({ phaseId: match.phaseId, groupId: match.groupId || null, lobbyId: match.lobbyId || null, bracket: match.bracket || null, competitors: match.competitors.map((item) => ({ key: item.competitorKey, source: item.source.type })), format: match.format, effectiveConfiguration: match.effectiveConfiguration || null, dependencies: match.dependencies.map((item) => ({ type: item.type, node: item.fromNodeId, phase: item.fromPhaseId, group: item.fromGroupId, groups: item.fromGroupIds, rank: item.rank, target: item.targetSlot })) });

export class CompetitivePublicationService {
  private configFor(tournament: any): CompetitiveConfig {
    const base = (tournament.competitiveConfiguration || adaptLegacyTournamentConfig({ modality: tournament.modality, tournamentFormat: tournament.tournamentFormat, scoringEngine: tournament.scoringEngine, maxParticipants: tournament.maxParticipants, competitiveConfig: tournament.competitiveConfig })) as CompetitiveConfig;
    const inheritedLimit = tournament.capacity?.policy !== 'CUSTOM_LIMIT' ? tournament.gameId?.source?.maxParticipants : null;
    if (inheritedLimit === null || inheritedLimit === undefined) return base;
    return { ...base, participant: { ...base.participant, maxEntries: Number(inheritedLimit) } };
  }

  private async context(tournamentId: string) {
    const tournament: any = await TournamentModel.findById(tournamentId).populate('gameId', 'slug externalId source.maxParticipants supportedModalities sync.lastSyncedAt').lean();
    if (!tournament) throw new AppError(404, 'Competición no encontrada.');
    const config = this.configFor(tournament);
    const validation = validateCompetitiveConfig(config);
    const configurationIssues = configIssueDetails(validation.issues.filter((item) => item.severity === 'ERROR'));
    if (!validation.config || configurationIssues.length) {
      const summary = configurationIssues.map((item) => `${item.field}: ${item.reason}`).join(' | ');
      throw new AppError(422, `La configuración competitiva no es válida.${summary ? ` Revisa: ${summary}` : ''}`, { type: 'COMPETITIVE_CONFIG_INVALID', issues: configurationIssues });
    }
    const participants = await TournamentParticipantModel.find({ tournamentId: tournament._id, selectionStatus: { $ne: 'REMOVED' } }).lean();
    return { tournament, config: validation.config, participants: selectedFromRows(participants, tournament.modality), gameSlug: String(tournament.gameId?.slug || '') };
  }

  async generateInitial(tournamentId: string) {
    const context = await this.context(tournamentId);
    const capabilities = capabilityIssues(context.config);
    if (capabilities.length) throw new AppError(422, `El formato no está ejecutable: ${capabilities.map((item) => item.code).join(', ')}`);
    const generated = generateInitialStructure(context.participants, context.config);
    return { draft: generated.draft, effectiveConfigurations: generated.effectiveConfigurations, selectedCount: context.participants.length, format: context.config.format.kind };
  }

  async validate(tournamentId: string, input?: any) {
    const context = await this.context(tournamentId);
    const organization: any = await JudgeOrganizationModel.findOne({ tournamentId: context.tournament._id }).lean();
    if (!organization && !input) throw new AppError(404, 'No existe un borrador de organización.');
    const draft = normalizeDraft(input || organization, context.tournament.modality);
    return validateDraft(draft, context.config, context.participants, { forPublication: Boolean(input?.forPublication) });
  }

  async saveDraft(tournamentId: string, userId: string, input: any) {
    const context = await this.context(tournamentId);
    const officialMatches = await MatchModel.find({ tournamentId: context.tournament._id, ...officialFilter }).select('status result publicationState').lean();
    const savePolicy = evaluateLifecycleOperation('canSaveDraft', { tournamentStatus: context.tournament.status, publicationState: context.tournament.publicationState, officialMatches });
    if (!savePolicy.allowed) throw new AppError(409, savePolicy.message);
    const draft = normalizeDraft(input, context.tournament.modality);
    const validation = validateDraft(draft, context.config, context.participants);
    if (validation.issues.some((item) => item.severity === 'ERROR')) throw new AppError(422, `El borrador contiene errores: ${validation.issues.map((item) => item.code).join(', ')}`);
    const current: any = await JudgeOrganizationModel.findOne({ tournamentId: context.tournament._id }).lean();
    const expectedVersion = Number(input.expectedVersion ?? 0);
    const currentVersion = Number(current?.version ?? 0);
    if (expectedVersion !== currentVersion) throw new AppError(409, 'ORGANIZATION_VERSION_CONFLICT');
    const assignedIds = [...new Set(draft.assignments.map((item) => item.competitorKey))].map((key) => context.participants.find((participant) => participant.competitorKey === key)?.participantId).filter(Boolean);
    const data: any = {
      tournamentId: context.tournament._id,
      gameId: context.tournament.gameId._id,
      participantType: context.tournament.modality,
      format: context.config.format.kind,
      matchFormat: context.config.defaults.match.seriesFormat,
      participantIds: assignedIds,
      schemaVersion: draft.schemaVersion,
      configurationVersion: context.config.schemaVersion,
      configuration: { schemaVersion: context.config.schemaVersion },
      phases: draft.phaseInstances,
      nodes: draft.nodes,
      assignments: draft.assignments,
      edges: draft.edges,
      status: current?.status === 'PUBLISHED' ? 'DRAFT' : 'DRAFT',
      publicationState: 'DRAFT',
      publishedVersion: current?.publishedVersion ?? null,
      updatedBy: userId,
      version: currentVersion + 1,
    };
    const saved = current
      ? await JudgeOrganizationModel.findOneAndUpdate({ tournamentId: context.tournament._id, version: currentVersion }, { $set: data }, { new: true, runValidators: true }).lean()
      : await JudgeOrganizationModel.create(data);
    if (!saved) throw new AppError(409, 'ORGANIZATION_VERSION_CONFLICT');
    return { organization: saved, validation };
  }

  private async validateSchedules(tournament: any, compiled: MatchCompilationDraft[], existingMatches: any[]) {
    const intervals: Array<{ match: MatchCompilationDraft; startsAt: Date; endsAt: Date; roomId: string | null; judgeId: string | null; keys: Set<string> }> = [];
    for (const match of compiled) {
      const schedule = match.scheduleDraft;
      if (!schedule?.startsAt && !schedule?.endsAt) continue;
      const startsAt = dateValue(schedule.startsAt);
      const endsAt = dateValue(schedule.endsAt);
      if (!startsAt || !endsAt || startsAt >= endsAt) throw new AppError(422, `HORARIO_INVALIDO:${match.sourceNodeId}`);
      if (schedule.roomId) {
        const room: any = await RoomModel.findById(schedule.roomId).populate('buildingId', 'operationalStatus').lean();
        if (!room || room.operationalStatus !== 'ENABLED' || room.buildingId?.operationalStatus !== 'ENABLED') throw new AppError(422, `AULA_NO_DISPONIBLE:${match.sourceNodeId}`);
        const sameNodeMatch = existingMatches.find((item) => String(item.sourceNodeId) === String(match.sourceNodeId));
        const reservationFilter: any = { roomId: room._id, status: { $in: blockingReservationStatuses }, startsAt: { $lt: endsAt }, endsAt: { $gt: startsAt } };
        if (sameNodeMatch?._id) reservationFilter.matchId = { $ne: sameNodeMatch._id };
        const conflict = await RoomReservationModel.exists(reservationFilter);
        if (conflict) throw new AppError(409, `RESERVA_EN_CONFLICTO:${match.sourceNodeId}`);
      }
      if (schedule.judgeId && !await JudgeAssignmentModel.exists({ tournamentId: tournament._id, judgeIds: schedule.judgeId, status: { $in: ['ASSIGNED', 'INCOMPLETE'] } })) throw new AppError(422, `JUEZ_NO_ASIGNADO:${match.sourceNodeId}`);
      intervals.push({ match, startsAt, endsAt, roomId: schedule.roomId ? String(schedule.roomId) : null, judgeId: schedule.judgeId ? String(schedule.judgeId) : null, keys: new Set(match.competitors.map((item) => item.competitorKey).filter(Boolean) as string[]) });
    }
    for (let index = 0; index < intervals.length; index += 1) for (let next = index + 1; next < intervals.length; next += 1) {
      const a = intervals[index]; const b = intervals[next];
      if (a.startsAt >= b.endsAt || a.endsAt <= b.startsAt) continue;
      if (a.roomId && a.roomId === b.roomId) throw new AppError(409, 'DOS_PARTIDAS_COMPARTEN_AULA_Y_HORARIO');
      if (a.judgeId && a.judgeId === b.judgeId) throw new AppError(409, 'DOS_PARTIDAS_COMPARTEN_JUEZ_Y_HORARIO');
      if ([...a.keys].some((key) => b.keys.has(key))) throw new AppError(409, 'UN_COMPETIDOR_TIENE_PARTIDAS_SOLAPADAS');
    }
  }

  private async assertStructuralProtection(tournamentId: any, compiled: MatchCompilationDraft[], oldVersion: number | null) {
    if (oldVersion === null || oldVersion === undefined) return;
    const existing: any[] = await MatchModel.find({ tournamentId, organizationVersion: oldVersion }).lean();
    const compiledByNode = new Map(compiled.map((item) => [item.sourceNodeId, item]));
    for (const match of existing) {
      if (!['IN_PROGRESS', 'FINISHED'].includes(match.status)) continue;
      const candidate = compiledByNode.get(String(match.sourceNodeId));
      if (!candidate || structuralSignature(match) !== compiledSignature(candidate)) throw new AppError(409, 'PUBLICATION_AFFECTS_OFFICIAL_MATCH');
    }
  }

  private async writePublication(context: any, organization: any, compiled: MatchCompilationDraft[], runId: string, session?: ClientSession) {
    const oldVersion = context.tournament.officialOrganizationVersion == null ? null : Number(context.tournament.officialOrganizationVersion);
    const query = (model: any, filter: any) => session ? model.findOne(filter).session(session) : model.findOne(filter);
    const update = (model: any, filter: any, updateDoc: any, options: any = {}) => session ? model.findOneAndUpdate(filter, updateDoc, { ...options, session }) : model.findOneAndUpdate(filter, updateDoc, options);
    const existingOfficial: any[] = oldVersion == null ? [] : await (session ? MatchModel.find({ tournamentId: context.tournament._id, organizationVersion: oldVersion }).session(session).lean() : MatchModel.find({ tournamentId: context.tournament._id, organizationVersion: oldVersion }).lean());
    const byNode = new Map(existingOfficial.filter((item) => item.sourceNodeId).map((item) => [String(item.sourceNodeId), item]));
    const idByNode = new Map<string, any>();
    const versionFilter = oldVersion === null
      ? { $or: [{ officialOrganizationVersion: null }, { officialOrganizationVersion: { $exists: false } }] }
      : { officialOrganizationVersion: oldVersion };
    const publishingFilter = { _id: context.tournament._id, publicationState: { $in: ['DRAFT', 'PUBLISHED', 'PUBLISH_FAILED', null] }, ...versionFilter };
    const transitioned: any = await update(TournamentModel, publishingFilter, { $set: { publicationState: 'PUBLISHING' } }, { new: true });
    if (!transitioned) {
      const currentTournament: any = await query(TournamentModel, { _id: context.tournament._id });
      const currentOrganization: any = await query(JudgeOrganizationModel, { _id: organization._id, version: organization.version });
      if (currentTournament?.publicationState === 'PUBLISHED' && Number(currentTournament.officialOrganizationVersion) === Number(organization.version) && currentOrganization?.publicationState === 'PUBLISHED') {
        return { tournament: currentTournament, organization: currentOrganization, matchIds: [], publicationRunId: currentOrganization.publicationRunId || runId };
      }
      throw new AppError(409, 'PUBLICATION_VERSION_CONFLICT');
    }
    for (const item of compiled) {
      const previous = byNode.get(item.sourceNodeId);
      if (previous && structuralSignature(previous) === compiledSignature(item)) {
        idByNode.set(item.sourceNodeId, previous._id);
        await (session ? MatchModel.updateOne({ _id: previous._id }, { $set: { organizationVersion: organization.version, publicationRunId: runId, publicationState: 'PENDING', public: false } }, { session }) : MatchModel.updateOne({ _id: previous._id }, { $set: { organizationVersion: organization.version, publicationRunId: runId, publicationState: 'PENDING', public: false } }));
        continue;
      }
      const sideA = item.competitors[0] ? toLegacyCompetitor(item.competitors[0]) : undefined;
      const sideB = item.competitors[1] ? toLegacyCompetitor(item.competitors[1]) : undefined;
      const schedule = item.scheduleDraft;
      const startsAt = dateValue(schedule?.startsAt);
      const endsAt = dateValue(schedule?.endsAt);
      const document: any = { tournamentId: context.tournament._id, gameSlug: context.gameSlug, phase: item.phase, phaseId: item.phaseId, roundId: item.roundId || null, groupId: item.groupId, lobbyId: item.lobbyId || null, bracket: item.bracket || null, round: item.round, roundIndex: item.roundIndex, number: item.number, format: item.format, series: item.series, effectiveConfiguration: item.effectiveConfiguration || null, competitiveConfigurationVersion: Number(context.tournament.competitiveConfigurationVersion || context.config.schemaVersion), sideA, sideB, competitors: item.competitors.map((competitor) => ({ ...competitor, source: competitor.source, score: null, placement: null })), dependencies: item.dependencies, sourceNodeId: item.sourceNodeId, organizationVersion: organization.version, publicationRunId: runId, publicationState: 'PENDING', public: false, startsAt, endsAt, scheduleState: startsAt && endsAt ? 'PENDING' : 'PENDING', roomId: schedule?.roomId || null, judgeId: schedule?.judgeId || null, location: schedule?.location || null };
      const found: any = await query(MatchModel, { tournamentId: context.tournament._id, organizationVersion: organization.version, sourceNodeId: item.sourceNodeId });
      const saved: any = found ? await (session ? MatchModel.findOneAndUpdate({ _id: found._id }, { $set: document }, { new: true, session }) : MatchModel.findOneAndUpdate({ _id: found._id }, { $set: document }, { new: true })) : await MatchModel.create([document], session ? { session } : undefined).then((rows) => rows[0]);
      idByNode.set(item.sourceNodeId, saved._id);
    }
    for (const item of compiled) {
      const matchId = idByNode.get(item.sourceNodeId);
      const dependencies = item.dependencies.map((dependency) => ({ ...dependency, fromMatchId: dependency.fromNodeId ? idByNode.get(dependency.fromNodeId) || null : null }));
      await (session ? MatchModel.updateOne({ _id: matchId }, { $set: { dependencies, publicationState: 'OFFICIAL', public: true } }, { session }) : MatchModel.updateOne({ _id: matchId }, { $set: { dependencies, publicationState: 'OFFICIAL', public: true } }));
    }
    const activeIds = [...idByNode.values()];
    if (oldVersion !== null) await (session ? MatchModel.updateMany({ tournamentId: context.tournament._id, organizationVersion: oldVersion, _id: { $nin: activeIds }, publicationState: 'OFFICIAL' }, { $set: { publicationState: 'SUPERSEDED', public: false } }, { session }) : MatchModel.updateMany({ tournamentId: context.tournament._id, organizationVersion: oldVersion, _id: { $nin: activeIds }, publicationState: 'OFFICIAL' }, { $set: { publicationState: 'SUPERSEDED', public: false } }));
    const officialFilter: any = { _id: context.tournament._id, publicationState: 'PUBLISHING', ...versionFilter };
    const nextStatus = context.tournament.status === 'DRAFT' ? 'OPEN' : context.tournament.status;
    const tournamentUpdated = session ? await TournamentModel.findOneAndUpdate(officialFilter, { $set: { officialOrganizationVersion: organization.version, publicationState: 'PUBLISHED', status: nextStatus } }, { new: true, session }).lean() : await TournamentModel.findOneAndUpdate(officialFilter, { $set: { officialOrganizationVersion: organization.version, publicationState: 'PUBLISHED', status: nextStatus } }, { new: true }).lean();
    if (!tournamentUpdated) throw new AppError(409, 'PUBLICATION_VERSION_CONFLICT');
    const organizationUpdated = session ? await JudgeOrganizationModel.findOneAndUpdate({ _id: organization._id, version: organization.version }, { $set: { status: 'PUBLISHED', publicationState: 'PUBLISHED', publishedVersion: organization.version, publicationRunId: runId, publishedAt: new Date() } }, { new: true, session }).lean() : await JudgeOrganizationModel.findOneAndUpdate({ _id: organization._id, version: organization.version }, { $set: { status: 'PUBLISHED', publicationState: 'PUBLISHED', publishedVersion: organization.version, publicationRunId: runId, publishedAt: new Date() } }, { new: true }).lean();
    if (!organizationUpdated) throw new AppError(409, 'ORGANIZATION_VERSION_CONFLICT');
    return { tournament: tournamentUpdated, organization: organizationUpdated, matchIds: activeIds.map(String), publicationRunId: runId };
  }

  async publish(tournamentId: string, expectedVersion: number) {
    const context = await this.context(tournamentId);
    const organization: any = await JudgeOrganizationModel.findOne({ tournamentId: context.tournament._id }).lean();
    if (!organization) throw new AppError(409, 'Guarda un borrador antes de publicar.');
    if (Number(organization.version) !== expectedVersion) throw new AppError(409, 'ORGANIZATION_VERSION_CONFLICT');
    const officialMatches = await MatchModel.find({ tournamentId: context.tournament._id, ...officialFilter }).select('status result publicationState').lean();
    const publishPolicy = evaluateLifecycleOperation('canPublishOrganization', { tournamentStatus: context.tournament.status, publicationState: context.tournament.publicationState, officialMatches });
    if (!publishPolicy.allowed) throw new AppError(409, publishPolicy.message);
    if (organization.publicationState === 'PUBLISHED' && Number(context.tournament.officialOrganizationVersion) === expectedVersion) return this.publicationStatus(tournamentId);
    const draft = normalizeDraft(organization, context.tournament.modality);
    const validation = validateDraft(draft, context.config, context.participants, { forPublication: true });
    if (!validation.publishable) throw new AppError(422, `ORGANIZATION_NOT_PUBLISHABLE:${validation.issues.map((item) => item.code).join(',')}`);
    const compiled = compileDraftToMatches({ draft, config: context.config, selected: context.participants, gameSlug: context.gameSlug });
    if (!compiled.length) throw new AppError(422, 'La organización no contiene enfrentamientos jugables.');
    const existing = context.tournament.officialOrganizationVersion == null ? [] : await MatchModel.find({ tournamentId: context.tournament._id, organizationVersion: context.tournament.officialOrganizationVersion }).lean();
    if (context.tournament.officialOrganizationVersion == null && await MatchModel.exists({ tournamentId: context.tournament._id })) throw new AppError(409, 'LEGACY_MATCHES_REQUIRE_MIGRATION');
    await this.validateSchedules(context.tournament, compiled, existing);
    await this.assertStructuralProtection(context.tournament._id, compiled, context.tournament.officialOrganizationVersion);
    const runId = `${context.tournament._id}:organization:${organization.version}`;
    const session = await mongoose.startSession();
    let recoverableProtocol = false;
    try {
      try {
        let result: any;
        await session.withTransaction(async () => { result = await this.writePublication(context, organization, compiled, runId, session); });
        return { ...result, validation };
      } catch (error) {
        if (!isTransactionUnsupported(error)) throw error;
        recoverableProtocol = true;
        const result = await this.writePublication(context, organization, compiled, runId);
        return { ...result, validation, transactionMode: 'RECOVERABLE_PROTOCOL' };
      }
    } catch (error) {
      if (recoverableProtocol) {
        const existingIds = existing.map((item: any) => item._id);
        await MatchModel.deleteMany({ tournamentId: context.tournament._id, publicationRunId: runId, _id: { $nin: existingIds } }).catch(() => undefined);
        for (const previous of existing) {
          await MatchModel.updateOne(
            { _id: previous._id, publicationRunId: runId },
            { $set: { organizationVersion: previous.organizationVersion ?? null, publicationRunId: previous.publicationRunId ?? null, publicationState: previous.publicationState || 'OFFICIAL', public: previous.public !== false } },
          ).catch(() => undefined);
        }
        await JudgeOrganizationModel.updateOne(
          { _id: organization._id, version: organization.version },
          { $set: { status: 'DRAFT', publicationState: 'PUBLISH_FAILED' } },
        ).catch(() => undefined);
      }
      await TournamentModel.updateOne({ _id: context.tournament._id, publicationState: 'PUBLISHING' }, { $set: { publicationState: 'PUBLISH_FAILED' } }).catch(() => undefined);
      throw error;
    } finally { await session.endSession(); }
  }

  async publicationStatus(tournamentId: string) {
    const tournament: any = await TournamentModel.findById(tournamentId).select('officialOrganizationVersion publicationState').lean();
    const organization: any = await JudgeOrganizationModel.findOne({ tournamentId }).select('version status publicationState publicationRunId publishedVersion publishedAt').lean();
    const pending = await MatchModel.countDocuments({ tournamentId, publicationState: 'PENDING' });
    const official = await MatchModel.countDocuments({ tournamentId, publicationState: 'OFFICIAL', public: true });
    return { tournament, organization, pendingMatches: pending, officialMatches: official };
  }

  async reconcile(tournamentId: string, expectedVersion: number) { return this.publish(tournamentId, expectedVersion); }
}
