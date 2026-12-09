const names = ['TeamForest', 'Team Secret', 'Shadow', 'Ghost', 'Raven', 'Storm', 'Nova', 'Volt', 'Orbit', 'Pulse', 'Echo', 'Blaze', 'Astra', 'Pixel', 'Vortex', 'Lumen', 'Karma', 'Drift', 'Nexus', 'Frost', 'Magma', 'Comet', 'Alpha', 'Beta', 'Gamma', 'Delta', 'Omega', 'Prime', 'Zenith', 'Rogue', 'Atlas', 'Neon'];
const participant = (id, name) => ({ id, tournament_id: 1, name });
const result = (id, score, outcome, position) => ({ id, score, result: outcome, ...(position ? { position } : {}) });
const makeParticipants = (size, mode) => Array.from({ length: size }, (_, i) => participant(i + 1, mode === 'INDIVIDUAL' ? `Jugador ${i + 1}` : names[i] || `Equipo ${i + 1}`));
const initialSlots = (participants, bracketSize) => { const slots = Array(bracketSize).fill(null); const byes = bracketSize - participants.length; const byePositions = new Set(Array.from({ length: byes }, (_, i) => i * 2 + 1)); let cursor = 0; for (let i = 0; i < bracketSize; i += 1) if (!byePositions.has(i)) slots[i] = participants[cursor++]; return slots; };

function makeSingleElimination(size, mode = 'TEAM') {
  const participants = makeParticipants(size, mode); const byId = new Map(participants.map((item) => [item.id, item])); const bracketSize = 2 ** Math.ceil(Math.log2(size)); const stages = [{ id: 1, tournament_id: 1, name: 'Eliminación directa', type: 'single_elimination', number: 1, settings: { size: bracketSize, seedOrdering: ['natural'] } }]; const matches = []; const matchGames = []; const slots = initialSlots(participants, bracketSize); let previous = []; let id = 1;
  for (let round = 1; round <= Math.log2(bracketSize); round += 1) { const current = []; const count = bracketSize / 2 ** round; for (let number = 1; number <= count; number += 1) { const matchId = id++; const first = round === 1; const source = first ? [slots[(number - 1) * 2]?.id, slots[(number - 1) * 2 + 1]?.id] : [previous[(number - 1) * 2], previous[(number - 1) * 2 + 1]]; const a = byId.get(source[0]); const b = byId.get(source[1]); const bye = first && Boolean(a) !== Boolean(b); const completed = first && (bye || (bracketSize === 2 && a && b)); const winner = completed ? (a || b) : null; const opponent = (item, pending) => item ? result(item.id, completed && winner?.id === item.id ? 2 : 0, completed ? (winner?.id === item.id ? 'win' : 'loss') : undefined) : pending ? { id: null, position: pending } : null; matches.push({ id: matchId, stage_id: 1, group_id: 1, round_id: round, number, child_count: 0, status: completed ? 4 : (first ? 1 : 0), opponent1: opponent(a, source[0]), opponent2: opponent(b, source[1]) }); matchGames.push({ id: matchId * 10, stage_id: 1, parent_id: matchId, number: 1, status: completed ? 4 : 0, opponent1: a ? result(a.id, 0) : null, opponent2: b ? result(b.id, 0) : null }); current.push(completed && winner ? winner.id : matchId); } previous = current; }
  return { stages, matches, matchGames, participants, size, mode, label: `${size} ${mode === 'TEAM' ? 'equipos' : 'competidores'}` };
}
function makeDoubleElimination(mode = 'TEAM') { const base = makeSingleElimination(4, mode); base.stages[0] = { ...base.stages[0], type: 'double_elimination', name: 'Doble eliminación', settings: { size: 4, seedOrdering: ['natural', 'natural', 'natural'], grandFinal: 'simple' } }; return { ...base, label: `Doble eliminación · ${mode === 'TEAM' ? 'equipos' : 'individual'}` }; }
export function createBracketScenario(scenario) { if (scenario === 'double-team') return makeDoubleElimination('TEAM'); if (scenario === 'double-individual') return makeDoubleElimination('INDIVIDUAL'); if (scenario === 'odd-team') return makeSingleElimination(5, 'TEAM'); if (scenario === 'team-6') return makeSingleElimination(6, 'TEAM'); if (scenario === 'individual-8') return makeSingleElimination(8, 'INDIVIDUAL'); return makeSingleElimination(Number(scenario.replace('team-', '')) || 8, 'TEAM'); }

const publicParticipant = (id, name) => ({ id, tournament_id: 1, name: name || 'Participante pendiente' });
const publicResult = (id, score, outcome, position) => ({ id, ...(score == null ? {} : { score }), ...(outcome ? { result: outcome } : {}), ...(position ? { position } : {}) });

const placeholderKey = (competitor) => competitor?.source?.nodeId ? `NODE:${competitor.source.nodeId}` : `NAME:${competitor?.displayName || 'Participante pendiente'}`;

const publicOpponent = (competitor, participantIds, placeholderIds, outcome, score) => {
  if (!competitor) return null;
  const participantId = competitor.competitorKey ? participantIds.get(competitor.competitorKey) : null;
  if (participantId) return publicResult(participantId, score, outcome);
  const placeholderId = placeholderIds.get(placeholderKey(competitor));
  return placeholderId ? publicResult(placeholderId, score, outcome) : null;
};

const publicBracketSize = (participantCount) => participantCount > 1 ? 2 ** Math.ceil(Math.log2(participantCount)) : 2;
const isPreliminaryMatch = (match) => String(match?.roundId || '').toLowerCase() === 'preliminary' || String(match?.round || '').toLowerCase().startsWith('preliminar');

