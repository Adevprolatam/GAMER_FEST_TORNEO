import { z } from 'zod';
import type { CompetitiveConfig, EffectivePhaseConfig } from '../interfaces/competitive-domain.js';

const participantSchema = z.strictObject({
  kind: z.enum(['INDIVIDUAL', 'TEAM']),
  capacityUnit: z.enum(['COMPETITOR', 'PLAYER']),
  minEntries: z.number().int().positive().nullable().optional(),
  maxEntries: z.number().int().positive().nullable().optional(),
});

const teamSchema = z.strictObject({
  playersPerTeam: z.number().int().positive(),
  maxSubstitutes: z.number().int().min(0),
  minimumPlayersToStart: z.number().int().positive(),
  allowSubstitutions: z.boolean().optional(),
  substitutionMoments: z.array(z.enum(['BEFORE_MATCH', 'BETWEEN_UNITS'])).max(2).optional(),
});

const terminationSchema = z.strictObject({
  timeLimitMinutes: z.number().positive().nullable().optional(),
  timeLimitOutcome: z.enum(['HIGHER_SCORE', 'ADDITIONAL_UNIT', 'ARBITRAL_DECISION']).nullable().optional(),
  allowForfeit: z.boolean().nullable().optional(),
  allowDisqualification: z.boolean().nullable().optional(),
  allowArbitralDecision: z.boolean().nullable().optional(),
  maxAdditionalUnits: z.number().int().nonnegative().nullable().optional(),
});

const matchSchema = z.strictObject({
  competitorsPerMatch: z.number().int().positive(),
  seriesFormat: z.enum(['SINGLE_GAME', 'BO1', 'BO3', 'BO5', 'ROUNDS', 'POINTS_WINDOW']),
  winsRequired: z.number().int().positive().nullable().optional(),
  scoringUnit: z.enum(['GAME', 'MAP', 'ROUND', 'LEG', 'SESSION', 'POINT']),
  roundsScorable: z.number().int().positive().nullable().optional(),
  durationMinutes: z.number().positive().nullable().optional(),
});

const scoringSchema = z.strictObject({
  mode: z.enum(['GAME_WINS', 'ROUND_WINS', 'MAP_WINS', 'AGGREGATE_SCORE', 'DIRECT_RESULT', 'TARGET_SCORE', 'BATTLE_ROYALE_POINTS', 'WIN_DRAW_LOSS', 'POSITION_POINTS', 'CUMULATIVE_POINTS']),
  points: z.strictObject({ win: z.number().int(), draw: z.number().int(), loss: z.number().int() }).nullable().optional(),
  allowDraw: z.boolean().optional(),
  targetScore: z.number().positive().nullable().optional(),
  pointsByPlacement: z.record(z.string(), z.number()).nullable().optional(),
  pointsPerElimination: z.number().nonnegative().nullable().optional(),
  metrics: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
});

const classificationSchema = z.strictObject({
  tieBreakers: z.array(z.string().trim().min(1).max(80)).max(20),
  qualifiers: z.number().int().positive().nullable().optional(),
  qualifiedPerGroup: z.number().int().positive().nullable().optional(),
  positionPoints: z.record(z.string(), z.number()).nullable().optional(),
});

const partialRoundSchema = z.strictObject({
  id: z.string().trim().min(1).max(80),
  order: z.number().int().nonnegative(),
  match: matchSchema.partial().nullable().optional(),
  scoring: scoringSchema.partial().nullable().optional(),
  classification: classificationSchema.partial().nullable().optional(),
  termination: terminationSchema.partial().nullable().optional(),
  durationMinutes: z.number().positive().nullable().optional(),
});

const phaseSchema = z.strictObject({
  id: z.string().trim().min(1).max(80),
  kind: z.enum(['BRACKET', 'GROUPS', 'ROUND_ROBIN', 'LOBBY', 'POINTS_TABLE', 'QUALIFICATION', 'DOUBLE_ELIMINATION']),
  order: z.number().int().nonnegative(),
  match: matchSchema.partial().nullable().optional(),
  scoring: scoringSchema.partial().nullable().optional(),
  classification: classificationSchema.partial().nullable().optional(),
  termination: terminationSchema.partial().nullable().optional(),
  rounds: z.array(partialRoundSchema).max(256).optional(),
  groupCount: z.number().int().positive().nullable().optional(),
  qualifiedPerGroup: z.number().int().positive().nullable().optional(),
  nextPhaseId: z.string().trim().min(1).max(80).nullable().optional(),
  source: z.strictObject({ type: z.enum(['PARTICIPANTS', 'PHASE_POSITION', 'GROUP_POSITION', 'BEST_GROUP_POSITION']), phaseId: z.string().trim().min(1).nullable().optional(), groupIds: z.array(z.string().trim().min(1)).max(64).optional(), rank: z.number().int().positive().nullable().optional(), count: z.number().int().positive().nullable().optional() }).nullable().optional(),
  groupCapacity: z.number().int().positive().nullable().optional(),
  distribution: z.enum(['BALANCED', 'MANUAL', 'RANDOM', 'REPRODUCIBLE_DRAW']).optional(),
  seed: z.string().trim().max(120).nullable().optional(),
  lobbySize: z.number().int().positive().nullable().optional(),
  scoredMatches: z.number().int().positive().nullable().optional(),
  grandFinalReset: z.boolean().optional(),
  bracket: z.enum(['UPPER_LOWER', 'SINGLE']).optional(),
});

