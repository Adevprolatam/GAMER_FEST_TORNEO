export type PublicGameStatus = 'UNAVAILABLE' | 'REGISTRATION_OPEN' | 'REGISTRATION_CLOSED' | 'PREPARING' | 'ACTIVE';

const PUBLIC_COMPETITION_STATES = new Set(['OPEN', 'CHECK_IN', 'READY', 'IN_PROGRESS', 'PAUSED', 'FINISHED', 'CANCELLED']);
const ACTIVE_COMPETITION_STATES = new Set(['OPEN', 'CHECK_IN', 'READY', 'IN_PROGRESS', 'PAUSED']);

export function isPublicCompetition(tournament: any) {
  if (!tournament || tournament.archivedAt) return false;
  if (!PUBLIC_COMPETITION_STATES.has(String(tournament.status))) return false;
  // A cancelled draft is an internal discarded configuration, not a public cancellation.
  if (tournament.status === 'CANCELLED' && tournament.publicationState !== 'PUBLISHED') return false;
  return tournament.status !== 'DRAFT';
}

export function publicGameStatus(game: any, tournaments: any[] = [], now = new Date()): PublicGameStatus {
  if (game?.active === false || game?.published === false) return 'UNAVAILABLE';
  const publicCompetitions = tournaments.filter(isPublicCompetition);
  if (publicCompetitions.some((item) => ACTIVE_COMPETITION_STATES.has(String(item.status)))) return 'ACTIVE';

  const deadline = game?.source?.registrationDeadline ? new Date(game.source.registrationDeadline) : null;
  if (!publicCompetitions.length) {
    if (deadline && !Number.isNaN(deadline.getTime())) return deadline >= now ? 'REGISTRATION_OPEN' : 'REGISTRATION_CLOSED';
    return 'PREPARING';
  }
  return publicCompetitions.some((item) => item.status === 'FINISHED') ? 'REGISTRATION_CLOSED' : 'PREPARING';
}

export function publicCompetitions(tournaments: any[] = []) {
  return tournaments.filter(isPublicCompetition);
}
