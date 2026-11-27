import { closeMongo, connectMongo } from '../config/mongodb.config.js';
import { CatalogGameModel } from '../models/catalog-game.model.js';
import { TournamentTemplateModel } from '../models/tournament-template.model.js';
import { TournamentModel } from '../models/tournament.model.js';

const rules = ['Competición por equipos 5 contra 5.', 'Cada equipo registra cinco titulares; se requieren al menos cuatro jugadores para iniciar.', 'La serie se disputa al mejor de tres mapas (BO3); gana quien consiga dos mapas.', 'Se realiza veto y selección de mapas.', 'No se permite veto de agentes.', 'La tolerancia de puntualidad es de cinco minutos.'];
const match = { scoringEngine: 'MAP_WINS', bestOf: 3, winsRequired: 2, unit: 'MAP', totalLegs: null, targetScore: null, durationMinutes: null, allowDraw: false, tieBreaker: null };
const team = { playersPerTeam: 5, maxSubstitutes: null, minimumPlayersToStart: 4 };

async function main() {
  await connectMongo();
  try {
    const game: any = await CatalogGameModel.findOne({ 'source.name': 'Valorant' }).lean();
    if (!game) throw new Error('No se encontró el juego Valorant.');
    const template: any = await TournamentTemplateModel.findOne({ gameId: game._id, modality: 'TEAM', version: 1, active: true });
    if (!template) throw new Error('No se encontró la plantilla TEAM de Valorant.');
    const safeTemplate = template.teamConfig?.playersPerTeam === 4 && template.teamConfig?.minimumPlayersToStart === 4 && !template.defaultMatchConfig?.bestOf && !template.punctualityMinutes && (!template.rules || template.rules.length === 0);
    if (safeTemplate) { template.teamConfig = team; template.defaultMatchConfig = match; template.punctualityMinutes = 5; template.rules = rules; template.pendingDecisions = []; template.reviewStatus = 'READY'; await template.save(); }
    const tournaments: any[] = await TournamentModel.find({ gameId: game._id, modality: 'TEAM', status: 'DRAFT' }); let updated = 0;
    for (const tournament of tournaments) {
      const config = tournament.competitiveConfig || {}; const safeTournament = config.teamConfig?.playersPerTeam === 4 && config.teamConfig?.minimumPlayersToStart === 4 && !config.defaultMatchConfig?.bestOf && (!tournament.rules || tournament.rules.trim() === '');
      if (!safeTournament) continue;
      tournament.tournamentFormat = 'SINGLE_ELIMINATION'; tournament.scoringEngine = 'MAP_WINS'; tournament.competitiveConfig = { ...config, defaultMatchConfig: match, teamConfig: team, pendingDecisions: [], punctualityMinutes: 5 }; tournament.rules = rules.join('\n'); await tournament.save(); updated++;
    }
    console.log(JSON.stringify({ templateUpdated: safeTemplate, draftTournamentsUpdated: updated, skippedCustomizedTournaments: tournaments.length - updated }, null, 2));
  } finally { await closeMongo(); }
}
void main().catch((error) => { console.error(error instanceof Error ? error.message : 'Repair failed'); process.exitCode = 1; });
