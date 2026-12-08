import React, { useEffect, useMemo, useState } from 'react';
import { demoBattleRoyale, demoMatches, demoStandings } from './public-match-mocks.js';
import { TournamentBracket } from './tournament-bracket.jsx';
import { createBracketScenario, createPublicBracketData } from './tournament-bracket-adapter.js';
import './public-provisional.css';

const statusText = { SCHEDULED: 'Por comenzar', PREPARING: 'En preparación', IN_PROGRESS: 'En vivo', APPEAL: 'En revisión', FINISHED: 'Finalizado', CANCELLED: 'Cancelado' };
const statusClass = (status) => `match-status match-${String(status || 'UNKNOWN').toLowerCase()}`;
const initials = (value = '') => value.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'GF';
const matchRoundLabel = (match) => String(match?.round || `Ronda ${Number(match?.roundIndex || 0) + 1}`).replace(/\s+\d+$/, '');

function MatchStatus({ status }) { return <span className={statusClass(status)}>{statusText[status] || 'Estado pendiente'}</span>; }
function MatchAvatar({ name }) { return <span className="match-avatar" aria-hidden="true">{initials(name)}</span>; }

function LegacyMatchCard({ match, onOpen }) {
  const live = match.status === 'IN_PROGRESS';
  return <button className="match-card" onClick={() => onOpen?.(match)}><div className="match-card-head"><span>{match.phase || 'Partida'} · {match.round || 'Ronda pendiente'}</span><MatchStatus status={match.status} /></div><div className="match-sides"><div className={`match-side ${match.winner === match.sideA?.name ? 'winner' : ''}`}><MatchAvatar name={match.sideA?.name} /><strong>{match.sideA?.name || 'Por definir'}</strong><b>{match.sideA?.score ?? (live ? '—' : 'VS')}</b></div><span className="match-versus">:</span><div className={`match-side ${match.winner === match.sideB?.name ? 'winner' : ''}`}><b>{match.sideB?.score ?? (live ? '—' : 'VS')}</b><strong>{match.sideB?.name || 'Por definir'}</strong><MatchAvatar name={match.sideB?.name} /></div></div><div className="match-card-foot"><span>Partida {String(match.number || '').padStart(2, '0')} · {match.format || 'Formato pendiente'}</span><span>{match.startsAt || 'Horario pendiente'}{match.location ? ` · ${match.location}` : ''} <span aria-hidden="true">→</span></span></div></button>;
}

function MatchScore({ match }) {
  if (match.status === 'CANCELLED') return <div className="match-score match-score-cancelled" aria-label="Partida cancelada"><span aria-hidden="true">—</span><small>Cancelada</small></div>;
  if (match.status === 'SCHEDULED' || match.status === 'PREPARING') return <div className="match-score match-score-vs" aria-label="Por comenzar">VS</div>;
  if (match.sideA?.score == null && match.sideB?.score == null) return <div className="match-score match-score-vs" aria-label="Marcador pendiente">VS</div>;
  return <div className="match-score"><strong>{match.sideA?.score ?? '—'}</strong><span>:</span><strong>{match.sideB?.score ?? '—'}</strong>{match.status === 'APPEAL' && <small>Provisional</small>}</div>;
}

function MultiMatchCard({ match, onOpen }) {
  const competitors = Array.isArray(match.competitors) ? [...match.competitors].sort((a, b) => (a.placement || 99) - (b.placement || 99) || a.slot - b.slot) : [];
  return <button className={`match-card match-card-${String(match.status || 'UNKNOWN').toLowerCase()}`} onClick={() => onOpen?.(match)} aria-label={`Ver lobby ${match.number || ''}`}><div className="match-card-head"><span>{match.phase || 'Lobby'} · Partida {String(match.number || '').padStart(2, '0')}</span><span className="match-format">{match.lobbyId || match.format || 'Lobby'}</span><MatchStatus status={match.status} /></div><div className="match-sides">{competitors.map((competitor, index) => <div className={`match-side ${competitor.placement === 1 ? 'winner' : ''}`} key={competitor.competitorKey || index}><MatchAvatar name={competitor.displayName} /><strong>{competitor.displayName || 'Por definir'}</strong><b>{competitor.placement ? `#${competitor.placement}` : competitor.score ?? '—'}</b></div>)}</div><div className="match-card-foot"><span>{match.startsAt || 'Horario pendiente'}</span><span>{match.location || 'Ubicación pendiente'}</span><span>Detalle →</span></div></button>;
}

