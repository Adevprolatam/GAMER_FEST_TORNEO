import { describe, expect, it } from 'vitest';
import { competitionPreparation } from './judge-dashboard.service.js';

describe('judge competition preparation progress', () => {
  it('does not count an optional scheduling stage as completed', () => {
    const progress = competitionPreparation(
      { eventMode: 'VIRTUAL', publicationState: 'DRAFT' },
      { nodes: [{ id: 'node-1' }] },
      2,
      0,
      0,
    );

    expect(progress.stages.find((stage) => stage.key === 'scheduling')).toMatchObject({ required: false });
    expect(progress).toMatchObject({ completed: 2, total: 4 });
  });
});