export const competitiveConfigSchema = z.strictObject({
  schemaVersion: z.literal(1),
  participant: participantSchema,
  team: teamSchema.nullable().optional(),
  format: z.strictObject({ kind: z.enum(['SINGLE_ELIMINATION', 'DOUBLE_ELIMINATION', 'ROUND_ROBIN', 'GROUPS', 'GROUPS_AND_BRACKET', 'POINTS_TABLE', 'BATTLE_ROYALE', 'CUSTOM']), legs: z.union([z.literal(1), z.literal(2)]).optional() }),
  defaults: z.strictObject({ match: matchSchema, scoring: scoringSchema, classification: classificationSchema, termination: terminationSchema.nullable().optional() }),
  phases: z.array(phaseSchema).max(64),
});

export interface CompetitiveConfigIssue {
  code: string;
  path: string;
  message: string;
  severity: 'ERROR' | 'WARNING';
}

const issue = (code: string, path: string, message: string, severity: 'ERROR' | 'WARNING' = 'ERROR'): CompetitiveConfigIssue => ({ code, path, message, severity });

const normalizePersistedPhaseOptionals = (input: unknown): unknown => {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return input;
  const value: any = input;
  if (!Array.isArray(value.phases)) return input;
  const cleanObject = (object: Record<string, unknown>): Record<string, unknown> => {
    const entries: Array<readonly [string, unknown]> = Object.entries(object).flatMap(([key, item]) => {
      if (item === null) return [];
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const nested: Record<string, unknown> = cleanObject(item as Record<string, unknown>);
        return Object.keys(nested).length ? [[key, nested] as const] : [];
      }
      return [[key, item] as const];
    });
    return Object.fromEntries(entries);
  };
  const cleanLayer = (layer: unknown) => {
    if (!layer || typeof layer !== 'object' || Array.isArray(layer)) return layer === null ? undefined : layer;
    return cleanObject(layer as Record<string, unknown>);
  };
  return {
    ...value,
    phases: value.phases.map((phase: any) => ({
      ...phase,
      match: cleanLayer(phase.match),
      scoring: cleanLayer(phase.scoring),
      classification: cleanLayer(phase.classification),
      rounds: Array.isArray(phase.rounds) ? phase.rounds.map((round: any) => ({ ...round, match: cleanLayer(round.match), scoring: cleanLayer(round.scoring), classification: cleanLayer(round.classification) })) : phase.rounds,
    })),
  };
};

const mergeDefined = <T extends Record<string, any>>(base: T, override?: Partial<T>): T => {
  if (!override) return { ...base };
  const result: Record<string, any> = { ...base };
  for (const [key, value] of Object.entries(override)) {
    // Persisted phase/round subdocuments materialize nullable optional fields
    // as null. A field-level null means "inherit"; an explicit termination
    // container reset is handled separately by resolveTerminationLayer.
    if (value === undefined || value === null) continue;
    if (value && typeof value === 'object' && !Array.isArray(value) && result[key] && typeof result[key] === 'object' && !Array.isArray(result[key])) result[key] = mergeDefined(result[key], value);
    else result[key] = value;
  }
  return result as T;
};

const defaultTermination: import('../interfaces/competitive-domain.js').TerminationConfig = {
  timeLimitMinutes: null,
  timeLimitOutcome: 'HIGHER_SCORE',
  allowForfeit: true,
  allowDisqualification: true,
  allowArbitralDecision: false,
  maxAdditionalUnits: 0,
};

/**
 * Resolve one termination layer without collapsing the three states:
 * undefined = inherit, null = explicit absence/reset, object = override.
 */
