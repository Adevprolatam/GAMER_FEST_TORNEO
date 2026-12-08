import type { CompetitiveConfig, EffectivePhaseConfig } from '../../interfaces/competitive-domain.js';
import type { CompetitiveDraft, CompetitiveDraftNode, CompetitiveDraftAssignment, CompetitiveDraftEdge, GeneratedStructure, SelectedCompetitor, DraftSlotSource } from '../../interfaces/competitive-engine.js';
import { resolveEffectivePhaseConfig } from '../../validators/competitive-config.validator.js';
import { generateDoubleElimination, generateGroups, generateGroupsAndBracket, generateMultiCompetitorLobbies } from './advanced-structure.service.js';
import { capabilityIssues } from './capabilities.service.js';

const phaseFor = (config: CompetitiveConfig, kind: 'BRACKET' | 'ROUND_ROBIN') => config.phases.find((phase) => phase.kind === kind) || config.phases[0] || { id: 'main', kind, order: 1, rounds: [] };

const effectiveFor = (config: CompetitiveConfig, phaseId: string, roundIndex: number): EffectivePhaseConfig => {
  const phase = config.phases.find((item) => item.id === phaseId);
  const roundId = phase?.rounds?.find((round) => round.order === roundIndex + 1)?.id;
  return resolveEffectivePhaseConfig(config, phaseId, roundId);
};

const phaseInstance = (phase: { id: string; kind: string; order: number }) => [{ id: `${phase.id}-instance`, phaseConfigId: phase.id, order: phase.order, kind: phase.kind }];

const participantSource = (competitorKey: string): DraftSlotSource => ({ type: 'PARTICIPANT', competitorKey });

const slot = (index: number, source: DraftSlotSource) => ({ index, source });

const roundLabel = (roundIndex: number, totalRounds: number) => roundIndex === totalRounds - 1 ? 'Final' : `Ronda ${roundIndex + 1}`;

const stableHash = (value: string): string => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  return (hash >>> 0).toString(16).padStart(8, '0');
};

const bracketOrder = (selected: SelectedCompetitor[], phase: { distribution?: string; seed?: string | null }): SelectedCompetitor[] => {
  const ordered = [...selected];
  if (phase.distribution === 'REPRODUCIBLE_DRAW') return ordered.sort((a, b) => `${stableHash(`${phase.seed || ''}:${a.competitorKey}`)}:${a.competitorKey}`.localeCompare(`${stableHash(`${phase.seed || ''}:${b.competitorKey}`)}:${b.competitorKey}`));
  if (phase.distribution === 'RANDOM') for (let index = ordered.length - 1; index > 0; index -= 1) { const swap = Math.floor(Math.random() * (index + 1)); [ordered[index], ordered[swap]] = [ordered[swap], ordered[index]]; }
  return ordered;
};

