import { CatalogGameModel } from '../models/catalog-game.model.js';
import { TournamentModel } from '../models/tournament.model.js';
import { TournamentTemplateModel } from '../models/tournament-template.model.js';
import { AppError } from '../errors/app.error.js';
import { TournamentModality } from '../enums/tournament.enum.js';
import { adaptLegacyTournamentConfig, validateCompetitiveConfig } from '../validators/competitive-config.validator.js';

const gameFields = 'source.name source.images content.displayName content.cover content.banner slug supportedModalities';
const slugify = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export class TournamentService {
  async list() {
    return TournamentModel.find().populate('gameId', gameFields).sort({ createdAt: -1 }).lean();
  }

  async get(id: string) {
    const tournament = await TournamentModel.findById(id).populate('gameId', gameFields).lean();
    if (!tournament) throw new AppError(404, 'Torneo no encontrado');
    return tournament;
  }

  async create(input: any, userId: string) {
    const game: any = await CatalogGameModel.findById(input.gameId).lean();
    if (!game || !game.active) throw new AppError(400, 'El juego no existe o está inactivo');
    let data: any = { ...input };
    if (input.templateId) {
      const template: any = await TournamentTemplateModel.findOne({ _id: input.templateId, gameId: input.gameId, active: true }).lean();
      if (!template) throw new AppError(400, 'La plantilla no pertenece al juego o está inactiva');
      if (!game.supportedModalities.includes(template.modality as TournamentModality)) throw new AppError(422, 'MODALITY_NOT_SUPPORTED');
      data = { ...data, modality: template.modality, competitionType: template.competitionType, tournamentFormat: template.tournamentFormat, scoringEngine: template.scoringEngine, templateVersion: template.version, competitiveConfig: { defaultMatchConfig: template.defaultMatchConfig, phaseOverrides: template.phaseOverrides, participantConfig: template.participantConfig, teamConfig: template.teamConfig, scoringConfig: template.scoringConfig, evidenceConfig: template.evidenceConfig, pendingDecisions: template.pendingDecisions }, rules: template.rules.join('\n'), maxParticipants: input.maxEntries ?? template.participantConfig.maxEntries ?? template.participantConfig.exactEntries ?? null, scoringSystem: template.tournamentFormat === 'POINTS_TABLE' ? 'POINTS' : template.tournamentFormat === 'GROUPS' ? 'GROUPS' : 'SINGLE_ELIMINATION' };
    } else {
      if (!input.modality || !input.scoringSystem) throw new AppError(400, 'La modalidad y scoringSystem son obligatorios sin plantilla');
      if (!game.supportedModalities.includes(input.modality as TournamentModality)) throw new AppError(400, 'La modalidad no está habilitada para este juego');
    }
    const structuredConfiguration = input.competitiveConfiguration || adaptLegacyTournamentConfig({ modality: data.modality, tournamentFormat: data.tournamentFormat, scoringEngine: data.scoringEngine, maxParticipants: data.maxParticipants, competitiveConfig: data.competitiveConfig });
    const configurationValidation = validateCompetitiveConfig(structuredConfiguration);
    if (!configurationValidation.config || configurationValidation.issues.some((item) => item.severity === 'ERROR')) throw new AppError(422, 'La configuración competitiva estructurada no es válida.');
    data.competitiveConfiguration = configurationValidation.config;
    data.competitiveConfigurationVersion = configurationValidation.config.schemaVersion;
    if (!game.published) throw new AppError(400, 'El juego no está publicado');
    const slug = slugify(input.name);
    try { return await TournamentModel.create({ ...data, slug, status: 'DRAFT', createdBy: userId, updatedBy: userId }); } catch (error: any) { if (error?.code === 11000) throw new AppError(409, 'Ya existe un torneo con ese nombre'); throw error; }
  }

  async update(id: string, input: any, userId: string) {
    const tournament = await TournamentModel.findByIdAndUpdate(id, { $set: { ...input, updatedBy: userId } }, { new: true, runValidators: true }).populate('gameId', gameFields).lean();
    if (!tournament) throw new AppError(404, 'Torneo no encontrado');
    return tournament;
  }

  async status(id: string, status: string, userId: string) { return this.update(id, { status }, userId); }
}
