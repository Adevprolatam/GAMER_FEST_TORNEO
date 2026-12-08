export type CompetitiveParticipantType = 'INDIVIDUAL' | 'TEAM';
export type CapacityUnit = 'COMPETITOR' | 'PLAYER';
export type CompetitiveFormatKind =
  | 'SINGLE_ELIMINATION'
  | 'DOUBLE_ELIMINATION'
  | 'ROUND_ROBIN'
  | 'GROUPS'
  | 'GROUPS_AND_BRACKET'
  | 'POINTS_TABLE'
  | 'BATTLE_ROYALE'
  | 'CUSTOM';
export type PhaseKind = 'BRACKET' | 'GROUPS' | 'ROUND_ROBIN' | 'LOBBY' | 'POINTS_TABLE' | 'QUALIFICATION' | 'DOUBLE_ELIMINATION';
export type SeriesFormat = 'SINGLE_GAME' | 'BO1' | 'BO3' | 'BO5' | 'ROUNDS' | 'POINTS_WINDOW';
export type ScoringMode =
  | 'GAME_WINS'
  | 'ROUND_WINS'
  | 'MAP_WINS'
  | 'AGGREGATE_SCORE'
  | 'DIRECT_RESULT'
  | 'TARGET_SCORE'
  | 'BATTLE_ROYALE_POINTS'
  | 'WIN_DRAW_LOSS'
  | 'POSITION_POINTS'
  | 'CUMULATIVE_POINTS';
export type TimeLimitOutcome = 'HIGHER_SCORE' | 'ADDITIONAL_UNIT' | 'ARBITRAL_DECISION';

export interface ParticipantConfig {
  kind: CompetitiveParticipantType;
  capacityUnit: CapacityUnit;
  minEntries?: number | null;
  maxEntries?: number | null;
}

export interface TeamConfig {
  playersPerTeam: number;
  maxSubstitutes: number;
  minimumPlayersToStart: number;
  allowSubstitutions?: boolean;
  substitutionMoments?: Array<'BEFORE_MATCH' | 'BETWEEN_UNITS'>;
}

export interface TerminationConfig {
  timeLimitMinutes?: number | null;
  timeLimitOutcome?: TimeLimitOutcome;
  allowForfeit?: boolean;
  allowDisqualification?: boolean;
  allowArbitralDecision?: boolean;
  maxAdditionalUnits?: number | null;
}

export interface MatchConfig {
  competitorsPerMatch: number;
  seriesFormat: SeriesFormat;
  winsRequired?: number | null;
  scoringUnit: 'GAME' | 'MAP' | 'ROUND' | 'LEG' | 'SESSION' | 'POINT';
  roundsScorable?: number | null;
  durationMinutes?: number | null;
}

export interface ClassificationConfig {
  tieBreakers: string[];
  qualifiers?: number | null;
  qualifiedPerGroup?: number | null;
  positionPoints?: Record<string, number> | null;
}

export interface ScoringConfig {
  mode: ScoringMode;
  points?: { win: number; draw: number; loss: number } | null;
  allowDraw?: boolean;
  targetScore?: number | null;
  pointsByPlacement?: Record<string, number> | null;
  pointsPerElimination?: number | null;
  metrics?: string[];
}

export interface RoundOverride {
  id: string;
  order: number;
  match?: Partial<MatchConfig>;
  scoring?: Partial<ScoringConfig>;
  classification?: Partial<ClassificationConfig>;
  /** undefined inherits the parent layer; null explicitly resets special termination rules. */
  termination?: Partial<TerminationConfig> | null;
  durationMinutes?: number | null;
}

export interface PhaseConfig {
  id: string;
  kind: PhaseKind;
  order: number;
  match?: Partial<MatchConfig>;
  scoring?: Partial<ScoringConfig>;
  classification?: Partial<ClassificationConfig>;
  /** undefined inherits defaults; null explicitly resets special termination rules. */
  termination?: Partial<TerminationConfig> | null;
  rounds?: RoundOverride[];
  groupCount?: number | null;
  qualifiedPerGroup?: number | null;
  nextPhaseId?: string | null;
  source?: { type: 'PARTICIPANTS' | 'PHASE_POSITION' | 'GROUP_POSITION' | 'BEST_GROUP_POSITION'; phaseId?: string | null; groupIds?: string[]; rank?: number | null; count?: number | null } | null;
  groupCapacity?: number | null;
  distribution?: 'BALANCED' | 'MANUAL' | 'RANDOM' | 'REPRODUCIBLE_DRAW';
  seed?: string | null;
  lobbySize?: number | null;
  scoredMatches?: number | null;
  grandFinalReset?: boolean;
  bracket?: 'UPPER_LOWER' | 'SINGLE';
}

export interface CompetitiveConfig {
  schemaVersion: number;
  participant: ParticipantConfig;
  team?: TeamConfig | null;
  format: { kind: CompetitiveFormatKind; legs?: 1 | 2 };
  defaults: {
    match: MatchConfig;
    scoring: ScoringConfig;
    classification: ClassificationConfig;
    /** undefined uses engine defaults; null explicitly means no special condition. */
    termination?: TerminationConfig | null;
  };
  phases: PhaseConfig[];
}

export interface EffectivePhaseConfig {
  phaseId: string;
  roundId?: string;
  match: MatchConfig;
  scoring: ScoringConfig;
  classification: ClassificationConfig;
  termination: TerminationConfig;
  durationMinutes?: number | null;
}

export interface ExternalParticipantIdentity {
  source: 'MARIADB';
  externalGameId: string;
  externalParticipantId: string;
  externalRegistrationId: string | null;
  externalTeamId: string | null;
  responsibleExternalUserId: string | null;
  displayName: string;
  captainName: string | null;
  memberNames: string[];
}

export interface NormalizedCompetitor {
  slot: number;
  competitorKey: string | null;
  displayName: string | null;
  participantId: string | null;
  teamId: string | null;
  source?: { type: string; matchId?: string | null; phaseId?: string | null; rank?: number | null };
  score?: number | null;
  placement?: number | null;
}

export interface NormalizedMatch {
  id: string | null;
  tournamentId: string | null;
  phaseId: string | null;
  groupId: string | null;
  sourceNodeId: string | null;
  organizationVersion: number | null;
  competitors: NormalizedCompetitor[];
  legacy: { sideA: unknown; sideB: unknown } | null;
}