export function generateSingleElimination(selected: SelectedCompetitor[], config: CompetitiveConfig): GeneratedStructure {
  if (selected.length < 2) throw new Error('SINGLE_ELIMINATION_REQUIRES_TWO_COMPETITORS');
  const phase = phaseFor(config, 'BRACKET');
  const bracketSelected = bracketOrder(selected, phase);
  let totalRounds = 1;
  let remainingCompetitors = bracketSelected.length;
  while (remainingCompetitors > 1) {
    remainingCompetitors = Math.ceil(remainingCompetitors / 2);
    totalRounds += 1;
  }
  const nodes: CompetitiveDraftNode[] = [];
  const edges: CompetitiveDraftEdge[] = [];
  const assignments: CompetitiveDraftAssignment[] = [];
  let previous: Array<{ node: CompetitiveDraftNode; autoAdvanceKey: string | null }> = [];

  for (let roundIndex = 0; roundIndex < totalRounds; roundIndex += 1) {
    const current: Array<{ node: CompetitiveDraftNode; autoAdvanceKey: string | null }> = [];
    const effective = effectiveFor(config, phase.id, roundIndex);
    const matchCount = roundIndex === 0 ? Math.ceil(bracketSelected.length / 2) : Math.ceil(previous.length / 2);
    let participantIndex = 0;
    for (let matchIndex = 0; matchIndex < matchCount; matchIndex += 1) {
      const left = roundIndex === 0 ? null : previous[matchIndex * 2];
      const right = roundIndex === 0 ? null : previous[matchIndex * 2 + 1];
      // When a round has an odd number of entrants, the last entrant advances
      // directly. Keeping the previous node avoids creating a fake BYE match.
      if (roundIndex > 0 && !right) {
        if (left) current.push(left);
        continue;
      }
      const id = `${phase.id}-r${roundIndex + 1}-m${matchIndex + 1}`;
      const sources: DraftSlotSource[] = roundIndex === 0
        ? [
          bracketSelected[participantIndex] ? participantSource(bracketSelected[participantIndex].competitorKey) : { type: 'EMPTY' },
          bracketSelected[participantIndex + 1]
            ? participantSource(bracketSelected[participantIndex + 1].competitorKey)
            : bracketSelected.length % 2 === 1 ? { type: 'BYE' } : { type: 'EMPTY' },
        ]
        : [
          left?.autoAdvanceKey ? { type: 'BYE', competitorKey: left.autoAdvanceKey, nodeId: left.node.id } : { type: 'MATCH_WINNER', nodeId: left?.node.id || null },
          right?.autoAdvanceKey ? { type: 'BYE', competitorKey: right.autoAdvanceKey, nodeId: right.node.id } : { type: 'MATCH_WINNER', nodeId: right?.node.id || null },
        ];
      if (roundIndex === 0) participantIndex += sources.filter((source) => source.type === 'PARTICIPANT').length;
      const realKeys = sources.map((source) => source.competitorKey).filter(Boolean) as string[];
      const hasPlayableMatch = realKeys.length === 2 || sources.some((source) => source.type === 'MATCH_WINNER');
      const isBye = realKeys.length <= 1 && !sources.some((source) => source.type === 'MATCH_WINNER');
      const node: CompetitiveDraftNode = {
        id,
        type: isBye ? 'BYE' : 'MATCH',
        phaseId: phase.id,
        roundIndex,
        roundId: phase.rounds?.find((round) => round.order === roundIndex + 1)?.id || null,
        number: matchIndex + 1,
        label: `${roundLabel(roundIndex, totalRounds)} ${matchIndex + 1}`,
        x: 34 + roundIndex * 300,
        y: 36 + matchIndex * 190,
        slots: sources.map((source, index) => slot(index, source)),
        scheduleDraft: null,
        status: isBye ? 'BYE' : hasPlayableMatch ? 'READY' : 'PENDING',
      };
      nodes.push(node);
      const autoAdvanceKey = isBye ? realKeys[0] || null : null;
      current.push({ node, autoAdvanceKey });
      sources.forEach((source, index) => { if (source.type === 'PARTICIPANT' && source.competitorKey) assignments.push({ nodeId: node.id, slot: index, competitorKey: source.competitorKey }); });
      if (roundIndex > 0) {
        const left = previous[matchIndex * 2];
        const right = previous[matchIndex * 2 + 1];
        if (left && !left.autoAdvanceKey) edges.push({ fromNodeId: left.node.id, fromSlot: 'WINNER', toNodeId: node.id, toSlot: 0 });
        if (right && !right.autoAdvanceKey) edges.push({ fromNodeId: right.node.id, fromSlot: 'WINNER', toNodeId: node.id, toSlot: 1 });
      }
    }
    previous = current;
  }

  const draft: CompetitiveDraft = { schemaVersion: 1, configurationVersion: config.schemaVersion, phaseInstances: phaseInstance(phase), nodes, edges, assignments };
  const effectiveConfigurations: Record<string, EffectivePhaseConfig> = {};
  for (let index = 0; index < totalRounds; index += 1) effectiveConfigurations[`r${index + 1}`] = effectiveFor(config, phase.id, index);
  return { draft, effectiveConfigurations };
}