export function MatchCard({ match, onOpen }) {
  if (match.competitors?.length > 2) return <MultiMatchCard match={match} onOpen={onOpen} />;
  const cardClass = `match-card match-card-${String(match.status || 'UNKNOWN').toLowerCase()}`;
  return <button className={cardClass} onClick={() => onOpen?.(match)} aria-label={`Ver detalle de ${match.phase || 'partida'} ${match.number || ''}`}><div className="match-card-head"><span>{match.phase || 'Partida'} <b>·</b> {matchRoundLabel(match)} <b>·</b> Partida {String(match.number || '').padStart(2, '0')}</span><span className="match-format">{match.format || 'Formato pendiente'}</span><MatchStatus status={match.status} /></div><div className="match-sides"><div className={`match-side ${match.winner === match.sideA?.name ? 'winner' : ''}`}><MatchAvatar name={match.sideA?.name} /><strong>{match.sideA?.name || 'Por definir'}</strong>{match.winner === match.sideA?.name && <small aria-label="Ganador">✓ Ganador</small>}</div><MatchScore match={match} /><div className={`match-side ${match.winner === match.sideB?.name ? 'winner' : ''}`}><MatchAvatar name={match.sideB?.name} /><strong>{match.sideB?.name || 'Por definir'}</strong>{match.winner === match.sideB?.name && <small aria-label="Ganador">✓ Ganador</small>}</div></div><div className="match-card-foot"><span>◷ {match.startsAt || 'Horario pendiente'}</span><span>{match.location ? `⌖ ${match.location}` : 'Ubicación pendiente'}</span><span>Detalle&nbsp; →</span></div></button>;
}

function BattleRoyaleMatchDetail({ match, onClose }) {
  const competitors = Array.isArray(match.competitors) ? [...match.competitors].sort((a, b) => (a.placement || 99) - (b.placement || 99) || a.slot - b.slot) : [];
  const results = new Map((match.result?.entries || []).map((entry) => [entry.competitorKey, entry]));
  return <div className="match-modal-backdrop" role="presentation" onClick={onClose}><section className="match-detail-modal match-detail-battle-royale" role="dialog" aria-modal="true" aria-label="Detalle de lobby" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={onClose} aria-label="Cerrar detalle">×</button><div className="match-detail-heading"><span className="eyebrow">LOBBY {String(match.number || '').padStart(2, '0')}</span><MatchStatus status={match.status} /></div><h3>{match.phase || 'Battle Royale'}</h3><div className="match-detail-info"><span>Capacidad<strong>{competitors.length} competidores</strong></span><span>Horario<strong>{match.startsAt || 'Pendiente'}</strong></span><span>Ubicacion<strong>{match.location || 'Pendiente'}</strong></span></div><div className="battle-table public-battle-results"><div className="battle-row battle-head"><span>Posicion</span><span>Participante</span><span>Elim.</span><span>Puntos</span><span>Estado</span></div>{competitors.map((competitor, index) => { const entry = results.get(competitor.competitorKey) || competitor; return <div className="battle-row" key={competitor.competitorKey || index}><b>{entry.placement ? `#${entry.placement}` : '—'}</b><strong>{competitor.displayName || 'Por definir'}</strong><span>{entry.eliminations ?? '—'}</span><b>{entry.points ?? '—'}</b><span>{match.result?.status === 'PROVISIONAL' ? 'Provisional' : entry.placement ? 'Confirmado' : 'Pendiente'}</span></div>; })}</div></section></div>;
}

function MatchDetail({ match, onClose }) {
  if (!match) return null;
  if (match.competitors?.length > 2) return <BattleRoyaleMatchDetail match={match} onClose={onClose} />;
  return <div className="match-modal-backdrop" role="presentation" onClick={onClose}><section className="match-detail-modal" role="dialog" aria-modal="true" aria-label="Detalle de partida" onClick={(event) => event.stopPropagation()}><button className="modal-close" onClick={onClose} aria-label="Cerrar detalle">×</button><div className="match-detail-heading"><span className="eyebrow">PARTIDA {String(match.number || '').padStart(2, '0')}</span><MatchStatus status={match.status} /></div><h3>{match.phase || 'Partida'}</h3><div className="match-detail-score"><div><MatchAvatar name={match.sideA?.name} /><strong>{match.sideA?.name || 'Por definir'}</strong></div><b>{match.sideA?.score ?? '—'} : {match.sideB?.score ?? '—'}</b><div><MatchAvatar name={match.sideB?.name} /><strong>{match.sideB?.name || 'Por definir'}</strong></div></div><div className="match-detail-info"><span>Formato<strong>{match.format || 'Pendiente'}</strong></span><span>Horario<strong>{match.startsAt || 'Pendiente'}</strong></span><span>Ubicación<strong>{match.location || 'Pendiente'}</strong></span></div><p className="match-note">Los resultados parciales y las alineaciones aparecerán cuando el backend publique la información oficial.</p></section></div>;
}

