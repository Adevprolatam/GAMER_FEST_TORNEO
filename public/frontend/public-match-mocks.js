export const demoMatches = [
  { id: 'demo-1', number: 1, phase: 'Semifinales', round: 'Ronda 1', status: 'SCHEDULED', sideA: { name: 'TeamForest', score: null }, sideB: { name: 'Team Secret', score: null }, format: 'BO3', startsAt: '14:30', location: 'Aula B204' },
  { id: 'demo-2', number: 2, phase: 'Semifinales', round: 'Ronda 1', status: 'IN_PROGRESS', sideA: { name: 'Shadow', score: 2 }, sideB: { name: 'Ghost', score: 1 }, format: 'BO3', startsAt: '15:00', location: 'Aula B205' },
  { id: 'demo-3', number: 3, phase: 'Gran final', round: 'Ronda 3 de 3', status: 'FINISHED', sideA: { name: 'Raven', score: 3 }, sideB: { name: 'Storm', score: 1 }, winner: 'Raven', format: 'BO5', startsAt: '16:30', location: 'Auditorio' },
  { id: 'demo-4', number: 4, phase: 'Revisión', round: 'Ronda 2', status: 'APPEAL', sideA: { name: 'Nova', score: 1 }, sideB: { name: 'Volt', score: 1 }, format: 'BO3', startsAt: '17:00', location: 'Aula B206' },
  { id: 'demo-5', number: 5, phase: 'Clasificación', round: 'Ronda 1', status: 'PREPARING', sideA: { name: 'Orbit', score: null }, sideB: { name: 'Pulse', score: null }, format: 'BO1', startsAt: '18:00', location: 'Aula B207' },
  { id: 'demo-6', number: 6, phase: 'Ronda previa', round: 'Ronda 1', status: 'CANCELLED', sideA: { name: 'Echo', score: null }, sideB: { name: 'Blaze', score: null }, format: 'BO1', startsAt: '18:30', location: 'Aula B208' },
];

export const demoBracket = [
  { name: 'Cuartos', matches: [{ id: 'q1', a: 'TeamForest', b: 'Team Secret', aScore: 2, bScore: 0, winner: 'TeamForest' }, { id: 'q2', a: 'Raven', b: 'Storm', aScore: 2, bScore: 1, winner: 'Raven' }] },
  { name: 'Semifinales', matches: [{ id: 's1', a: 'TeamForest', b: 'Por definir', aScore: null, bScore: null }, { id: 's2', a: 'Raven', b: 'Por definir', aScore: null, bScore: null }] },
  { name: 'Gran final', matches: [{ id: 'f1', a: 'Por definir', b: 'Por definir', aScore: null, bScore: null }] },
];

export const demoStandings = [{ position: 1, name: 'TeamForest', played: 3, wins: 3, draws: 0, losses: 0, points: 9, qualified: true }, { position: 2, name: 'Raven', played: 3, wins: 2, draws: 0, losses: 1, points: 6, qualified: true }, { position: 3, name: 'Storm', played: 3, wins: 1, draws: 0, losses: 2, points: 3, qualified: false }];

export const demoBattleRoyale = [{ position: 1, name: 'Shadow', eliminations: 8, points: 24 }, { position: 2, name: 'Ghost', eliminations: 6, points: 20 }, { position: 3, name: 'Raven', eliminations: 5, points: 18 }];
