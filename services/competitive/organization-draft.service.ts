import type { CompetitiveConfig } from '../../interfaces/competitive-domain.js';
import type { CompetitiveDraft, CompetitiveDraftAssignment, CompetitiveDraftEdge, CompetitiveDraftNode, DraftSlotSource, DraftValidationIssue, DraftValidationResult, SelectedCompetitor } from '../../interfaces/competitive-engine.js';
import { resolveEffectivePhaseConfig } from '../../validators/competitive-config.validator.js';
import { capabilityIssues } from './capabilities.service.js';
import { buildCompetitorKey } from '../../utils/competitive-identities.js';

const isDependent = (source: DraftSlotSource) => ['MATCH_WINNER', 'MATCH_LOSER', 'GROUP_RANK', 'GROUP_POSITION', 'PHASE_POSITION', 'BEST_GROUP_POSITION'].includes(source.type);
const legacySchedule = (raw: any) => {
  if (raw.scheduleDraft) return raw.scheduleDraft;
  if (!raw.date && !raw.time) return null;
  return { startsAt: raw.date && raw.time ? `${raw.date}T${raw.time}:00` : null, endsAt: null, roomId: null, judgeId: null, location: null };
};

export function normalizeDraft(input: any, participantType: 'INDIVIDUAL' | 'TEAM' = 'INDIVIDUAL'): CompetitiveDraft {
  const rawNodes = Array.isArray(input?.nodes) ? input.nodes : [];
  const nodes: CompetitiveDraftNode[] = rawNodes.map((raw: any, index: number) => {
    const phaseId = String(raw.phaseId || input?.phases?.[raw.phaseIndex || 0]?.id || 'main');
    const slots = Array.isArray(raw.slots)
      ? raw.slots.map((item: any, slotIndex: number) => ({ index: Number.isInteger(item.index) ? item.index : slotIndex, source: { ...(item.source || { type: 'EMPTY' }), competitorKey: item.source?.competitorKey ? String(item.source.competitorKey) : null } }))
      : (Array.isArray(raw.participantIds) ? raw.participantIds.map((id: string, slotIndex: number) => ({ index: slotIndex, source: { type: 'PARTICIPANT', competitorKey: String(id).includes(':') ? String(id) : buildCompetitorKey(participantType, id) } })) : []);
    return {
      id: String(raw.id || `legacy-node-${index + 1}`),
      type: raw.type === 'BYE' ? 'BYE' : raw.type === 'GROUP' ? 'GROUP' : raw.type === 'PHASE' ? 'PHASE' : 'MATCH',
      phaseId,
      groupId: raw.groupId ? String(raw.groupId) : null,
      roundIndex: Number.isInteger(raw.roundIndex) ? raw.roundIndex : 0,
      roundId: raw.roundId ? String(raw.roundId) : null,
      number: Number.isInteger(raw.number) ? raw.number : index + 1,
      label: raw.label ? String(raw.label) : null,
      x: Number(raw.x || 0),
      y: Number(raw.y || 0),
      slots,
      scheduleDraft: legacySchedule(raw),
      status: raw.status === 'BYE' ? 'BYE' : raw.status === 'READY' ? 'READY' : 'PENDING',
      bracket: raw.bracket || null,
      lobbyId: raw.lobbyId || null,
      metadata: raw.metadata || undefined,
    };
  });
  const assignments: CompetitiveDraftAssignment[] = Array.isArray(input?.assignments) && input.assignments.length
    ? input.assignments.map((item: any) => ({ nodeId: String(item.nodeId), slot: Number(item.slot), competitorKey: String(item.competitorKey) }))
    : nodes.flatMap((node) => node.slots.filter((item) => item.source.type === 'PARTICIPANT' && item.source.competitorKey).map((item) => ({ nodeId: node.id, slot: item.index, competitorKey: String(item.source.competitorKey) })));
  const edges: CompetitiveDraftEdge[] = Array.isArray(input?.edges) ? input.edges.map((item: any) => ({ fromNodeId: String(item.fromNodeId), fromSlot: item.fromSlot, toNodeId: String(item.toNodeId), toSlot: Number(item.toSlot) })) : [];
  const phaseInstances = Array.isArray(input?.phaseInstances) ? input.phaseInstances : (Array.isArray(input?.phases) ? input.phases.map((phase: any, index: number) => { const phaseId = String(phase.id || `phase-${index + 1}`); return { id: `${phaseId}-instance`, phaseConfigId: phaseId, order: Number(phase.order ?? index + 1), kind: String(phase.kind || 'BRACKET'), groupIds: phase.groupIds || [], source: phase.source || null }; }) : []);
  return { schemaVersion: Number(input?.schemaVersion || 1), configurationVersion: Number(input?.configurationVersion || input?.expectedConfigurationVersion || 0), phaseInstances, nodes, edges, assignments };
}