function MatchFilters({ filter, setFilter, phase, setPhase }) {
  return <div className="match-filters"><div className="match-filter-pills" role="group" aria-label="Filtrar partidas">{[['all', 'Todas'], ['SCHEDULED', 'Próximas'], ['IN_PROGRESS', 'En vivo'], ['FINISHED', 'Finalizadas'], ['CANCELLED', 'Canceladas']].map(([value, label]) => <button className={filter === value ? 'selected' : ''} onClick={() => setFilter(value)} key={value}>{label}</button>)}</div>{phase.length > 1 && <select value={phase[0]} onChange={(event) => setPhase([event.target.value])} aria-label="Filtrar por fase"><option value="all">Todas las fases</option>{phase.filter((value) => value !== 'all').map((value) => <option value={value} key={value}>{value}</option>)}</select>}</div>;
}

function MatchesList({ matches, demo }) {
  const [filter, setFilter] = useState('all'); const [selected, setSelected] = useState(null); const [phase, setPhase] = useState(['all']);
  const phases = useMemo(() => ['all', ...new Set(matches.map((match) => match.phase).filter(Boolean))], [matches]);
  const order = { IN_PROGRESS: 0, SCHEDULED: 1, PREPARING: 2, APPEAL: 3, FINISHED: 4, CANCELLED: 5 };
  const filtered = matches.filter((match) => filter === 'all' || match.status === filter).filter((match) => phase[0] === 'all' || match.phase === phase[0]).sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9));
  return <div className="matches-workspace"><MatchFilters filter={filter} setFilter={setFilter} phase={phases} setPhase={setPhase} />{filtered.length ? <div className="match-grid">{filtered.map((match) => <MatchCard match={match} onOpen={setSelected} key={match.id} />)}</div> : <TournamentEmptyState title="No hay partidas en este filtro">Prueba con otro estado o consulta nuevamente cuando se publique el calendario.</TournamentEmptyState>}{demo && <span className="demo-label">Datos de demostración · solo desarrollo</span>}<MatchDetail match={selected} onClose={() => setSelected(null)} /></div>;
}

function TournamentEmptyState({ title, children }) { return <div className="tournament-empty"><span className="tournament-empty-mark" aria-hidden="true">＋</span><h3>{title}</h3><p>{children}</p></div>; }

function GroupsView() {
  const [group, setGroup] = useState('Grupo A');
  return <div className="groups-view"><div className="group-selector" role="group" aria-label="Seleccionar grupo">{['Grupo A', 'Grupo B'].map((name) => <button className={group === name ? 'selected' : ''} onClick={() => setGroup(name)} key={name}>{name}</button>)}</div><div className="standings-table"><div className="standings-head"><span>#</span><span>Competidor</span><span>PJ</span><span>PG</span><span>PE</span><span>PP</span><span>PTS</span></div>{demoStandings.map((row) => <div className={row.qualified ? 'standing-row qualified' : 'standing-row'} key={row.name}><span>{row.position}</span><strong>{row.name}</strong><span>{row.played}</span><span>{row.wins}</span><span>{row.draws}</span><span>{row.losses}</span><b>{row.points}</b></div>)}</div><small className="demo-label">Grupo visual de demostración: {group}</small></div>;
}

function BattleRoyaleView() { return <div className="battle-view"><div className="battle-heading"><div><span className="eyebrow">PARTIDA 01</span><h3>Clasificación de partida</h3></div><MatchStatus status="IN_PROGRESS" /></div><div className="battle-table"><div className="battle-row battle-head"><span>Posición</span><span>Jugador</span><span>Elim.</span><span>Puntos</span></div>{demoBattleRoyale.map((row) => <div className="battle-row" key={row.name}><b>{String(row.position).padStart(2, '0')}</b><strong><MatchAvatar name={row.name} />{row.name}</strong><span>{row.eliminations}</span><b>{row.points}</b></div>)}</div><small className="demo-label">Datos de demostración: las métricas reales dependerán del backend.</small></div>; }

