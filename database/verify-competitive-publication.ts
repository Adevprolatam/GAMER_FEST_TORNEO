import { closeMongo, connectMongo } from '../config/mongodb.config.js';
import { JudgeOrganizationModel } from '../models/judge-organization.model.js';
import { MatchModel } from '../models/match.model.js';
import { TournamentModel } from '../models/tournament.model.js';

const run = async () => {
  await connectMongo({ maxAttempts: 1, serverSelectionTimeoutMS: 5_000, connectTimeoutMS: 5_000, socketTimeoutMS: 5_000 });
  const organizations: any[] = await JudgeOrganizationModel.find({ publicationState: 'PUBLISHED' }).select('tournamentId version publishedVersion nodes assignments').lean();
  const reports: any[] = [];
  for (const organization of organizations) {
    const version = Number(organization.publishedVersion || organization.version);
    const matches: any[] = await MatchModel.find({ tournamentId: organization.tournamentId, organizationVersion: version }).select('sourceNodeId competitors publicationState public').lean();
    const nodes = new Map((organization.nodes || []).map((node: any) => [String(node.id), node]));
    const mismatches = matches.flatMap((match) => {
      const node: any = nodes.get(String(match.sourceNodeId));
      if (!node) return [{ sourceNodeId: match.sourceNodeId, code: 'NODE_NOT_FOUND' }];
      const expected = (node.slots || []).map((slot: any) => ({ slot: Number(slot.index), competitorKey: slot.source?.competitorKey || null }));
      const actual = (match.competitors || []).map((slot: any) => ({ slot: Number(slot.slot), competitorKey: slot.competitorKey || null }));
      return JSON.stringify(expected) === JSON.stringify(actual) ? [] : [{ sourceNodeId: match.sourceNodeId, code: 'COMPETITOR_ASSIGNMENT_MISMATCH' }];
    });
    reports.push({ tournamentId: String(organization.tournamentId), publishedVersion: version, officialMatchCount: matches.filter((match) => match.publicationState === 'OFFICIAL' && match.public).length, pendingOrSupersededPublic: matches.filter((match) => ['PENDING', 'SUPERSEDED'].includes(match.publicationState) && match.public).length, mismatches });
  }
  const activeVersions = await TournamentModel.aggregate([{ $match: { officialOrganizationVersion: { $ne: null }, publicationState: 'PUBLISHED' } }, { $group: { _id: '$_id', versions: { $addToSet: '$officialOrganizationVersion' }, count: { $sum: 1 } } }]);
  console.log(JSON.stringify({ readOnly: true, publishedOrganizations: reports, activeVersionCheck: activeVersions.map((item) => ({ tournamentId: String(item._id), versions: item.versions, hasSingleActiveVersion: item.versions.length === 1 })) }, null, 2));
};

run().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; }).finally(() => closeMongo().catch(() => undefined));
