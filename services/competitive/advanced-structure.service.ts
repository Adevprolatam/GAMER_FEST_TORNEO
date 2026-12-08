import type { CompetitiveConfig, EffectivePhaseConfig } from '../../interfaces/competitive-domain.js';
import type { CompetitiveDraft, CompetitiveDraftNode, CompetitiveDraftAssignment, CompetitiveDraftEdge, DraftSlotSource, GeneratedStructure, SelectedCompetitor } from '../../interfaces/competitive-engine.js';
import { resolveEffectivePhaseConfig } from '../../validators/competitive-config.validator.js';

const powerOfTwo = (value: number) => { let result = 1; while (result < value) result *= 2; return result; };
const participant = (competitorKey: string): DraftSlotSource => ({ type: 'PARTICIPANT', competitorKey });
const sourceFrom = (node: CompetitiveDraftNode, type: 'MATCH_WINNER' | 'MATCH_LOSER'): DraftSlotSource => ({ type, nodeId: node.id });
const phaseFor = (config: CompetitiveConfig, kind: string) => config.phases.find((phase) => phase.kind === kind) || config.phases[0];
const effectiveFor = (config: CompetitiveConfig, phaseId: string, roundIndex: number): EffectivePhaseConfig => {
  const phase = config.phases.find((item) => item.id === phaseId);
  const roundId = phase?.rounds?.find((round) => round.order === roundIndex + 1)?.id;
  return resolveEffectivePhaseConfig(config, phaseId, roundId);
};
const nodeStatus = (sources: DraftSlotSource[]) => sources.every((source) => source.type === 'PARTICIPANT' && source.competitorKey) ? 'READY' : sources.some((source) => source.type === 'BYE') && sources.filter((source) => source.type === 'PARTICIPANT' && source.competitorKey).length === 1 ? 'BYE' : 'PENDING';

const draft = (phase: any, nodes: CompetitiveDraftNode[], edges: CompetitiveDraftEdge[], assignments: CompetitiveDraftAssignment[], groupIds?: string[]): CompetitiveDraft => ({ schemaVersion: 1, configurationVersion: 1, phaseInstances: [{ id: `${phase.id}-instance`, phaseConfigId: phase.id, order: phase.order, kind: phase.kind, groupIds }], nodes, edges, assignments });

export function distributeGroups(selected: SelectedCompetitor[], phase: any, manual: Record<string, string> = {}): Map<string, SelectedCompetitor[]> {
  const count = Math.max(1, Number(phase.groupCount || 1));
  const groups = new Map<string, SelectedCompetitor[]>(Array.from({ length: count }, (_, index) => [`${phase.id}-g${index + 1}`, []]));
  const unassigned: SelectedCompetitor[] = [];
  for (const item of selected) { const groupId = manual[item.competitorKey]; if (groupId && groups.has(groupId)) groups.get(groupId)!.push(item); else unassigned.push(item); }
  const seed = String(phase.seed || '');
  const ordered = phase.distribution === 'REPRODUCIBLE_DRAW' ? [...unassigned].sort((a, b) => `${seed}:${a.competitorKey}`.localeCompare(`${seed}:${b.competitorKey}`)) : unassigned;
  const entries = [...groups.entries()];
  for (const item of ordered) { entries.sort((a, b) => a[1].length - b[1].length || a[0].localeCompare(b[0])); entries[0][1].push(item); }
  const sizes = entries.map(([, items]) => items.length);
  if (Math.max(...sizes) - Math.min(...sizes) > 1 && phase.distribution !== 'MANUAL') throw new Error('GROUP_DISTRIBUTION_UNBALANCED');
  if (phase.groupCapacity && sizes.some((size) => size > Number(phase.groupCapacity))) throw new Error('GROUP_CAPACITY_EXCEEDED');
  return groups;
}