function LegacyMatchesPanel({ game, demo = false }) {
  if (!demo && !game?.competitions?.length) return <TournamentEmptyState title="El camino hacia la victoria comienza pronto">Los enfrentamientos estarán disponibles cuando los organizadores preparen la competición.</TournamentEmptyState>;
  const matches = demo ? demoMatches : game.matches || [];
  if (!demo && !matches.length) return <TournamentEmptyState title="El torneo todavía no tiene enfrentamientos">Los organizadores aún no han generado los cruces para esta competencia.</TournamentEmptyState>;
  return <MatchesList matches={matches} demo={demo} />;
}

export function MatchesPanel({ game, competition, demo = false }) {
  const [remoteMatches, setRemoteMatches] = useState(null);
  useEffect(() => { if (!demo && game?.slug && competition?.id) { const apiBasePath = window.location.pathname.startsWith('/juegos') ? '/juegos' : ''; const query = `?competitionId=${encodeURIComponent(competition.id)}`; fetch(`${apiBasePath}/api/v1/public/games/${encodeURIComponent(game.slug)}/matches${query}`).then((response) => response.ok ? response.json() : Promise.reject(new Error('No se pudieron consultar los enfrentamientos'))).then((body) => setRemoteMatches(body.data || [])).catch(() => setRemoteMatches([])); } else if (!demo) setRemoteMatches([]); }, [demo, game?.slug, competition?.id]);
  if (!demo && remoteMatches === null) return <div className="participant-loading">Cargando enfrentamientos publicados…</div>;
  const matches = demo ? demoMatches : remoteMatches || game.matches || [];
  if (!matches.length) return <TournamentEmptyState title="El torneo todavía no tiene enfrentamientos">Los organizadores aún no han generado los cruces para esta competencia.</TournamentEmptyState>;
  return <MatchesList matches={matches} demo={demo} />;
}

function PublicEliminationBracket({ matches, participantCount }) {
  const bracketData = useMemo(() => createPublicBracketData(matches, participantCount), [matches, participantCount]);
  const byeTotal = matches.flatMap((match) => match.competitors || []).filter((competitor) => competitor?.source?.type === 'BYE').length;
  return <section className="public-elimination-bracket"><header className="public-bracket-heading"><div><span className="eyebrow">CUADRO OFICIAL</span><h3>Eliminación directa</h3><p>{participantCount} jugadores · {byeTotal} pases automáticos · ganadores avanzan a la siguiente ronda.</p></div><strong>{matches.length} partidas</strong></header><TournamentBracket data={bracketData} /></section>;
  /* Legacy grid retained below only as historical reference. */
  const grouped = new Map();
  matches.forEach((match) => { const key = Number(match.roundIndex || 0); grouped.set(key, [...(grouped.get(key) || []), match]); });
  const roundIndexes = [...grouped.keys()].sort((a, b) => a - b);
  const totalRounds = roundIndexes.length;
  const bracketSize = participantCount > 1 ? 2 ** Math.ceil(Math.log2(participantCount)) : 0;
  const byeCount = Math.max(0, bracketSize - Number(participantCount || 0));
  return <section className="public-elimination-bracket"><header className="public-bracket-heading"><div><span className="eyebrow">CUADRO OFICIAL</span><h3>Eliminación directa</h3><p>{participantCount} jugadores · {byeCount} pases automáticos · los ganadores avanzan a la siguiente ronda.</p></div><strong>{matches.length} partidas</strong></header><div className="public-bracket-scroll"><div className="public-bracket-board">{roundIndexes.map((roundIndex) => <section className="public-bracket-round" key={roundIndex}><h4>{publicRoundTitle(roundIndex, totalRounds)}</h4><div className="public-bracket-matches">{grouped.get(roundIndex).sort((a, b) => Number(a.number || 0) - Number(b.number || 0)).map((match) => <article className="public-bracket-match" key={match.id}><header><span>Partida {String(match.number || '').padStart(2, '0')}</span><small>{statusText[match.status] || 'Pendiente'}</small></header>{[match.sideA, match.sideB].map((side, index) => <div className={`public-bracket-slot ${match.winner && match.winner === side?.name ? 'is-winner' : ''}`} key={`${match.id}-${index}`}><span>{side?.name || 'Participante pendiente'}</span><b>{side?.score ?? '—'}</b></div>)}</article>)}</div></section>)}</div></div></section>;
}