export function generateRoundRobin(selected: SelectedCompetitor[], config: CompetitiveConfig): GeneratedStructure {
  if (selected.length < 2) throw new Error('ROUND_ROBIN_REQUIRES_TWO_COMPETITORS');
  const phase = phaseFor(config, 'ROUND_ROBIN');
  const baseRoundCount = selected.length % 2 === 0 ? selected.length - 1 : selected.length;
  const legs = config.format.legs === 2 ? 2 : 1;
  const rotating: Array<SelectedCompetitor | null> = [...selected, ...(selected.length % 2 ? [null] : [])];
  const fixed = rotating[0];
  const tail = rotating.slice(1);
  const nodes: CompetitiveDraftNode[] = [];
  const assignments: CompetitiveDraftAssignment[] = [];
  const edges: CompetitiveDraftEdge[] = [];
  const effectiveConfigurations: Record<string, EffectivePhaseConfig> = {};

  for (let leg = 0; leg < legs; leg += 1) {
    for (let roundIndex = 0; roundIndex < baseRoundCount; roundIndex += 1) {
      const order = [...tail];
      const rotation = [fixed, ...order];
      const effective = effectiveFor(config, phase.id, roundIndex);
      effectiveConfigurations[`r${leg * baseRoundCount + roundIndex + 1}`] = effective;
      let number = 0;
      for (let pairIndex = 0; pairIndex < rotation.length / 2; pairIndex += 1) {
        let first = rotation[pairIndex];
        let second = rotation[rotation.length - 1 - pairIndex];
        if (!first || !second) continue;
        if (leg === 1) [first, second] = [second, first];
        const nodeId = `${phase.id}-l${leg + 1}-r${roundIndex + 1}-m${number + 1}`;
        const slots = [slot(0, participantSource(first.competitorKey)), slot(1, participantSource(second.competitorKey))];
        const node: CompetitiveDraftNode = { id: nodeId, type: 'MATCH', phaseId: phase.id, roundIndex: leg * baseRoundCount + roundIndex, roundId: `round-${leg * baseRoundCount + roundIndex + 1}`, number: number + 1, label: `Jornada ${leg * baseRoundCount + roundIndex + 1} · Partida ${number + 1}`, x: 34 + (leg * baseRoundCount + roundIndex) * 300, y: 36 + number * 190, slots, scheduleDraft: null, status: 'READY' };
        nodes.push(node);
        assignments.push({ nodeId, slot: 0, competitorKey: first.competitorKey }, { nodeId, slot: 1, competitorKey: second.competitorKey });
        number += 1;
      }
      if (tail.length) tail.unshift(tail.pop()!);
    }
  }

  return { draft: { schemaVersion: 1, configurationVersion: config.schemaVersion, phaseInstances: phaseInstance(phase), nodes, edges, assignments }, effectiveConfigurations };
}

export function generateInitialStructure(selected: SelectedCompetitor[], config: CompetitiveConfig): GeneratedStructure {
  const issues = capabilityIssues(config); if (issues.length) throw new Error(issues[0].code);
  if (config.format.kind === 'SINGLE_ELIMINATION') return generateSingleElimination(selected, config);
  if (config.format.kind === 'ROUND_ROBIN') return generateRoundRobin(selected, config);
  if (config.format.kind === 'DOUBLE_ELIMINATION') return generateDoubleElimination(selected, config);
  if (config.format.kind === 'GROUPS') return generateGroups(selected, config);
  if (config.format.kind === 'GROUPS_AND_BRACKET') return generateGroupsAndBracket(selected, config);
  if (['BATTLE_ROYALE', 'POINTS_TABLE'].includes(config.format.kind)) return generateMultiCompetitorLobbies(selected, config);
  throw new Error('FORMAT_NOT_EXECUTABLE');
}