function roundRobinNodes(groups: Map<string, SelectedCompetitor[]>, config: CompetitiveConfig, phase: any) {
  const nodes: CompetitiveDraftNode[] = []; const assignments: CompetitiveDraftAssignment[] = []; const edges: CompetitiveDraftEdge[] = [];
  let globalRound = 0;
  for (const [groupId, members] of groups) {
    nodes.push({ id: groupId, type: 'GROUP', phaseId: phase.id, groupId, roundIndex: 0, roundId: null, number: Number(groupId.split('g').pop() || 1), label: `Grupo ${groupId.split('g').pop()}`, x: 20, y: 20 + nodes.length * 80, slots: members.map((item, index) => ({ index, source: participant(item.competitorKey) })), scheduleDraft: null, status: 'READY', metadata: { canonicalMembership: true, competitorKeys: members.map((item) => item.competitorKey), capacity: phase.groupCapacity || null, qualifiedPerGroup: phase.qualifiedPerGroup || null } });
    const rotating: Array<SelectedCompetitor | null> = [...members, ...(members.length % 2 ? [null] : [])];
    const rounds = rotating.length - 1; const fixed = rotating[0]; const tail = rotating.slice(1);
    for (let round = 0; round < rounds; round += 1) {
      const circle = [fixed, ...tail]; let matchNumber = 0;
      for (let index = 0; index < circle.length / 2; index += 1) {
        const first = circle[index]; const second = circle[circle.length - index - 1];
        if (!first || !second) continue;
        matchNumber += 1; const nodeId = `${phase.id}-${groupId}-r${round + 1}-m${matchNumber}`;
        const sources = [participant(first.competitorKey), participant(second.competitorKey)];
        nodes.push({ id: nodeId, type: 'MATCH', phaseId: phase.id, groupId, roundIndex: round, roundId: `${groupId}-r${round + 1}`, number: matchNumber, label: `${groupId} · Jornada ${round + 1} · Partida ${matchNumber}`, x: 40 + globalRound * 300, y: 40 + (matchNumber - 1) * 160, slots: sources.map((source, slot) => ({ index: slot, source })), scheduleDraft: null, status: 'READY' });
        assignments.push({ nodeId, slot: 0, competitorKey: first.competitorKey }, { nodeId, slot: 1, competitorKey: second.competitorKey });
      }
      globalRound += 1; if (tail.length) tail.unshift(tail.pop()!);
    }
  }
  return { nodes, assignments, edges };
}

export function generateGroups(selected: SelectedCompetitor[], config: CompetitiveConfig, manual: Record<string, string> = {}): GeneratedStructure {
  const phase = phaseFor(config, 'GROUPS') || phaseFor(config, 'ROUND_ROBIN'); if (!phase) throw new Error('GROUP_PHASE_REQUIRED');
  const groups = distributeGroups(selected, phase, manual); const generated = roundRobinNodes(groups, config, phase);
  const groupIds = [...groups.keys()];
  const effectiveConfigurations: Record<string, EffectivePhaseConfig> = {}; for (const groupId of groups.keys()) effectiveConfigurations[`${groupId}-r1`] = effectiveFor(config, phase.id, 0);
  return { draft: { ...draft(phase, generated.nodes, generated.edges, generated.assignments, groupIds), phaseInstances: [{ id: `${phase.id}-instance`, phaseConfigId: phase.id, order: phase.order, kind: phase.kind, groupIds }] }, effectiveConfigurations };
}