const resolveTerminationLayer = (
  inherited: import('../interfaces/competitive-domain.js').TerminationConfig,
  override?: Partial<import('../interfaces/competitive-domain.js').TerminationConfig> | null,
) => {
  if (override === null) return { ...defaultTermination };
  // Phase/round subdocuments historically materialize nullable fields as null.
  // Those field-level nulls mean "no override"; the container-level null above
  // remains the explicit reset requested by the competitive contract.
  const defined = override ? Object.fromEntries(Object.entries(override).filter(([, value]) => value !== null)) : undefined;
  return mergeDefined(inherited, defined);
};

export function validateCompetitiveConfig(input: unknown): { config?: CompetitiveConfig; issues: CompetitiveConfigIssue[] } {
  const parsed = competitiveConfigSchema.safeParse(normalizePersistedPhaseOptionals(input));
  if (!parsed.success) return { issues: parsed.error.issues.map((item) => issue('INVALID_SCHEMA', item.path.join('.'), item.message)) };
  const config = parsed.data as CompetitiveConfig;
  const issues: CompetitiveConfigIssue[] = [];
  const phaseIds = new Set<string>();
  const validateUniqueTieBreakers = (values: string[], path: string) => {
    const normalized = values.map((value) => String(value).trim().toUpperCase());
    if (new Set(normalized).size !== normalized.length) issues.push(issue('DUPLICATE_TIEBREAKER', path, 'Los criterios de desempate no pueden repetirse.'));
  };

  if (config.participant.kind === 'TEAM' && !config.team) issues.push(issue('TEAM_CONFIG_REQUIRED', 'team', 'Las competiciones por equipos requieren team.'));
  if (config.participant.kind === 'INDIVIDUAL' && config.team) issues.push(issue('TEAM_CONFIG_NOT_ALLOWED', 'team', 'Una competición individual no debe contener configuración de equipo.'));
  if (config.participant.kind === 'TEAM' && config.participant.capacityUnit !== 'COMPETITOR') issues.push(issue('TEAM_CAPACITY_UNIT_INVALID', 'participant.capacityUnit', 'El cupo de equipos debe medirse por competidor/equipo.'));
  if (config.defaults.match.seriesFormat === 'BO3' && config.defaults.match.winsRequired !== 2) issues.push(issue('BO3_WINS_REQUIRED', 'defaults.match.winsRequired', 'BO3 requiere dos victorias.'));
  if (config.defaults.match.seriesFormat === 'BO5' && config.defaults.match.winsRequired !== 3) issues.push(issue('BO5_WINS_REQUIRED', 'defaults.match.winsRequired', 'BO5 requiere tres victorias.'));
  if ((config.format.kind === 'BATTLE_ROYALE' || config.defaults.scoring.mode === 'BATTLE_ROYALE_POINTS') && config.defaults.match.competitorsPerMatch < 3) issues.push(issue('BATTLE_ROYALE_MIN_COMPETITORS', 'defaults.match.competitorsPerMatch', 'Battle Royale requiere al menos tres competidores por partida.'));
  if (config.defaults.scoring.mode === 'BATTLE_ROYALE_POINTS' && !config.defaults.scoring.pointsByPlacement) issues.push(issue('BATTLE_ROYALE_PLACEMENT_POINTS_REQUIRED', 'defaults.scoring.pointsByPlacement', 'Battle Royale requiere una tabla de posiciones, aunque puede completarse por etapas.'));
  if (config.defaults.scoring.mode === 'CUMULATIVE_POINTS' && !config.defaults.scoring.pointsByPlacement && !config.defaults.scoring.points) issues.push(issue('CUMULATIVE_POINTS_RULES_REQUIRED', 'defaults.scoring', 'La puntuación acumulada requiere reglas de puntos.'));

  validateUniqueTieBreakers(config.defaults.classification.tieBreakers, 'defaults.classification.tieBreakers');
  for (const phase of config.phases) {
    if (phaseIds.has(phase.id)) issues.push(issue('DUPLICATE_PHASE_ID', `phases.${phase.id}`, 'El identificador de fase está repetido.'));
    phaseIds.add(phase.id);
    if (phase.kind === 'GROUPS' && (!phase.groupCount || !phase.qualifiedPerGroup)) issues.push(issue('GROUP_CONFIGURATION_REQUIRED', `phases.${phase.id}`, 'Una fase de grupos requiere cantidad de grupos y clasificados por grupo.'));
    if ((phase.kind === 'LOBBY' || phase.kind === 'POINTS_TABLE') && Number(phase.match?.competitorsPerMatch || config.defaults.match.competitorsPerMatch) < 2) issues.push(issue('MULTI_COMPETITOR_CAPACITY_INVALID', `phases.${phase.id}.match.competitorsPerMatch`, 'La fase requiere al menos dos competidores por partida.'));
    if (config.format.kind === 'BATTLE_ROYALE' && phase.kind === 'LOBBY') {
      const seriesFormat = phase.match?.seriesFormat || config.defaults.match.seriesFormat;
      if (['BO3', 'BO5'].includes(seriesFormat)) issues.push(issue('BATTLE_ROYALE_SERIES_NOT_ALLOWED', `phases.${phase.id}.match.seriesFormat`, 'Battle Royale no utiliza series BO3 ni BO5.'));
      if (!phase.scoredMatches && !phase.match?.roundsScorable) issues.push(issue('BATTLE_ROYALE_SCORED_MATCHES_REQUIRED', `phases.${phase.id}.scoredMatches`, 'Indica cuántas partidas puntuables tendrá cada lobby.'));
      if (!config.defaults.classification.tieBreakers.length && !phase.classification?.tieBreakers?.length) issues.push(issue('BATTLE_ROYALE_TIEBREAKERS_REQUIRED', `phases.${phase.id}.classification.tieBreakers`, 'Battle Royale requiere criterios de desempate explícitos.'));
    }
    if (phase.kind === 'GROUPS' && phase.groupCapacity && phase.groupCount && phase.groupCapacity * phase.groupCount < Number(config.participant.maxEntries || 0)) issues.push(issue('GROUP_CAPACITY_TOO_SMALL', `phases.${phase.id}.groupCapacity`, 'La capacidad declarada de los grupos no cubre la selección máxima.'));
    if (phase.classification?.tieBreakers?.length) validateUniqueTieBreakers(phase.classification.tieBreakers, `phases.${phase.id}.classification.tieBreakers`);
    const roundIds = new Set<string>();
    for (const round of phase.rounds || []) {
      if (roundIds.has(round.id)) issues.push(issue('DUPLICATE_ROUND_ID', `phases.${phase.id}.rounds.${round.id}`, 'El identificador de ronda está repetido en la fase.'));
      roundIds.add(round.id);
    }
  }
  for (const phase of config.phases) if (phase.nextPhaseId && !config.phases.some((candidate) => candidate.id === phase.nextPhaseId)) issues.push(issue('UNKNOWN_NEXT_PHASE', `phases.${phase.id}.nextPhaseId`, 'La fase destino no existe.'));
  const phaseGraph = new Map(config.phases.map((phase) => [phase.id, phase.nextPhaseId ? [phase.nextPhaseId] : []]));
  const visiting = new Set<string>(); const visited = new Set<string>();
  const visit = (id: string): boolean => { if (visiting.has(id)) return true; if (visited.has(id)) return false; visiting.add(id); for (const next of phaseGraph.get(id) || []) if (visit(next)) return true; visiting.delete(id); visited.add(id); return false; };
  if ([...phaseGraph.keys()].some(visit)) issues.push(issue('PHASE_DEPENDENCY_CYCLE', 'phases', 'Las fases no pueden formar ciclos.'));
  for (const phase of config.phases) if (phase.source?.phaseId && !phaseIds.has(phase.source.phaseId)) issues.push(issue('UNKNOWN_SOURCE_PHASE', `phases.${phase.id}.source.phaseId`, 'La fase de origen no existe.'));
  return { config, issues };
}

