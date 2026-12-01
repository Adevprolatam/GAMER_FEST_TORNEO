import { describe, expect, it } from 'vitest';
import { isPublicCompetition, publicGameStatus } from './public-status.service.js';

describe('public competitive status', () => {
  it('does not expose an internal cancelled draft as a public competition', () => {
    expect(isPublicCompetition({ status: 'CANCELLED', publicationState: 'DRAFT' })).toBe(false);
    expect(isPublicCompetition({ status: 'CANCELLED' })).toBe(false);
    expect(publicGameStatus({ active: true, published: true }, [{ status: 'CANCELLED', publicationState: 'DRAFT' }])).toBe('PREPARING');
  });

  it('keeps the game active when an independent public competition is running', () => {
    expect(publicGameStatus({ active: true, published: true }, [
      { status: 'CANCELLED', publicationState: 'PUBLISHED' },
      { status: 'OPEN', publicationState: 'PUBLISHED' },
    ])).toBe('ACTIVE');
  });

  it('does not treat a cancelled competition as the game status', () => {
    expect(publicGameStatus({ active: true, published: true }, [{ status: 'CANCELLED', publicationState: 'PUBLISHED' }])).toBe('PREPARING');
  });
});
