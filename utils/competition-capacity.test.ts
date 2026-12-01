import { describe, expect, it } from 'vitest';
import { nullableInteger, resolveCompetitionCapacity } from './competition-capacity.js';

describe('competition capacity policy', () => {
  it('preserves null and zero as distinct values', () => {
    expect(nullableInteger(null)).toBeNull();
    expect(nullableInteger(undefined)).toBeNull();
    expect(nullableInteger(0)).toBe(0);
  });

  it('inherits the external value without converting absence to zero', () => {
    expect(resolveCompetitionCapacity({ externalLimit: 40, externalUnit: 'PLAYER' }).effectiveLimit).toBe(40);
    expect(resolveCompetitionCapacity({ externalLimit: 40, externalUnit: 'UNKNOWN' }).effectiveLimit).toBeNull();
    expect(resolveCompetitionCapacity({ externalLimit: null }).effectiveLimit).toBeNull();
  });

  it('rejects a custom limit above the verified external cupo', () => {
    expect(() => resolveCompetitionCapacity({ policy: 'CUSTOM_LIMIT', externalLimit: 40, externalUnit: 'PLAYER', customLimit: 41 })).toThrow('CUSTOM_CAPACITY_EXCEEDS_EXTERNAL');
    expect(resolveCompetitionCapacity({ policy: 'CUSTOM_LIMIT', externalLimit: 40, externalUnit: 'PLAYER', customLimit: 16 }).effectiveLimit).toBe(16);
  });
});