export function generateGroupsAndBracket(selected: SelectedCompetitor[], config: CompetitiveConfig, manual: Record<string, string> = {}): GeneratedStructure {
  const groupPhase = phaseFor(config, 'GROUPS'); if (!groupPhase) throw new Error('GROUP_PHASE_REQUIRED');
  const groups = distributeGroups(selected, groupPhase, manual); const generated = roundRobinNodes(groups, config, groupPhase); const groupIds = [...groups.keys()];
  const bracketPhase = config.phases.find((phase) => phase.id !== groupPhase.id && phase.kind === 'BRACKET') || config.phases.find((phase) => phase.kind === 'BRACKET');
  if (!bracketPhase) throw new Error('BRACKET_PHASE_REQUIRED');
  const qualifiers = Number(bracketPhase.source?.count || bracketPhase.classification?.qualifiers || groupPhase.qualifiedPerGroup || 1); const references: DraftSlotSource[] = [];
  const referenceType = bracketPhase.source?.type === 'BEST_GROUP_POSITION' ? 'BEST_GROUP_POSITION' : 'GROUP_RANK';
  for (let rank = 1; rank <= qualifiers; rank += 1) for (const groupId of groupIds) references.push(referenceType === 'BEST_GROUP_POSITION' ? { type: referenceType, groupIds, rank } : { type: referenceType, groupId, rank });
  const bracketSize = powerOfTwo(references.length); const bracketNodes: CompetitiveDraftNode[] = []; const edges = [...generated.edges];
  for (let index = 0; index < bracketSize / 2; index += 1) {
    const sources = [references[index * 2] || { type: 'BYE' }, references[index * 2 + 1] || { type: 'BYE' }];
    const nodeId = `${bracketPhase.id}-r1-m${index + 1}`;
    bracketNodes.push({ id: nodeId, type: 'MATCH', phaseId: bracketPhase.id, groupId: null, roundIndex: 0, roundId: bracketPhase.rounds?.[0]?.id || null, number: index + 1, label: `Cuadro · Ronda 1 · Partida ${index + 1}`, x: 500, y: 40 + index * 160, slots: sources.map((source, slot) => ({ index: slot, source })), scheduleDraft: null, status: 'PENDING' });
  }
  const groupDraft = draft(groupPhase, generated.nodes, generated.edges, generated.assignments, groupIds);
  return { draft: { ...groupDraft, phaseInstances: [...groupDraft.phaseInstances, { id: `${bracketPhase.id}-instance`, phaseConfigId: bracketPhase.id, order: bracketPhase.order, kind: bracketPhase.kind }], nodes: [...generated.nodes, ...bracketNodes], edges }, effectiveConfigurations: { [`${groupPhase.id}-r1`]: effectiveFor(config, groupPhase.id, 0), [`${bracketPhase.id}-r1`]: effectiveFor(config, bracketPhase.id, 0) } };
}

function addEdgesForSources(edges: CompetitiveDraftEdge[], node: CompetitiveDraftNode) { node.slots.forEach((slot) => { if (slot.source.nodeId && (slot.source.type === 'MATCH_WINNER' || slot.source.type === 'MATCH_LOSER')) edges.push({ fromNodeId: slot.source.nodeId, fromSlot: slot.source.type === 'MATCH_WINNER' ? 'WINNER' : 'LOSER', toNodeId: node.id, toSlot: slot.index }); }); }

