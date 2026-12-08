import { Schema, model } from 'mongoose';
import { TournamentModality, TournamentStatus, ScoringSystem } from '../enums/tournament.enum.js';
import { CompetitionType, TournamentFormat, ScoringEngine } from '../enums/competition.enum.js';
import { Schema as MongooseSchema } from 'mongoose';

const TournamentCapacitySchema = new MongooseSchema({
  policy: { type: String, enum: ['INHERIT_EXTERNAL', 'CUSTOM_LIMIT'], default: 'INHERIT_EXTERNAL' },
  externalLimit: { type: Number, default: null },
  externalUnit: { type: String, enum: ['PLAYER', 'COMPETITOR', 'UNKNOWN'], default: 'UNKNOWN' },
  externalSyncedAt: { type: Date, default: null },
  customLimit: { type: Number, default: null },
  effectiveLimit: { type: Number, default: null },
}, { _id: false });

const StructuredParticipantConfigurationSchema = new MongooseSchema({
  kind: { type: String, enum: ['INDIVIDUAL', 'TEAM'], required: true },
  capacityUnit: { type: String, enum: ['COMPETITOR', 'PLAYER'], required: true },
  minEntries: { type: Number, default: null },
  maxEntries: { type: Number, default: null },
}, { _id: false });

const StructuredTeamConfigurationSchema = new MongooseSchema({
  playersPerTeam: { type: Number, required: true },
  maxSubstitutes: { type: Number, required: true, default: 0 },
  minimumPlayersToStart: { type: Number, required: true },
  allowSubstitutions: { type: Boolean, default: false },
  substitutionMoments: { type: [String], enum: ['BEFORE_MATCH', 'BETWEEN_UNITS'], default: ['BEFORE_MATCH'] },
}, { _id: false });

const StructuredTerminationConfigurationSchema = new MongooseSchema({
  timeLimitMinutes: { type: Number, default: null },
  timeLimitOutcome: { type: String, enum: ['HIGHER_SCORE', 'ADDITIONAL_UNIT', 'ARBITRAL_DECISION'], default: 'HIGHER_SCORE' },
  allowForfeit: { type: Boolean, default: true },
  allowDisqualification: { type: Boolean, default: true },
  allowArbitralDecision: { type: Boolean, default: false },
  maxAdditionalUnits: { type: Number, default: 0 },
}, { _id: false });

const StructuredMatchConfigurationSchema = new MongooseSchema({
  competitorsPerMatch: { type: Number, required: true },
  seriesFormat: { type: String, enum: ['SINGLE_GAME', 'BO1', 'BO3', 'BO5', 'ROUNDS', 'POINTS_WINDOW'], required: true },
  winsRequired: { type: Number, default: null },
  scoringUnit: { type: String, enum: ['GAME', 'MAP', 'ROUND', 'LEG', 'SESSION', 'POINT'], required: true },
  roundsScorable: { type: Number, default: null },
  durationMinutes: { type: Number, default: null },
}, { _id: false });

const StructuredScoringConfigurationSchema = new MongooseSchema({
  mode: { type: String, enum: ['GAME_WINS', 'ROUND_WINS', 'MAP_WINS', 'AGGREGATE_SCORE', 'DIRECT_RESULT', 'TARGET_SCORE', 'BATTLE_ROYALE_POINTS', 'WIN_DRAW_LOSS', 'POSITION_POINTS', 'CUMULATIVE_POINTS'], required: true },
  points: { win: { type: Number, default: null }, draw: { type: Number, default: null }, loss: { type: Number, default: null } },
  allowDraw: { type: Boolean, default: false },
  targetScore: { type: Number, default: null },
  pointsByPlacement: { type: MongooseSchema.Types.Mixed, default: null },
  pointsPerElimination: { type: Number, default: null },
  metrics: { type: [String], default: [] },
}, { _id: false });

const StructuredClassificationConfigurationSchema = new MongooseSchema({
  tieBreakers: { type: [String], required: true, default: [] },
  qualifiers: { type: Number, default: null },
  qualifiedPerGroup: { type: Number, default: null },
  positionPoints: { type: MongooseSchema.Types.Mixed, default: null },
}, { _id: false });

