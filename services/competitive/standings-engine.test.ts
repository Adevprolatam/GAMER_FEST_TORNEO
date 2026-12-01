import { describe, expect, it } from 'vitest';
import { rankStandingsRows } from './standings.service.js';

describe('StandingsEngine', () => {
  it('keeps competitors with the same display name independent', () => {
    const rows = rankStandingsRows([
      { competitorKey: 'INDIVIDUAL:1', name: 'Alex', points: 3, wins: 1, difference: 1, mapDifference: 1, pointsFor: 3, headToHeadPoints: 3 },
      { competitorKey: 'INDIVIDUAL:2', name: 'Alex', points: 0, wins: 0, difference: -1, mapDifference: -1, pointsFor: 0, headToHeadPoints: 0 },
    ], ['POINTS', 'WINS', 'DIFFERENCE']);
    expect(rows.map((row) => row.competitorKey)).toEqual(['INDIVIDUAL:1', 'INDIVIDUAL:2']);
  });

  it('does not invent a winner when configured tie breakers remain equal', () => {
    const rows = rankStandingsRows([
      { competitorKey: 'TEAM:1', name: 'Same', points: 3, wins: 1, difference: 0, mapDifference: 0, pointsFor: 1, headToHeadPoints: 0 },
      { competitorKey: 'TEAM:2', name: 'Different', points: 3, wins: 1, difference: 0, mapDifference: 0, pointsFor: 1, headToHeadPoints: 0 },
    ], ['POINTS', 'WINS', 'DIFFERENCE', 'HEAD_TO_HEAD']);
    expect(rows[0].tied).toBe(true);
    expect(rows[1].tied).toBe(true);
    expect(rows[0].position).toBe(rows[1].position);
  });
});