export function createPublicBracketViews(matches, participantCount, format = 'SINGLE_ELIMINATION') {
  const rows = Array.isArray(matches) ? matches : [];
  const preliminary = rows.filter(isPreliminaryMatch);
  if (!preliminary.length) return { preliminary: [], bracket: createPublicBracketData(rows, participantCount, format) };

  const mainBracketSize = Math.max(2, publicBracketSize(Number(participantCount) || 0) / 2);
  const mainMatches = rows.filter((match) => !isPreliminaryMatch(match)).map((match) => ({
    ...match,
    roundIndex: Math.max(0, Number(match.roundIndex || 0) - 1),
  }));

  return {
    preliminary: [...preliminary].sort((a, b) => Number(a.number || 0) - Number(b.number || 0)),
    bracket: createPublicBracketData(mainMatches, mainBracketSize, format),
  };
}

export function createPublicBracketData(matches, participantCount, format = 'SINGLE_ELIMINATION') {
  const rows = Array.isArray(matches) ? matches : [];
  const stageSize = participantCount > 1 ? participantCount : Math.max(2, rows.length);
  const participantRows = rows.flatMap((match) => match.competitors || []).filter((competitor) => competitor?.competitorKey && competitor?.displayName);
  const unique = new Map(participantRows.map((competitor) => [competitor.competitorKey, competitor.displayName]));
  const byeRows = rows.flatMap((match) => match.competitors || []).filter((competitor) => competitor?.source?.type === 'BYE' && competitor?.competitorKey);
  byeRows.forEach((competitor) => unique.set(competitor.competitorKey, competitor.displayName));
  const participants = [...unique.entries()].map(([key, name], index) => ({ key, id: index + 1, name }));
  const participantIds = new Map(participants.map((item) => [item.key, item.id]));
  const placeholderEntries = [];
  const placeholderIds = new Map();
  rows.flatMap((match) => match.competitors || []).filter((competitor) => !competitor?.competitorKey).forEach((competitor) => {
    const key = placeholderKey(competitor);
    if (!placeholderIds.has(key)) {
      placeholderIds.set(key, participants.length + placeholderEntries.length + 1);
      placeholderEntries.push({ key, name: competitor?.displayName || 'Participante pendiente' });
    }
  });
  const realRoundOne = new Map(rows.filter((match) => Number(match.roundIndex || 0) === 0).map((match) => [Number(match.number), match]));
  const syntheticByes = new Map(byeRows.map((competitor) => [Number(String(competitor.source.nodeId || '').match(/-m(\d+)$/)?.[1] || 0), competitor]));
  const firstRoundCount = Math.max(0, ...realRoundOne.keys(), ...syntheticByes.keys());
  const roundOne = Array.from({ length: firstRoundCount }, (_, index) => realRoundOne.get(index + 1) || (syntheticByes.has(index + 1) ? { id: `bye-${index + 1}`, number: index + 1, roundIndex: 0, status: 'FINISHED', winner: syntheticByes.get(index + 1).displayName, competitors: [syntheticByes.get(index + 1)] } : null)).filter(Boolean);
  const allMatches = [...roundOne, ...rows.filter((match) => Number(match.roundIndex || 0) > 0)];
  const matchRows = allMatches.map((match, index) => {
    const competitors = [...(match.competitors || [])].sort((a, b) => Number(a.slot || 0) - Number(b.slot || 0));
    const winnerKey = match.result?.winnerCompetitorKeys?.[0] || competitors.find((competitor) => competitor.displayName === match.winner)?.competitorKey;
    const outcomeFor = (competitor) => winnerKey && competitor?.competitorKey ? (winnerKey === competitor.competitorKey ? 'win' : 'loss') : undefined;
    const scoreFor = (competitor) => competitor?.score ?? match.result?.scores?.[competitor?.competitorKey] ?? null;
    const opponent1 = publicOpponent(competitors[0], participantIds, placeholderIds, outcomeFor(competitors[0]), scoreFor(competitors[0]));
    const opponent2 = publicOpponent(competitors[1], participantIds, placeholderIds, outcomeFor(competitors[1]), scoreFor(competitors[1]));
    const syntheticBye = String(match.id || '').startsWith('bye-');
    const id = index + 1;
    return { id, stage_id: 1, group_id: 1, round_id: Number(match.roundIndex || 0) + 1, number: Number(match.number || index + 1), child_count: 0, status: syntheticBye || match.status === 'FINISHED' ? 4 : 1, opponent1, opponent2, _source: match };
  });
  return {
    stages: [{ id: 1, tournament_id: 1, name: format === 'DOUBLE_ELIMINATION' ? 'Doble eliminación' : 'Eliminación directa', type: format === 'DOUBLE_ELIMINATION' ? 'double_elimination' : 'single_elimination', number: 1, settings: { size: stageSize, seedOrdering: ['natural'] } }],
    matches: matchRows.map(({ _source, ...match }) => match),
    matchGames: matchRows.map((match) => ({ id: match.id * 10, stage_id: 1, parent_id: match.id, number: 1, status: match.status, opponent1: match.opponent1, opponent2: match.opponent2 })),
    participants: [...participants.map((item) => publicParticipant(item.id, item.name)), ...placeholderEntries.map((item) => publicParticipant(placeholderIds.get(item.key), item.name))],
    size: stageSize,
    mode: 'INDIVIDUAL',
    label: `${participantCount} jugadores`,
  };
}