const PhaseMatchOverrideSchema = new MongooseSchema({
  competitorsPerMatch: { type: Number, default: null },
  seriesFormat: { type: String, enum: ['SINGLE_GAME', 'BO1', 'BO3', 'BO5', 'ROUNDS', 'POINTS_WINDOW'], default: null },
  winsRequired: { type: Number, default: null },
  scoringUnit: { type: String, enum: ['GAME', 'MAP', 'ROUND', 'LEG', 'SESSION', 'POINT'], default: null },
  roundsScorable: { type: Number, default: null },
  durationMinutes: { type: Number, default: null },
}, { _id: false });

const PhaseScoringOverrideSchema = new MongooseSchema({
  mode: { type: String, enum: ['GAME_WINS', 'ROUND_WINS', 'MAP_WINS', 'AGGREGATE_SCORE', 'DIRECT_RESULT', 'TARGET_SCORE', 'BATTLE_ROYALE_POINTS', 'WIN_DRAW_LOSS', 'POSITION_POINTS', 'CUMULATIVE_POINTS'], default: null },
  points: { win: { type: Number, default: null }, draw: { type: Number, default: null }, loss: { type: Number, default: null } },
  allowDraw: { type: Boolean, default: null },
  targetScore: { type: Number, default: null },
}, { _id: false });

const PhaseClassificationOverrideSchema = new MongooseSchema({
  tieBreakers: { type: [String], default: undefined },
  qualifiers: { type: Number, default: null },
  qualifiedPerGroup: { type: Number, default: null },
}, { _id: false });

const PhaseTerminationOverrideSchema = new MongooseSchema({
  timeLimitMinutes: { type: Number, default: null },
  timeLimitOutcome: { type: String, enum: ['HIGHER_SCORE', 'ADDITIONAL_UNIT', 'ARBITRAL_DECISION'], default: null },
  allowForfeit: { type: Boolean, default: null },
  allowDisqualification: { type: Boolean, default: null },
  allowArbitralDecision: { type: Boolean, default: null },
  maxAdditionalUnits: { type: Number, default: null },
}, { _id: false });

const StructuredRoundConfigurationSchema = new MongooseSchema({
  id: { type: String, required: true },
  order: { type: Number, required: true },
  match: { type: PhaseMatchOverrideSchema, default: null },
  scoring: { type: PhaseScoringOverrideSchema, default: null },
  classification: { type: PhaseClassificationOverrideSchema, default: null },
  termination: { type: PhaseTerminationOverrideSchema, default: null },
  durationMinutes: { type: Number, default: null },
}, { _id: false });

const StructuredPhaseConfigurationSchema = new MongooseSchema({
  id: { type: String, required: true },
  kind: { type: String, enum: ['BRACKET', 'GROUPS', 'ROUND_ROBIN', 'LOBBY', 'POINTS_TABLE', 'QUALIFICATION', 'DOUBLE_ELIMINATION'], required: true },
  order: { type: Number, required: true },
  match: { type: PhaseMatchOverrideSchema, default: null },
  scoring: { type: PhaseScoringOverrideSchema, default: null },
  classification: { type: PhaseClassificationOverrideSchema, default: null },
  termination: { type: PhaseTerminationOverrideSchema, default: null },
  rounds: { type: [StructuredRoundConfigurationSchema], default: [] },
  groupCount: { type: Number, default: null },
  qualifiedPerGroup: { type: Number, default: null },
  nextPhaseId: { type: String, default: null },
  source: { type: MongooseSchema.Types.Mixed, default: null },
  groupCapacity: { type: Number, default: null },
  distribution: { type: String, enum: ['BALANCED', 'MANUAL', 'RANDOM', 'REPRODUCIBLE_DRAW'], default: 'BALANCED' },
  seed: { type: String, default: null },
  lobbySize: { type: Number, default: null },
  scoredMatches: { type: Number, default: null },
  grandFinalReset: { type: Boolean, default: false },
  bracket: { type: String, enum: ['UPPER_LOWER', 'SINGLE'], default: 'SINGLE' },
}, { _id: false });

