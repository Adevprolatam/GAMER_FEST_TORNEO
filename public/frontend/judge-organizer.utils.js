export const phaseConfigId = (phase) => String(phase?.phaseConfigId || phase?.id || '').replace(/-instance$/, '');

export const nodeBelongsToPhase = (node, phaseId) => !phaseId || String(node?.phaseId || 'main') === String(phaseId).replace(/-instance$/, '');

export const isLobbyNode = (node) => Boolean(node?.lobbyId || node?.metadata?.lobbyId || node?.metadata?.nodeKind === 'LOBBY');

export const isGroupNode = (node) => node?.type === 'GROUP';

export const nodeBelongsToView = (node, view, format) => {
  if (view === 'schedule') return node?.type === 'MATCH';
  if (view === 'groups') return isGroupNode(node) || isLobbyNode(node);
  if (view === 'bracket') return node?.type === 'MATCH' && !isLobbyNode(node);
  if (view === 'structure' && ['POINTS_TABLE', 'BATTLE_ROYALE'].includes(format)) return isLobbyNode(node) || isGroupNode(node);
  return true;
};

export const participantCount = (node) => (Array.isArray(node?.slots) ? node.slots : []).filter((slot) => slot?.source?.type === 'PARTICIPANT' && slot.source.competitorKey).length;
