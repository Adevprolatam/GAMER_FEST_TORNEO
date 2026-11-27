import { closeMongo, connectMongo } from '../config/mongodb.config.js';
import { CatalogGameModel } from '../models/catalog-game.model.js';
import { TournamentModel } from '../models/tournament.model.js';
import { TournamentTemplateModel } from '../models/tournament-template.model.js';
import { UserModel } from '../models/user.model.js';

const EDITION = 'GAMERFEST_2026';
const slugify = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function main() {
  await connectMongo();
  try {
    const admin: any = await UserModel.findOne({ role: 'ADMIN' }).select('_id').lean();
    if (!admin) throw new Error('No existe un administrador para registrar la inicialización.');
    const games: any[] = await CatalogGameModel.find({ active: true, published: true }).sort({ displayOrder: 1 }).lean();
    const report = { created: 0, existing: 0, conflicts: 0, missingTemplate: 0, games: games.length };
    for (const game of games) {
      for (const modality of game.supportedModalities || []) {
        const matches: any[] = await TournamentModel.find({ edition: EDITION, gameId: game._id, modality }).select('_id name status').lean();
        if (matches.length > 1) { report.conflicts++; continue; }
        if (matches.length === 1) { report.existing++; continue; }
        const template: any = await TournamentTemplateModel.findOne({ gameId: game._id, modality, active: true }).sort({ version: -1 }).lean();
        if (!template) { report.missingTemplate++; continue; }
        const displayName = game.content?.displayName || game.source?.name;
        await TournamentModel.create({ name: `${displayName} 2026`, slug: `${slugify(displayName)}-2026-${modality.toLowerCase()}`, edition: EDITION, gameId: game._id, templateId: template._id, templateVersion: template.version, modality, competitionType: template.competitionType, tournamentFormat: template.tournamentFormat, scoringEngine: template.scoringEngine, competitiveConfig: { defaultMatchConfig: template.defaultMatchConfig, phaseOverrides: template.phaseOverrides, participantConfig: template.participantConfig, teamConfig: template.teamConfig, scoringConfig: template.scoringConfig, evidenceConfig: template.evidenceConfig, pendingDecisions: template.pendingDecisions }, scoringSystem: template.tournamentFormat === 'POINTS_TABLE' ? 'POINTS' : template.tournamentFormat === 'GROUPS' ? 'GROUPS' : 'SINGLE_ELIMINATION', maxParticipants: template.participantConfig?.maxEntries ?? template.participantConfig?.exactEntries ?? null, rules: template.rules?.join('\n') || '', status: 'DRAFT', createdBy: admin._id, updatedBy: admin._id });
        report.created++;
      }
    }
    console.log(JSON.stringify(report, null, 2));
  } finally { await closeMongo(); }
}
void main().catch((error) => { console.error(error instanceof Error ? error.message : 'Tournament seed failed'); process.exitCode = 1; });