export function generateDoubleElimination(selected: SelectedCompetitor[], config: CompetitiveConfig): GeneratedStructure {
  if (selected.length < 2) throw new Error('DOUBLE_ELIMINATION_REQUIRES_TWO_COMPETITORS');
  const phase = phaseFor(config, 'DOUBLE_ELIMINATION') || phaseFor(config, 'BRACKET'); if (!phase) throw new Error('DOUBLE_ELIMINATION_PHASE_REQUIRED');
  const size = powerOfTwo(selected.length); const rounds = Math.log2(size); const nodes: CompetitiveDraftNode[] = []; const edges: CompetitiveDraftEdge[] = []; const assignments: CompetitiveDraftAssignment[] = [];
  const upper: CompetitiveDraftNode[][] = []; let previous: CompetitiveDraftNode[] = [];
  for (let round = 0; round < rounds; round += 1) {
    const current: CompetitiveDraftNode[] = []; const count = size / (2 ** (round + 1));
    for (let index = 0; index < count; index += 1) {
      const sources: DraftSlotSource[] = round === 0 ? [selected[index * 2] ? participant(selected[index * 2].competitorKey) : { type: 'BYE' }, selected[index * 2 + 1] ? participant(selected[index * 2 + 1].competitorKey) : { type: 'BYE' }] : [sourceFrom(previous[index * 2], 'MATCH_WINNER'), sourceFrom(previous[index * 2 + 1], 'MATCH_WINNER')];
      const node: CompetitiveDraftNode = { id: `${phase.id}-upper-r${round + 1}-m${index + 1}`, type: 'MATCH', phaseId: phase.id, groupId: null, roundIndex: round, roundId: `upper-r${round + 1}`, number: index + 1, label: `Cuadro superior · Ronda ${round + 1} · ${index + 1}`, x: 40 + round * 300, y: 40 + index * 170, slots: sources.map((source, slot) => ({ index: slot, source })), scheduleDraft: null, status: nodeStatus(sources), bracket: 'UPPER' };
      current.push(node); nodes.push(node); addEdgesForSources(edges, node);
      if (round === 0) selected.slice(index * 2, index * 2 + 2).forEach((item, slot) => item && assignments.push({ nodeId: node.id, slot, competitorKey: item.competitorKey }));
    }
    upper.push(current); previous = current;
  }
  let active: DraftSlotSource[] = upper[0].filter((node) => node.type === 'MATCH' && node.status !== 'BYE').map((node) => sourceFrom(node, 'MATCH_LOSER'));
  let lowerRound = 1;
  for (let upperRound = 1; upperRound < upper.length; upperRound += 1) {
    const consolidated: DraftSlotSource[] = [];
    for (let index = 0; index < active.length; index += 2) {
      const pair = active.slice(index, index + 2); if (!pair.length) continue;
      if (pair.length === 1) consolidated.push(pair[0]);
      else { const node: CompetitiveDraftNode = { id: `${phase.id}-lower-r${lowerRound++}-m${consolidated.length + 1}`, type: 'MATCH', phaseId: phase.id, groupId: null, roundIndex: rounds + lowerRound, roundId: `lower-r${lowerRound}`, number: consolidated.length + 1, label: `Cuadro inferior · Ronda ${lowerRound}`, x: 40 + (rounds + lowerRound) * 300, y: 40 + consolidated.length * 170, slots: pair.map((source, slot) => ({ index: slot, source })), scheduleDraft: null, status: 'PENDING', bracket: 'LOWER' }; nodes.push(node); addEdgesForSources(edges, node); consolidated.push(sourceFrom(node, 'MATCH_WINNER')); }
    }
    const drops = upper[upperRound].filter((node) => node.status !== 'BYE').map((node) => sourceFrom(node, 'MATCH_LOSER'));
    const mixed: DraftSlotSource[] = []; const count = Math.max(consolidated.length, drops.length);
    for (let index = 0; index < count; index += 1) {
      const pair = [consolidated[index] || { type: 'BYE' }, drops[index] || { type: 'BYE' }];
      if (pair.filter((source) => source.type !== 'BYE').length === 1) mixed.push(pair.find((source) => source.type !== 'BYE')!);
      else { const node: CompetitiveDraftNode = { id: `${phase.id}-lower-r${lowerRound++}-m${index + 1}`, type: 'MATCH', phaseId: phase.id, groupId: null, roundIndex: rounds + lowerRound, roundId: `lower-r${lowerRound}`, number: index + 1, label: `Cuadro inferior · Ronda ${lowerRound}`, x: 60 + (rounds + lowerRound) * 300, y: 60 + index * 170, slots: pair.map((source, slot) => ({ index: slot, source })), scheduleDraft: null, status: 'PENDING', bracket: 'LOWER' }; nodes.push(node); addEdgesForSources(edges, node); mixed.push(sourceFrom(node, 'MATCH_WINNER')); }
    }
    active = mixed;
  }
  while (active.length > 1) { const pair = active.splice(0, 2); const node: CompetitiveDraftNode = { id: `${phase.id}-lower-final-${nodes.length + 1}`, type: 'MATCH', phaseId: phase.id, groupId: null, roundIndex: rounds + lowerRound, roundId: 'lower-final', number: 1, label: 'Cuadro inferior · Final', x: 900, y: 100, slots: pair.map((source, slot) => ({ index: slot, source })), scheduleDraft: null, status: 'PENDING', bracket: 'LOWER' }; nodes.push(node); addEdgesForSources(edges, node); active.push(sourceFrom(node, 'MATCH_WINNER')); }
  const upperFinal = upper[upper.length - 1][0]; const lowerFinal = active[0];
  const grand: CompetitiveDraftNode = { id: `${phase.id}-grand-final`, type: 'MATCH', phaseId: phase.id, groupId: null, roundIndex: rounds + lowerRound + 1, roundId: 'grand-final', number: 1, label: 'Gran final', x: 1250, y: 100, slots: [sourceFrom(upperFinal, 'MATCH_WINNER'), lowerFinal || { type: 'BYE' }].map((source, index) => ({ index, source })), scheduleDraft: null, status: 'PENDING', bracket: 'GRAND_FINAL' };
  nodes.push(grand); addEdgesForSources(edges, grand);
  if (phase.grandFinalReset) { const reset: CompetitiveDraftNode = { id: `${phase.id}-grand-final-reset`, type: 'MATCH', phaseId: phase.id, groupId: null, roundIndex: grand.roundIndex + 1, roundId: 'grand-final-reset', number: 1, label: 'Gran final · Reinicio condicionado', x: 1550, y: 100, slots: [sourceFrom(grand, 'MATCH_WINNER'), sourceFrom(grand, 'MATCH_LOSER')].map((source, index) => ({ index, source })), scheduleDraft: null, status: 'PENDING', bracket: 'GRAND_FINAL_RESET', metadata: { condition: 'LOWER_BRACKET_WINNER_WINS' } }; nodes.push(reset); addEdgesForSources(edges, reset); }
  return { draft: { ...draft(phase, nodes, edges, assignments), phaseInstances: [{ id: `${phase.id}-instance`, phaseConfigId: phase.id, order: phase.order, kind: 'DOUBLE_ELIMINATION' }] }, effectiveConfigurations: { [phase.id]: effectiveFor(config, phase.id, 0) } };
}

