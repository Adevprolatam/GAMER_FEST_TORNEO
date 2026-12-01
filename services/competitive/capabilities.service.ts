import type { CompetitiveConfig, CompetitiveFormatKind, PhaseKind } from '../../interfaces/competitive-domain.js';

export type CapabilityStatus = 'ENABLED' | 'RECOGNIZED_NOT_ENABLED' | 'NOT_RECOGNIZED';

export interface CompetitiveCapability {
  key: string;
  status: CapabilityStatus;
  description: string;
  supports: string[];
  domains: {
    generation: boolean;
    organization: boolean;
    publication: boolean;
    results: boolean;
    classification: boolean;
    progression: boolean;
    scheduling: boolean;
  };
}

const complete = { generation: true, organization: true, publication: true, results: true, classification: true, progression: true, scheduling: true };
const noProgression = { generation: true, organization: true, publication: true, results: true, classification: true, progression: false, scheduling: true };

const capabilities: CompetitiveCapability[] = [
  { key: 'SINGLE_ELIMINATION', status: 'ENABLED', description: 'Eliminacion directa de dos competidores por partida.', supports: ['BRACKET'], domains: complete },
  { key: 'ROUND_ROBIN', status: 'ENABLED', description: 'Todos contra todos de dos competidores por partida.', supports: ['ROUND_ROBIN'], domains: noProgression },
  { key: 'DOUBLE_ELIMINATION', status: 'ENABLED', description: 'Cuadro superior, inferior y gran final conectados.', supports: ['DOUBLE_ELIMINATION', 'BRACKET'], domains: complete },
  { key: 'GROUPS', status: 'ENABLED', description: 'Grupos equilibrados con Round Robin independiente.', supports: ['GROUPS', 'ROUND_ROBIN'], domains: noProgression },
  { key: 'GROUPS_AND_BRACKET', status: 'ENABLED', description: 'Grupos conectados a eliminatoria por referencias de clasificacion.', supports: ['GROUPS', 'BRACKET', 'QUALIFICATION'], domains: complete },
  { key: 'POINTS_TABLE', status: 'ENABLED', description: 'Puntuacion acumulada por partidas y posiciones.', supports: ['POINTS_TABLE', 'LOBBY'], domains: noProgression },
  { key: 'BATTLE_ROYALE', status: 'ENABLED', description: 'Lobbies multi-competidor con posicion, eliminaciones y puntos congelados.', supports: ['LOBBY', 'POINTS_TABLE'], domains: complete },
  { key: 'MULTI_COMPETITOR_MATCH', status: 'ENABLED', description: 'Partidas con slots dinamicos y resultados por competidor.', supports: ['LOBBY', 'POINTS_TABLE'], domains: { ...complete, generation: false, progression: false } },
  { key: 'POSITION_RANKING', status: 'ENABLED', description: 'Clasificacion por posicion y metricas configuradas.', supports: ['LOBBY', 'POINTS_TABLE', 'QUALIFICATION'], domains: { ...complete, generation: false, organization: false, scheduling: false } },
];

export function listCompetitiveCapabilities(): CompetitiveCapability[] {
  return capabilities.map((item) => ({ ...item, supports: [...item.supports], domains: { ...item.domains } }));
}

export function capabilityFor(key: string): CompetitiveCapability | undefined { return capabilities.find((item) => item.key === key); }
export function isExecutableFormat(kind: CompetitiveFormatKind): boolean { return capabilityFor(kind)?.status === 'ENABLED'; }
export function isExecutablePhase(kind: PhaseKind): boolean { return capabilities.some((item) => item.status === 'ENABLED' && item.supports.includes(kind)); }

export function capabilityIssues(config: CompetitiveConfig): { code: string; path: string; message: string }[] {
  const issues: { code: string; path: string; message: string }[] = [];
  if (!isExecutableFormat(config.format.kind)) issues.push({ code: 'FORMAT_NOT_EXECUTABLE', path: 'format.kind', message: `El formato ${config.format.kind} no esta habilitado por el motor actual.` });
  for (const phase of config.phases) if (!isExecutablePhase(phase.kind)) issues.push({ code: 'PHASE_NOT_EXECUTABLE', path: `phases.${phase.id}.kind`, message: `La fase ${phase.kind} no esta habilitada por el motor actual.` });
  if (config.defaults.match.competitorsPerMatch > 2 && !['BATTLE_ROYALE_POINTS', 'POSITION_POINTS', 'CUMULATIVE_POINTS'].includes(config.defaults.scoring.mode)) issues.push({ code: 'MULTI_COMPETITOR_SCORING_NOT_SUPPORTED', path: 'defaults.scoring.mode', message: 'Las partidas multi-competidor requieren puntuacion por posicion o acumulada.' });
  for (const phase of config.phases) if (phase.kind === 'DOUBLE_ELIMINATION' && phase.bracket !== 'UPPER_LOWER') issues.push({ code: 'DOUBLE_ELIMINATION_BRACKET_REQUIRED', path: `phases.${phase.id}.bracket`, message: 'La doble eliminacion requiere cuadro superior e inferior conectados.' });
  if (config.format.kind === 'BATTLE_ROYALE' && config.defaults.scoring.mode !== 'BATTLE_ROYALE_POINTS') issues.push({ code: 'BATTLE_ROYALE_ENGINE_REQUIRED', path: 'defaults.scoring.mode', message: 'Battle Royale requiere BATTLE_ROYALE_POINTS.' });
  if (config.format.kind === 'POINTS_TABLE' && !['CUMULATIVE_POINTS', 'POSITION_POINTS', 'BATTLE_ROYALE_POINTS'].includes(config.defaults.scoring.mode)) issues.push({ code: 'POINTS_TABLE_RULES_REQUIRED', path: 'defaults.scoring.mode', message: 'POINTS_TABLE requiere un motor acumulado o de posiciones explicitamente configurado.' });
  return issues;
}