export function resolveEffectivePhaseConfig(config: CompetitiveConfig, phaseId: string, roundId?: string): EffectivePhaseConfig {
  const phase = config.phases.find((item) => item.id === phaseId);
  if (!phase) throw new Error(`Fase no encontrada: ${phaseId}`);
  const round = roundId ? phase.rounds?.find((item) => item.id === roundId) : undefined;
  if (roundId && !round) throw new Error(`Ronda no encontrada: ${phaseId}/${roundId}`);
  const match = mergeDefined(mergeDefined(config.defaults.match, phase.match), round?.match);
  if (phase.kind === 'LOBBY' && phase.lobbySize) match.competitorsPerMatch = phase.lobbySize;
  const scoring = mergeDefined(mergeDefined(config.defaults.scoring, phase.scoring), round?.scoring);
  const classification = mergeDefined(mergeDefined(config.defaults.classification, phase.classification), round?.classification);
  const termination = resolveTerminationLayer(defaultTermination, config.defaults.termination);
  const phaseTermination = resolveTerminationLayer(termination, phase.termination);
  const effectiveTermination = resolveTerminationLayer(phaseTermination, round?.termination);
  return { phaseId, roundId, match, scoring, classification, termination: effectiveTermination, durationMinutes: round?.durationMinutes ?? match.durationMinutes ?? null };
}