export function StandingsPanel({ game, competition }) {
  const [rows, setRows] = useState(null);
  const [bracketMatches, setBracketMatches] = useState(null);
  const format = competition?.tournamentFormat;
  const elimination = ['SINGLE_ELIMINATION', 'DOUBLE_ELIMINATION', 'GROUPS_AND_BRACKET'].includes(format);
  const isMultiRoundTable = ['BATTLE_ROYALE', 'POINTS_TABLE'].includes(format) || competition?.scoringEngine === 'BATTLE_ROYALE_POINTS';
  const requiredRounds = Math.max(1, Number(competition?.scoredMatches || 1));
  const provisionalTable = isMultiRoundTable && Array.isArray(rows) && rows.length > 0 && !rows.every((row) => Number(row.played || 0) >= requiredRounds);
  useEffect(() => {
    document.body.classList.toggle('public-provisional-standings', provisionalTable);
    return () => document.body.classList.remove('public-provisional-standings');
  }, [provisionalTable]);
  useEffect(() => { if (!elimination || !game?.slug) return undefined; const apiBasePath = window.location.pathname.startsWith('/juegos') ? '/juegos' : ''; const query = competition?.id ? `?competitionId=${encodeURIComponent(competition.id)}` : ''; setBracketMatches(null); fetch(`${apiBasePath}/api/v1/public/games/${encodeURIComponent(game.slug)}/matches${query}`).then((response) => response.json()).then((body) => setBracketMatches(body.data || [])).catch(() => setBracketMatches([])); return undefined; }, [elimination, game?.slug, competition?.id]);
  useEffect(() => { if (elimination || !game?.slug || !competition?.id) return undefined; const apiBasePath = window.location.pathname.startsWith('/juegos') ? '/juegos' : ''; const query = `?competitionId=${encodeURIComponent(competition.id)}`; fetch(`${apiBasePath}/api/v1/public/games/${encodeURIComponent(game.slug)}/standings${query}`).then((response) => response.json()).then((body) => setRows(body.data || [])).catch(() => setRows([])); return undefined; }, [elimination, game?.slug, competition?.id]);
  if (!competition) return <div className="detail-empty"><span className="empty-mark">—</span><h3>La clasificación todavía no está disponible</h3><p>El cuadro o la tabla aparecerán cuando exista una competición publicada.</p></div>;
  if (elimination) { if (bracketMatches === null) return <div className="participant-loading">Cargando cuadro oficial…</div>; if (!bracketMatches.length) return <div className="detail-empty"><span className="empty-mark">◌</span><h3>El cuadro todavía no está disponible</h3><p>Los enfrentamientos aparecerán cuando el organizador publique la estructura.</p></div>; const participantCount = Number(competition?.modality === 'TEAM' ? game?.enrollment?.team : game?.enrollment?.individual) || 0; return <PublicEliminationBracket matches={bracketMatches} participantCount={participantCount} />; }
  if (rows === null) return <div className="participant-loading">Cargando clasificación…</div>;
  if (!rows.length) return <div className="detail-empty"><span className="empty-mark">◌</span><h3>La clasificación todavía no está disponible</h3><p>La tabla se mostrará cuando existan resultados oficiales publicados.</p></div>;
  return <div className="standings-table public-results-table"><div className="standings-head"><span>#</span><span>Competidor</span><span>PJ</span><span>PG</span><span>PE</span><span>PP</span><span>Dif.</span><span>PTS</span></div>{rows.map((row, index) => <div className="standing-row" key={row.competitorKey || row.name}><b>{row.position || index + 1}</b><strong>{row.name}{row.unresolvedTie ? ' · empate pendiente' : ''}</strong><span>{row.played}</span><span>{row.wins}</span><span>{row.draws ?? 0}</span><span>{row.losses}</span><span>{row.mapDifference > 0 ? `+${row.mapDifference}` : row.mapDifference}</span><b>{row.points}</b></div>)}</div>;
}

