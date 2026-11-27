import { closeMongo, connectMongo } from '../config/mongodb.config.js';
import { CatalogGameModel } from '../models/catalog-game.model.js';
import { TournamentTemplateModel } from '../models/tournament-template.model.js';
import { TournamentModel } from '../models/tournament.model.js';

async function main() {
  await connectMongo();
  try {
    const games: any[] = await CatalogGameModel.find({ active: true }).select('source.name content.displayName supportedModalities').lean();
    const result = [];
    for (const game of games) {
      const templates: any[] = await TournamentTemplateModel.find({ gameId: game._id, active: true }).sort({ version: -1 }).lean();
      const tournaments: any[] = await TournamentModel.find({ gameId: game._id }).select('name status modality competitiveConfig templateVersion').lean();
      result.push({ game: game.content?.displayName || game.source?.name, modalities: game.supportedModalities, templates: templates.map((template) => ({ version: template.version, modality: template.modality, format: template.tournamentFormat, scoring: template.scoringEngine, team: template.teamConfig, match: template.defaultMatchConfig, punctualityMinutes: template.punctualityMinutes, rules: template.rules?.length || 0, pending: template.pendingDecisions || [] })), tournaments: tournaments.map((tournament) => ({ name: tournament.name, status: tournament.status, modality: tournament.modality, templateVersion: tournament.templateVersion, team: tournament.competitiveConfig?.teamConfig, match: tournament.competitiveConfig?.defaultMatchConfig, pending: tournament.competitiveConfig?.pendingDecisions || [] })) });
    }
    console.log(JSON.stringify(result, null, 2));
  } finally { await closeMongo(); }
}
void main().catch((error) => { console.error(error instanceof Error ? error.message : 'Audit failed'); process.exitCode = 1; });
