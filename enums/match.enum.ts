export const MatchStatus = ['SCHEDULED','PREPARING','IN_PROGRESS','APPEAL','FINISHED','CANCELLED'] as const;
export type MatchStatusValue = typeof MatchStatus[number];