const findSlot = (node: CompetitiveDraftNode, index: number) => node.slots.find((item) => item.index === index);

function cycleExists(nodes: CompetitiveDraftNode[], edges: CompetitiveDraftEdge[]): boolean {
  const graph = new Map<string, string[]>();
  for (const node of nodes) graph.set(node.id, []);
  for (const edge of edges) graph.get(edge.fromNodeId)?.push(edge.toNodeId);
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const visit = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    for (const next of graph.get(id) || []) if (visit(next)) return true;
    visiting.delete(id);
    visited.add(id);
    return false;
  };
  return nodes.some((node) => visit(node.id));
}

export function validateDraft(draft: CompetitiveDraft, config: CompetitiveConfig, selected: SelectedCompetitor[], options: { forPublication?: boolean } = {}): DraftValidationResult {
  const issues: DraftValidationIssue[] = [];
  const selectedKeys = new Set(selected.map((item) => item.competitorKey));
  const nodesById = new Map<string, CompetitiveDraftNode>();
  const allNodesById = new Map(draft.nodes.map((node) => [node.id, node]));
  const executableIssues = capabilityIssues(config);
  for (const capability of executableIssues) issues.push({ ...capability, severity: 'ERROR' });
  if (draft.configurationVersion && draft.configurationVersion !== config.schemaVersion) issues.push({ code: 'CONFIGURATION_VERSION_MISMATCH', path: 'configurationVersion', message: 'El borrador no corresponde a la versión de configuración vigente.', severity: 'ERROR' });
  for (const node of draft.nodes) {
    if (nodesById.has(node.id)) issues.push({ code: 'DUPLICATE_NODE_ID', path: `nodes.${node.id}`, message: 'El identificador del nodo está repetido.', severity: 'ERROR' });
    nodesById.set(node.id, node);
    const phase = config.phases.find((item) => item.id === node.phaseId);
    if (!phase) issues.push({ code: 'UNKNOWN_PHASE', path: `nodes.${node.id}.phaseId`, message: 'El nodo referencia una fase inexistente.', severity: 'ERROR' });
    let effective = config.defaults;
    try { effective = resolveEffectivePhaseConfig(config, node.phaseId, phase?.rounds?.find((round) => round.order === node.roundIndex + 1)?.id); } catch { /* La validación estructural conserva el error de fase/ronda. */ }
    const capacity = Number((effective as any).match?.competitorsPerMatch || 2);
    if (node.type === 'MATCH' && node.slots.length > capacity) issues.push({ code: 'MATCH_CAPACITY_EXCEEDED', path: `nodes.${node.id}.slots`, message: `El nodo supera la capacidad efectiva de ${capacity} competidores.`, severity: 'ERROR' });
    const slots = new Set<number>();
    for (const item of node.slots) {
      if (slots.has(item.index)) issues.push({ code: 'DUPLICATE_SLOT', path: `nodes.${node.id}.slots.${item.index}`, message: 'El slot está repetido.', severity: 'ERROR' });
      slots.add(item.index);
      if (isDependent(item.source) && item.source.competitorKey) issues.push({ code: 'DEPENDENT_SLOT_HAS_DIRECT_COMPETITOR', path: `nodes.${node.id}.slots.${item.index}`, message: 'Un slot dependiente no puede contener una asignación directa.', severity: 'ERROR' });
      if (item.source.type === 'PARTICIPANT' && item.source.competitorKey && !selectedKeys.has(item.source.competitorKey)) issues.push({ code: 'PARTICIPANT_NOT_SELECTED', path: `nodes.${node.id}.slots.${item.index}`, message: 'El competidor no pertenece a la selección de la competición.', severity: 'ERROR' });
      if (isDependent(item.source) && item.source.nodeId && !allNodesById.has(item.source.nodeId)) issues.push({ code: 'UNKNOWN_DEPENDENCY_NODE', path: `nodes.${node.id}.slots.${item.index}`, message: 'El slot dependiente referencia un nodo inexistente.', severity: 'ERROR' });
      if (['GROUP_POSITION', 'GROUP_RANK'].includes(item.source.type) && !item.source.groupId) issues.push({ code: 'GROUP_REFERENCE_REQUIRES_GROUP', path: `nodes.${node.id}.slots.${item.index}`, message: 'La referencia de grupo requiere groupId.', severity: 'ERROR' });
      if (item.source.type === 'BEST_GROUP_POSITION' && !(item.source.groupIds?.length || item.source.groupId)) issues.push({ code: 'BEST_GROUP_REFERENCE_REQUIRES_GROUPS', path: `nodes.${node.id}.slots.${item.index}`, message: 'La referencia de mejores grupos requiere grupos de origen.', severity: 'ERROR' });
      if (['PHASE_POSITION', 'BEST_GROUP_POSITION'].includes(item.source.type) && item.source.phaseId && !config.phases.some((candidate) => candidate.id === item.source.phaseId)) issues.push({ code: 'UNKNOWN_REFERENCE_PHASE', path: `nodes.${node.id}.slots.${item.index}`, message: 'La referencia apunta a una fase inexistente.', severity: 'ERROR' });
    }
  }
  const assignmentKeys = new Set<string>();
  const assignedByCompetitor = new Map<string, number>();
  for (const assignment of draft.assignments) {
    const key = `${assignment.nodeId}:${assignment.slot}`;
    if (assignmentKeys.has(key)) issues.push({ code: 'DUPLICATE_ASSIGNMENT', path: `assignments.${key}`, message: 'Existe más de una asignación para el mismo slot.', severity: 'ERROR' });
    assignmentKeys.add(key);
    const node = nodesById.get(assignment.nodeId);
    const target = node ? findSlot(node, assignment.slot) : null;
    if (!node || !target) issues.push({ code: 'ASSIGNMENT_SLOT_NOT_FOUND', path: `assignments.${key}`, message: 'La asignación no corresponde a un slot existente.', severity: 'ERROR' });
    if (!selectedKeys.has(assignment.competitorKey)) issues.push({ code: 'ASSIGNED_PARTICIPANT_NOT_SELECTED', path: `assignments.${key}`, message: 'La asignación utiliza un competidor no seleccionado.', severity: 'ERROR' });
    if (target && target.source.type !== 'PARTICIPANT') issues.push({ code: 'ASSIGNMENT_ON_DEPENDENT_SLOT', path: `assignments.${key}`, message: 'No se puede asignar directamente un competidor a un slot dependiente.', severity: 'ERROR' });
    if (target && target.source.competitorKey !== assignment.competitorKey) issues.push({ code: 'ASSIGNMENT_SOURCE_MISMATCH', path: `assignments.${key}`, message: 'La asignaciÃ³n no coincide con el competidor del slot.', severity: 'ERROR' });
    assignedByCompetitor.set(assignment.competitorKey, (assignedByCompetitor.get(assignment.competitorKey) || 0) + 1);
  }
  if (config.format.kind === 'SINGLE_ELIMINATION') for (const [competitorKey, count] of assignedByCompetitor) if (count > 1) issues.push({ code: 'INCOMPATIBLE_DUPLICATE_ASSIGNMENT', path: `assignments.${competitorKey}`, message: 'Un competidor no puede ocupar dos slots directos en eliminación directa.', severity: 'ERROR' });
  const incoming = new Set<string>();
  for (const edge of draft.edges) {
    const from = nodesById.get(edge.fromNodeId);
    const to = nodesById.get(edge.toNodeId);
    if (!from || !to) issues.push({ code: 'EDGE_NODE_NOT_FOUND', path: `edges.${edge.fromNodeId}`, message: 'La dependencia referencia un nodo inexistente.', severity: 'ERROR' });
    if (to && !findSlot(to, edge.toSlot)) issues.push({ code: 'EDGE_TARGET_SLOT_NOT_FOUND', path: `edges.${edge.toNodeId}.${edge.toSlot}`, message: 'La dependencia referencia un slot inexistente.', severity: 'ERROR' });
    const targetKey = `${edge.toNodeId}:${edge.toSlot}`;
    if (incoming.has(targetKey)) issues.push({ code: 'MULTIPLE_INCOMING_DEPENDENCIES', path: `edges.${targetKey}`, message: 'Un slot no puede tener varias dependencias de entrada.', severity: 'ERROR' });
    incoming.add(targetKey);
  }
  if (cycleExists(draft.nodes, draft.edges)) issues.push({ code: 'DEPENDENCY_CYCLE', path: 'edges', message: 'Las dependencias contienen un ciclo.', severity: 'ERROR' });
  for (const key of selectedKeys) if (!assignedByCompetitor.has(key) && config.format.kind === 'SINGLE_ELIMINATION') issues.push({ code: 'SELECTED_PARTICIPANT_UNASSIGNED', path: `participants.${key}`, message: 'Un competidor seleccionado no está asignado a la primera estructura.', severity: options.forPublication ? 'ERROR' : 'WARNING' });
  const errors = issues.filter((item) => item.severity === 'ERROR');
  return { valid: errors.length === 0, publishable: errors.length === 0 && selected.length >= 2, issues };
}