const StructuredCompetitiveConfigurationSchema = new MongooseSchema({
  schemaVersion: { type: Number, required: true, default: 1 },
  participant: { type: StructuredParticipantConfigurationSchema, required: true },
  team: { type: StructuredTeamConfigurationSchema, default: null },
  format: { kind: { type: String, enum: ['SINGLE_ELIMINATION', 'DOUBLE_ELIMINATION', 'ROUND_ROBIN', 'GROUPS', 'GROUPS_AND_BRACKET', 'POINTS_TABLE', 'BATTLE_ROYALE', 'CUSTOM'], required: true }, legs: { type: Number, enum: [1, 2], default: 1 } },
  defaults: { match: { type: StructuredMatchConfigurationSchema, required: true }, scoring: { type: StructuredScoringConfigurationSchema, required: true }, classification: { type: StructuredClassificationConfigurationSchema, required: true }, termination: { type: StructuredTerminationConfigurationSchema, default: null } },
  phases: { type: [StructuredPhaseConfigurationSchema], default: [] },
}, { _id: false });

const TournamentSchema = new Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, index: true },
  edition: { type: String, default: 'GAMERFEST_2026', index: true },
  gameId: { type: Schema.Types.ObjectId, ref: 'GamerFestCatalogGame', required: true, index: true },
  templateId: { type: Schema.Types.ObjectId, ref: 'GamerFestTournamentTemplate', default: null },
  templateVersion: { type: Number, default: null },
  modality: { type: String, enum: Object.values(TournamentModality), required: true },
  eventMode: { type: String, enum: ['PRESENCIAL', 'VIRTUAL', 'HIBRIDA'], default: null, index: true },
  logistics: { type: Schema.Types.Mixed, default: null },
  competitionType: { type: String, enum: Object.values(CompetitionType), default: null },
  tournamentFormat: { type: String, enum: [...Object.values(TournamentFormat), null], default: null },
  scoringEngine: { type: String, enum: [...Object.values(ScoringEngine), null], default: null },
  competitiveConfig: { type: Schema.Types.Mixed, default: null },
  competitiveConfiguration: { type: StructuredCompetitiveConfigurationSchema, default: null },
  competitiveConfigurationVersion: { type: Number, default: 0 },
  officialOrganizationVersion: { type: Number, default: null },
  publicationState: { type: String, enum: ['DRAFT', 'PUBLISHING', 'PUBLISHED', 'PUBLISH_FAILED'], default: 'DRAFT', index: true },
  status: { type: String, enum: Object.values(TournamentStatus), default: TournamentStatus.DRAFT, index: true },
  scoringSystem: { type: String, enum: Object.values(ScoringSystem), required: true },
  points: { win: { type: Number, default: 3 }, draw: { type: Number, default: 1 }, loss: { type: Number, default: 0 } },
  maxParticipants: { type: Number, default: null },
  capacity: { type: TournamentCapacitySchema, default: () => ({ policy: 'INHERIT_EXTERNAL', externalUnit: 'UNKNOWN' }) },
  quotaReserved: { type: Boolean, default: false },
  cancellationReason: { type: String, default: null, maxlength: 500 },
  archivedAt: { type: Date, default: null, index: true },
  archivedBy: { type: Schema.Types.ObjectId, ref: 'GamerFestUser', default: null },
  registrationStartsAt: Date,
  registrationEndsAt: Date,
  startsAt: Date,
  description: { type: String, default: '', maxlength: 5000 },
  rules: { type: String, default: '' },
  createdBy: { type: Schema.Types.ObjectId, ref: 'GamerFestUser', required: true },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'GamerFestUser', required: true },
}, { timestamps: true, versionKey: false, collection: 'tournaments' });

TournamentSchema.index({ gameId: 1, status: 1 });
TournamentSchema.index({ edition: 1, gameId: 1, modality: 1 });

export const TournamentModel = model('GamerFestTournament', TournamentSchema, 'tournaments');