export type LegacyTournamentConfigInput = {
  modality?: 'INDIVIDUAL' | 'TEAM' | null;
  tournamentFormat?: string | null;
  scoringEngine?: string | null;
  maxParticipants?: number | null;
  competitiveConfig?: Record<string, any> | null;
};

export function adaptLegacyTournamentConfig(input: LegacyTournamentConfigInput): CompetitiveConfig {
  const legacy = input.competitiveConfig || {};
  const defaults = legacy.defaultMatchConfig || {};
  const participantConfig = legacy.participantConfig || {};
  const scoringConfig = legacy.scoringConfig || {};
  const kind = input.modality === 'TEAM' ? 'TEAM' : 'INDIVIDUAL';
  const formatKind = (input.tournamentFormat || 'SINGLE_ELIMINATION') as CompetitiveConfig['format']['kind'];
  const battleRoyaleScoring = input.scoringEngine === 'BATTLE_ROYALE_POINTS';
  const battleRoyale = formatKind === 'BATTLE_ROYALE' || battleRoyaleScoring;
  const seriesFormat = battleRoyale ? 'POINTS_WINDOW' : defaults.bestOf === 3 ? 'BO3' : defaults.bestOf === 5 ? 'BO5' : 'BO1';
  const phaseKind = formatKind === 'GROUPS' || formatKind === 'GROUPS_AND_BRACKET' ? 'GROUPS' : formatKind === 'DOUBLE_ELIMINATION' ? 'DOUBLE_ELIMINATION' : formatKind === 'BATTLE_ROYALE' ? 'LOBBY' : formatKind === 'POINTS_TABLE' ? 'POINTS_TABLE' : formatKind === 'ROUND_ROBIN' ? 'ROUND_ROBIN' : 'BRACKET';
  const mainPhase: any = { id: 'main', kind: phaseKind, order: 1, groupCount: legacy.groupCount || (phaseKind === 'GROUPS' ? 2 : null), groupCapacity: legacy.groupCapacity || null, qualifiedPerGroup: legacy.qualifiedPerGroup || 1, lobbySize: legacy.lobbySize || null, scoredMatches: legacy.scoredMatches || null, grandFinalReset: Boolean(legacy.grandFinalReset), bracket: formatKind === 'DOUBLE_ELIMINATION' ? 'UPPER_LOWER' : 'SINGLE' };
  const phases: any[] = formatKind === 'GROUPS_AND_BRACKET' ? [mainPhase, { id: 'bracket', kind: 'BRACKET', order: 2, source: { type: 'GROUP_POSITION', count: (legacy.qualifiedPerGroup || 1) * (legacy.groupCount || 2) } }] : [mainPhase];
  return {
    schemaVersion: 1,
    participant: { kind, capacityUnit: kind === 'TEAM' ? 'COMPETITOR' : 'COMPETITOR', minEntries: participantConfig.minEntries ?? null, maxEntries: input.maxParticipants ?? participantConfig.maxEntries ?? null },
    team: kind === 'TEAM' && legacy.teamConfig ? { playersPerTeam: legacy.teamConfig.playersPerTeam || 1, maxSubstitutes: legacy.teamConfig.maxSubstitutes || 0, minimumPlayersToStart: legacy.teamConfig.minimumPlayersToStart || legacy.teamConfig.playersPerTeam || 1 } : null,
    format: { kind: formatKind, legs: legacy.legs === 2 ? 2 : 1 },
    defaults: {
      match: { competitorsPerMatch: legacy.participantsPerMatch || defaults.competitorsPerMatch || (battleRoyale ? legacy.lobbySize || 10 : 2), seriesFormat, winsRequired: defaults.winsRequired ?? (seriesFormat === 'BO3' ? 2 : seriesFormat === 'BO5' ? 3 : 1), scoringUnit: defaults.unit || (battleRoyale ? 'SESSION' : 'GAME'), roundsScorable: defaults.totalLegs ?? null, durationMinutes: defaults.durationMinutes ?? null },
      scoring: { mode: (input.scoringEngine || 'GAME_WINS') as CompetitiveConfig['defaults']['scoring']['mode'], points: scoringConfig.points || null, allowDraw: defaults.allowDraw ?? false, targetScore: defaults.targetScore ?? null, pointsByPlacement: scoringConfig.placementPoints || scoringConfig.pointsByPlacement || null, pointsPerElimination: scoringConfig.pointsPerElimination ?? null, metrics: scoringConfig.metrics || [] },
      classification: { tieBreakers: defaults.tieBreaker ? [defaults.tieBreaker] : ['POINTS'], qualifiers: null, qualifiedPerGroup: null },
    },
    phases,
  };
}