export function GroupStandings({ groups }) { return <div className="classification-groups">{groups.map((group) => <section className="classification-card" key={group.name}><div className="classification-card-head"><h3>{group.name}</h3><small>Clasifican los 2 primeros</small></div><Leaderboard rows={group.rows} /></section>)}</div>; }
export function Leaderboard({ rows }) { return <div className="standings-table public-results-table"><div className="standings-head"><span>#</span><span>Competidor</span><span>PJ</span><span>PG</span><span>PE</span><span>PP</span><span>PTS</span></div>{rows.map((row, index) => <div className={`standing-row ${row.qualified ? 'qualified' : ''}`} key={row.name}><b>{row.position || index + 1}</b><strong>{row.name}</strong><span>{row.played}</span><span>{row.wins}</span><span>{row.draws ?? 0}</span><span>{row.losses}</span><b>{row.points}</b></div>)}</div>; }
export function TournamentPodium({ champion, runnerUp, third }) { return <div className="tournament-podium"><div className="podium-place second"><span>2</span><strong>{runnerUp || 'Por definir'}</strong></div><div className="podium-place first"><span>♛</span><strong>{champion || 'Por definir'}</strong><small>Campeón</small></div><div className="podium-place third"><span>3</span><strong>{third || 'Por definir'}</strong></div></div>; }
export function TournamentResults({ finished = false, rows = [] }) { return <section className="classification-card"><div className="classification-card-head"><h3>Resultados finales</h3><small>{finished ? 'Torneo finalizado' : 'Posiciones pendientes'}</small></div><TournamentPodium champion={finished ? rows[0]?.name : null} runnerUp={finished ? rows[1]?.name : null} third={finished ? rows[2]?.name : null} /></section>; }
export function ClassificationLab() { return <div className="classification-lab"><span className="eyebrow">FORMATO DE PRUEBA</span><h2>Clasificaciones visuales</h2><GroupStandings groups={[{ name: 'Grupo A', rows: demoStandings }, { name: 'Grupo B', rows: demoStandings.map((row, index) => ({ ...row, name: ['Shadow', 'Ghost', 'Nova'][index] || row.name, qualified: index < 2 })) }]} /><TournamentResults finished rows={demoStandings} /><small className="demo-label">Datos ficticios exclusivamente para desarrollo local.</small></div>; }

export function MatchDemoPage() {
  const [view, setView] = useState('matches');
  const [scenario, setScenario] = useState('team-8');
  const [selectedMatch, setSelectedMatch] = useState(null);
  const bracketData = useMemo(() => createBracketScenario(scenario), [scenario]);
  return <section className="demo-page"><div className="demo-page-heading"><div><span className="eyebrow">DESARROLLO LOCAL</span><h1>Laboratorio de enfrentamientos</h1><p>Escenarios visuales aislados. No representan resultados reales.</p></div><a href="#home">Volver al sitio público</a></div><div className="demo-view-tabs"><button className={view === 'matches' ? 'selected' : ''} onClick={() => setView('matches')}>Partidas</button><button className={view === 'bracket' ? 'selected' : ''} onClick={() => setView('bracket')}>Bracket profesional</button><button className={view === 'groups' ? 'selected' : ''} onClick={() => setView('groups')}>Grupos</button><button className={view === 'battle' ? 'selected' : ''} onClick={() => setView('battle')}>Battle Royale</button></div>{view === 'matches' && <MatchesList matches={demoMatches} demo />}{view === 'bracket' && <div className="bracket-lab"><div className="bracket-lab-toolbar"><label htmlFor="bracket-scenario">Escenario de prueba</label><select id="bracket-scenario" value={scenario} onChange={(event) => { setScenario(event.target.value); setSelectedMatch(null); }}><option value="team-2">2 equipos</option><option value="team-4">4 equipos</option><option value="team-8">8 equipos</option><option value="team-16">16 equipos</option><option value="team-32">32 equipos</option><option value="odd-team">5 equipos con BYE</option><option value="individual-8">8 competidores individuales</option><option value="double-team">Doble eliminación · equipos</option><option value="double-individual">Doble eliminación · individual</option></select><span>{bracketData.label}</span></div><TournamentBracket data={bracketData} onMatchSelect={setSelectedMatch} />{selectedMatch && <div className="bracket-selection" role="status"><strong>Partida seleccionada</strong><span>#{selectedMatch.id} · Estado {selectedMatch.status === 4 ? 'Finalizada' : 'Pendiente'}</span></div>}<small className="demo-label">Datos ficticios exclusivamente para desarrollo local.</small></div>}{view === 'groups' && <GroupsView />}{view === 'battle' && <BattleRoyaleView />}</section>;
}