function generateBalancedLobbies(selected: SelectedCompetitor[], config: CompetitiveConfig): GeneratedStructure {
  const phase = phaseFor(config, config.format.kind === 'POINTS_TABLE' ? 'POINTS_TABLE' : 'LOBBY') || config.phases[0]; if (!phase) throw new Error('LOBBY_PHASE_REQUIRED');
  const capacity = Number(phase.lobbySize || phase.match?.competitorsPerMatch || config.defaults.match.competitorsPerMatch); if (capacity < 2) throw new Error('LOBBY_CAPACITY_INVALID');
  const ordered = [...selected];
  if (phase.distribution === 'REPRODUCIBLE_DRAW') ordered.sort((a, b) => `${phase.seed || ''}:${a.competitorKey}`.localeCompare(`${phase.seed || ''}:${b.competitorKey}`));
  if (phase.distribution === 'RANDOM') for (let index = ordered.length - 1; index > 0; index -= 1) { const swap = Math.floor(Math.random() * (index + 1)); [ordered[index], ordered[swap]] = [ordered[swap], ordered[index]]; }
  const lobbyCount = Math.max(1, Math.ceil(ordered.length / capacity));
  const lobbies = Array.from({ length: lobbyCount }, () => [] as SelectedCompetitor[]);
  ordered.forEach((item, index) => lobbies[index % lobbyCount].push(item));
  const scoredMatches = Number(phase.scoredMatches || 1); const nodes: CompetitiveDraftNode[] = []; const assignments: CompetitiveDraftAssignment[] = [];
  for (let matchRound = 0; matchRound < scoredMatches; matchRound += 1) for (let lobbyIndex = 0; lobbyIndex < lobbies.length; lobbyIndex += 1) {
    const members = lobbies[lobbyIndex]; if (members.length < 2) continue; const lobbyId = `${phase.id}-lobby-${lobbyIndex + 1}`; const nodeId = `${lobbyId}-match-${matchRound + 1}`;
    const node: CompetitiveDraftNode = { id: nodeId, type: 'MATCH', phaseId: phase.id, groupId: null, roundIndex: matchRound, roundId: `scored-${matchRound + 1}`, number: lobbyIndex + 1, label: `Lobby ${lobbyIndex + 1} - Partida ${matchRound + 1}`, x: 40 + matchRound * 320, y: 40 + lobbyIndex * 210, slots: members.map((item, slot) => ({ index: slot, source: participant(item.competitorKey) })), scheduleDraft: null, status: 'READY', lobbyId, metadata: { nodeKind: 'LOBBY', capacity, scoredMatches } };
    nodes.push(node); members.forEach((item, slot) => assignments.push({ nodeId, slot, competitorKey: item.competitorKey }));
  }
  return { draft: { ...draft(phase, nodes, [], assignments), phaseInstances: [{ id: `${phase.id}-instance`, phaseConfigId: phase.id, order: phase.order, kind: phase.kind }] }, effectiveConfigurations: { [phase.id]: effectiveFor(config, phase.id, 0) } };
}

