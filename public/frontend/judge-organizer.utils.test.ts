import { describe, expect, it } from 'vitest';
import { isLobbyNode, nodeBelongsToPhase, nodeBelongsToView, phaseConfigId } from './judge-organizer.utils.js';

describe('Tournament Studio view derivation', () => {
  it('matches nodes with a phase instance through phaseConfigId', () => {
    expect(phaseConfigId({ id: 'main-instance', phaseConfigId: 'main' })).toBe('main');
    expect(nodeBelongsToPhase({ phaseId: 'main' }, 'main-instance')).toBe(true);
  });

  it('recognizes POINTS_TABLE lobby matches without inventing a GROUP node', () => {
    const lobby = { type: 'MATCH', lobbyId: 'main-lobby-1', slots: [] };
    expect(isLobbyNode(lobby)).toBe(true);
    expect(nodeBelongsToView(lobby, 'groups', 'POINTS_TABLE')).toBe(true);
    expect(nodeBelongsToView(lobby, 'bracket', 'POINTS_TABLE')).toBe(false);
  });
});