export function assignCompetitor(draft: CompetitiveDraft, nodeId: string, slotIndex: number, competitorKey: string, selected: SelectedCompetitor[], config: CompetitiveConfig): CompetitiveDraft {
  if (!selected.some((item) => item.competitorKey === competitorKey)) throw new Error('PARTICIPANT_NOT_SELECTED');
  const node = draft.nodes.find((item) => item.id === nodeId);
  const target = node && findSlot(node, slotIndex);
  if (!node || !target) throw new Error('SLOT_NOT_FOUND');
  if (isDependent(target.source)) throw new Error('DEPENDENT_SLOT_NOT_ASSIGNABLE');
  const assignments = config.format.kind === 'SINGLE_ELIMINATION' ? draft.assignments.filter((item) => item.competitorKey !== competitorKey) : draft.assignments;
  const nextNodes = draft.nodes.map((item) => item.id !== nodeId ? item : { ...item, slots: item.slots.map((current) => current.index === slotIndex ? { ...current, source: { type: 'PARTICIPANT' as const, competitorKey } } : current) });
  return { ...draft, nodes: nextNodes, assignments: [...assignments.filter((item) => !(item.nodeId === nodeId && item.slot === slotIndex)), { nodeId, slot: slotIndex, competitorKey }] };
}

export function removeCompetitor(draft: CompetitiveDraft, nodeId: string, slotIndex: number): CompetitiveDraft {
  const node = draft.nodes.find((item) => item.id === nodeId);
  const target = node && findSlot(node, slotIndex);
  if (!node || !target) throw new Error('SLOT_NOT_FOUND');
  if (isDependent(target.source)) throw new Error('DEPENDENT_SLOT_NOT_ASSIGNABLE');
  return { ...draft, nodes: draft.nodes.map((item) => item.id === nodeId ? { ...item, slots: item.slots.map((current) => current.index === slotIndex ? { ...current, source: { type: 'EMPTY' as const } } : current) } : item), assignments: draft.assignments.filter((item) => !(item.nodeId === nodeId && item.slot === slotIndex)) };
}

