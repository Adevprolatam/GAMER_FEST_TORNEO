import { Schema, model } from 'mongoose';

const AssignmentSchema = new Schema({ nodeId: { type: String, required: true }, slot: { type: Number, required: true, min: 0 }, competitorKey: { type: String, required: true } }, { _id: false });
const EdgeSchema = new Schema({ fromNodeId: { type: String, required: true }, fromSlot: { type: String, required: true }, toNodeId: { type: String, required: true }, toSlot: { type: Number, required: true, min: 0 } }, { _id: false });

const JudgeOrganizationSchema = new Schema({
  tournamentId: { type: Schema.Types.ObjectId, ref: 'GamerFestTournament', required: true, unique: true, index: true },
  gameId: { type: Schema.Types.ObjectId, ref: 'GamerFestCatalogGame', required: true, index: true },
  participantType: { type: String, enum: ['INDIVIDUAL', 'TEAM'], required: true },
  format: { type: String, required: true },
  matchFormat: { type: String, default: 'BO1' },
  participantIds: { type: [String], default: [] },
  schemaVersion: { type: Number, default: 1 },
  configurationVersion: { type: Number, default: 0 },
  assignments: { type: [AssignmentSchema], default: [] },
  edges: { type: [EdgeSchema], default: [] },
  configuration: { type: Schema.Types.Mixed, default: {} },
  phases: { type: [Schema.Types.Mixed], default: [] },
  nodes: { type: [Schema.Types.Mixed], default: [] },
  status: { type: String, enum: ['DRAFT', 'PUBLISHED'], default: 'DRAFT', index: true },
  version: { type: Number, default: 1 },
  updatedBy: { type: Schema.Types.ObjectId, ref: 'GamerFestUser', required: true },
  publishedAt: { type: Date, default: null },
  publicationState: { type: String, enum: ['DRAFT', 'PUBLISHING', 'PUBLISHED', 'PUBLISH_FAILED'], default: 'DRAFT', index: true },
  publicationRunId: { type: String, default: null, index: true },
  publishedVersion: { type: Number, default: null },
}, { timestamps: true, versionKey: false, collection: 'judge_organizations' });

JudgeOrganizationSchema.index({ tournamentId: 1, version: 1 });

export const JudgeOrganizationModel = model('GamerFestJudgeOrganization', JudgeOrganizationSchema, 'judge_organizations');
