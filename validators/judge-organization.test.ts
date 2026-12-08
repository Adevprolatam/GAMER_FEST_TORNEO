import { describe, expect, it } from 'vitest';
import { judgeOrganizationSaveSchema } from './judge-organization.validator.js';

describe('judge organization payloads', () => {
  it('accepts BYE nodes generated for incomplete elimination brackets', () => {
    const result = judgeOrganizationSaveSchema.safeParse({
      expectedVersion: 1,
      participantIds: ['1', '2'],
      nodes: [{ id: 'main-r1-m1', type: 'BYE', x: 0, y: 0, slots: [{ index: 0, source: { type: 'PARTICIPANT', competitorKey: '1' } }, { index: 1, source: { type: 'BYE' } }] }],
    });

    expect(result.success).toBe(true);
  });
});