export function swapCompetitors(draft: CompetitiveDraft, first: { nodeId: string; slot: number }, second: { nodeId: string; slot: number }): CompetitiveDraft {
  const firstNode = draft.nodes.find((node) => node.id === first.nodeId);
  const secondNode = draft.nodes.find((node) => node.id === second.nodeId);
  const firstSlot = firstNode && findSlot(firstNode, first.slot);
  const secondSlot = secondNode && findSlot(secondNode, second.slot);
  if (!firstSlot || !secondSlot || isDependent(firstSlot.source) || isDependent(secondSlot.source)) throw new Error('SLOT_NOT_SWAPABLE');
  const nodes = draft.nodes.map((node) => node.id === first.nodeId ? { ...node, slots: node.slots.map((item) => item.index === first.slot ? { ...item, source: secondSlot.source } : item) } : node.id === second.nodeId ? { ...node, slots: node.slots.map((item) => item.index === second.slot ? { ...item, source: firstSlot.source } : item) } : node);
  const assignments = draft.assignments.filter((item) => !((item.nodeId === first.nodeId && item.slot === first.slot) || (item.nodeId === second.nodeId && item.slot === second.slot)));
  for (const [target, source] of [[first, secondSlot.source], [second, firstSlot.source]] as const) if (source.type === 'PARTICIPANT' && source.competitorKey) assignments.push({ nodeId: target.nodeId, slot: target.slot, competitorKey: source.competitorKey });
  return { ...draft, nodes, assignments };
}