export function generateMultiCompetitorLobbies(selected: SelectedCompetitor[], config: CompetitiveConfig): GeneratedStructure {
  return generateBalancedLobbies(selected, config);
  const phase = phaseFor(config, config.format.kind === 'POINTS_TABLE' ? 'POINTS_TABLE' : 'LOBBY') || config.phases[0]; if (!phase) throw new Error('LOBBY_PHASE_REQUIRED');
  const capacity = Number(phase.lobbySize || phase.match?.competitorsPerMatch || config.defaults.match.competitorsPerMatch); if (capacity < 2) throw new Error('LOBBY_CAPACITY_INVALID');
  const ordered = [...selected];
  if (phase.distribution === 'REPRODUCIBLE_DRAW') ordered.sort((a, b) => `${phase.seed || ''}:${a.competitorKey}`.localeCompare(`${phase.seed || ''}:${b.competitorKey}`));
  if (phase.distribution === 'RANDOM') for (let index = ordered.length - 1; index > 0; index -= 1) { const swap = Math.floor(Math.random() * (index + 1)); [ordered[index], ordered[swap]] = [ordered[swap], ordered[index]]; }
  const scoredMatches = Number(phase.scoredMatches || 1); const nodes: CompetitiveDraftNode[] = []; const assignments: CompetitiveDraftAssignment[] = [];
  for (let matchRound = 0; matchRound < scoredMatches; matchRound += 1) for (let index = 0; index < ordered.length; index += capacity) {
    const members = ordered.slice(index, index + capacity); if (members.length < 2) continue; const lobbyId = `${phase.id}-lobby-${Math.floor(index / capacity) + 1}`; const nodeId = `${lobbyId}-match-${matchRound + 1}`;
    const node: CompetitiveDraftNode = { id: nodeId, type: 'MATCH', phaseId: phase.id, groupId: null, roundIndex: matchRound, roundId: `scored-${matchRound + 1}`, number: Math.floor(index / capacity) + 1, label: `Lobby ${Math.floor(index / capacity) + 1} · Partida ${matchRound + 1}`, x: 40 + matchRound * 320, y: 40 + Math.floor(index / capacity) * 210, slots: members.map((item, slot) => ({ index: slot, source: participant(item.competitorKey) })), scheduleDraft: null, status: 'READY', lobbyId, metadata: { nodeKind: 'LOBBY', capacity, scoredMatches } };
    nodes.push(node); members.forEach((item, slot) => assignments.push({ nodeId, slot, competitorKey: item.competitorKey }));
  }
  return { draft: { ...draft(phase, nodes, [], assignments), phaseInstances: [{ id: `${phase.id}-instance`, phaseConfigId: phase.id, order: phase.order, kind: phase.kind }] }, effectiveConfigurations: { [phase.id]: effectiveFor(config, phase.id, 0) } };
}

export function moveCompetitorBetweenGroups(selected: SelectedCompetitor[], config: CompetitiveConfig, competitorKey: string, toGroupId: string, current: Record<string, string> = {}): GeneratedStructure {
  if (!selected.some((item) => item.competitorKey === competitorKey)) throw new Error('COMPETITOR_NOT_SELECTED');
  const phase = phaseFor(config, 'GROUPS'); if (!phase) throw new Error('GROUP_PHASE_REQUIRED');
  const assignment = { ...current, [competitorKey]: toGroupId };
  return generateGroups(selected, config, assignment);
}
