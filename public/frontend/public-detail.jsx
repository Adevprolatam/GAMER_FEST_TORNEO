import React, { useEffect, useState } from 'react';
import { MatchesPanel, StandingsPanel } from './public-matches.jsx';

const modalityName = (value) => value === 'INDIVIDUAL' ? 'Individual' : value === 'TEAM' ? 'Grupal' : value || 'Por confirmar';
const statusLabel = { DRAFT: 'Pendiente de publicación', OPEN: 'Inscripciones abiertas', CHECK_IN: 'Control de asistencia', READY: 'Lista para comenzar', IN_PROGRESS: 'En vivo', PAUSED: 'Pausada', FINISHED: 'Finalizado', CANCELLED: 'Cancelado' };
const gameStatusLabel = { UNAVAILABLE: 'No disponible', REGISTRATION_OPEN: 'Inscripciones abiertas', REGISTRATION_CLOSED: 'Inscripciones cerradas', PREPARING: 'En preparación', ACTIVE: 'Competición activa' };
const formatLabel = { SINGLE_ELIMINATION: 'Eliminación directa', DOUBLE_ELIMINATION: 'Doble eliminación', GROUPS: 'Fase de grupos', GROUPS_AND_BRACKET: 'Grupos y eliminatoria', ROUND_ROBIN: 'Todos contra todos', POINTS_TABLE: 'Tabla de posiciones' };
const scoringLabel = { AGGREGATE_SCORE: 'Marcador acumulado', GAME_WINS: 'Partidas ganadas', ROUND_WINS: 'Rondas ganadas', MAP_WINS: 'Mapas ganados', DIRECT_RESULT: 'Resultado directo', TARGET_SCORE: 'Puntuación objetivo', BATTLE_ROYALE_POINTS: 'Puntos de Battle Royale', WIN_DRAW_LOSS: 'Victoria, empate y derrota' };
const initials = (value = '') => value.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'GF';
const readableEdition = (value) => value ? value.replace(/_/g, ' ') : 'Pendiente de publicación';
const readableDate = (value) => { if (!value) return 'Pendiente de publicación'; const date = new Date(value); return Number.isNaN(date.getTime()) ? 'Pendiente de publicación' : date.toLocaleDateString('es-EC', { day: 'numeric', month: 'short', year: 'numeric' }); };
const readableDateTime = (value) => { if (!value) return 'Pendiente de publicación'; const date = new Date(value); return Number.isNaN(date.getTime()) ? 'Pendiente de publicación' : date.toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' }); };

function Icon({ name }) {
  const paths = {
    info: 'M12 17v-5m0-4h.01M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z',
    users: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-3 4v1m7-9a4 4 0 1 0-4-4 4 4 0 0 0 0 8Zm6-3a3 3 0 1 0 0 6m2 6v-1a4 4 0 0 0-3-3',
    matches: 'M5 5h14v14H5zM8 12h8M12 8v8',
    ranking: 'M5 20V10m7 10V4m7 16v-7',
    share: 'M18 8a3 3 0 1 0-2.83-4A3 3 0 0 0 15 5l-6 3a3 3 0 1 0 0 8l6 3a3 3 0 1 0 .17-1M9 12l6-3',
    clock: 'M12 7v5l3 2m7-2a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
    calendar: 'M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1Z',
    location: 'M12 21s6-5.2 6-11a6 6 0 1 0-12 0c0 5.8 6 11 6 11Zm0-8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
    check: 'm5 12 4 4L19 6',
  };
  return <svg className="detail-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name] || paths.info} /></svg>;
}

function Avatar({ name, image, captain = false }) {
  return <span className={`person-avatar ${captain ? 'is-captain' : ''}`} aria-hidden="true">{image ? <img src={image} alt="" /> : initials(name)}</span>;
}

function EmptyState({ title, children }) {
  return <div className="detail-empty"><span className="empty-mark" aria-hidden="true">—</span><h3>{title}</h3><p>{children}</p></div>;
}

function ShareGame({ game }) {
  const [message, setMessage] = useState('');
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: `GamerFest · ${game.name}`, text: `Conoce la competencia de ${game.name}`, url });
      else { await navigator.clipboard.writeText(url); setMessage('Enlace copiado'); window.setTimeout(() => setMessage(''), 2200); }
    } catch { setMessage('No se pudo compartir'); window.setTimeout(() => setMessage(''), 2200); }
  };
  return <button className="share-button" onClick={share}><Icon name="share" />{message || 'Compartir'}</button>;
}

function CompetitionProgress({ competition }) {
  if (!competition || competition.status === 'CANCELLED') return null;
  const stageFor = { DRAFT: 0, OPEN: 0, CHECK_IN: 1, READY: 1, IN_PROGRESS: 2, PAUSED: 2, FINISHED: 4 };
  const stages = ['Inscripción', 'Preparación', 'Competición', 'Final', 'Finalizado'];
  const activeStage = stageFor[competition.status] ?? 0;
  const progressComplete = `${7 + (activeStage / (stages.length - 1)) * 86}%`;
  return <div className="tournament-progress"><div className="progress-heading"><div><h3>Progreso del torneo</h3><p>{competition.name} · {readableEdition(competition.edition).replace(/^GAMERFEST/i, 'GamerFest')}</p></div><span className={`competition-status ${competition.status === 'IN_PROGRESS' ? 'is-live' : ''}`}><i />{statusLabel[competition.status] || 'Estado pendiente'}</span></div><div className="progress-track" style={{ '--progress-complete': progressComplete }}>{stages.map((stage, index) => <div className={`progress-stage ${index <= activeStage ? 'complete' : ''} ${index === activeStage ? 'current' : ''}`} key={stage}><span>{index < activeStage ? <Icon name="check" /> : index + 1}</span><small>{stage}</small><em>{index < activeStage ? 'Completado' : index === activeStage ? 'Actual' : 'Pendiente'}</em></div>)}</div></div>;
}

function PublicJudge({ judge }) {
  if (!judge) return <strong className="public-judge-pending"><Icon name="clock" />Por confirmar</strong>;
  return <strong className="public-judge"><span className="public-judge-avatar">{judge.avatarUrl ? <img src={judge.avatarUrl} alt="" /> : initials(judge.name)}</span><span title={judge.name}>{judge.name}</span></strong>;
}

function Stats({ game, competition, count, teamMode }) {
  const unit = teamMode ? 'equipos' : 'jugadores';
  const unitLabel = teamMode ? 'Equipos inscritos' : 'Jugadores inscritos';
  const limit = competition?.maxParticipants ?? game.registration?.maxParticipants;
  const hasLimit = limit != null && Number(limit) > 0;
  const available = hasLimit ? Math.max(0, Number(limit) - Number(count || 0)) : null;
  const percentage = hasLimit ? Math.min(100, Math.round((Number(count || 0) / Number(limit)) * 100)) : 0;
  const deadline = competition?.registrationEndsAt || game.registration?.deadline;
  return <div className="detail-summary">
    <span className="detail-stat capacity-stat"><small>{unitLabel}</small><div className="stat-value-row"><strong>{count ?? 0}</strong><em>{hasLimit ? `/ ${limit}` : '/ —'}</em></div>{hasLimit ? <div className="capacity-progress" role="progressbar" aria-label={`${count} ${unit} inscritos de ${limit}`} aria-valuemin="0" aria-valuemax={limit} aria-valuenow={Math.min(Number(count || 0), Number(limit))}><i style={{ width: `${percentage}%` }} /></div> : <small className="stat-note">Cupo máximo por confirmar</small>}</span>
    <span className="detail-stat"><small>Cupos disponibles</small><strong>{available ?? '—'}</strong><em>{hasLimit ? `de ${limit} ${unit}` : 'Pendiente de publicación'}</em></span>
    <span className="detail-stat"><small>Juez responsable</small><PublicJudge judge={competition?.judge} /></span>
    <span className="detail-stat"><small>Fecha límite</small><strong>{readableDate(deadline)}</strong></span>
  </div>;
}

function TeamCard({ team, index }) {
  const members = team.members || [];
  const captainIncluded = team.captain && members.some((member) => member.toLocaleLowerCase() === team.captain.toLocaleLowerCase());
  const visibleMembers = captainIncluded ? members.filter((member) => member.toLocaleLowerCase() !== team.captain.toLocaleLowerCase()) : members;
  return <details className="public-team-card"><summary><span className="team-summary-main"><span className="participant-index">{String(index + 1).padStart(2, '0')}</span><Avatar name={team.name} /><span><strong>{team.name}</strong><small>{team.totalMembers ?? members.length} integrantes</small></span></span><span className="team-summary-side"><span className="expand-label">Ver integrantes</span></span></summary><div className="team-roster">{team.captain && <div className="roster-row captain-row"><Avatar name={team.captain} captain /><span><strong>{team.captain}</strong><small>Capitán</small></span></div>}{visibleMembers.map((member, memberIndex) => <div className="roster-row" key={`${member}-${memberIndex}`}><Avatar name={member} /><span><strong>{member}</strong></span></div>)}</div></details>;
}

function TeamList({ teams }) {
  if (!teams?.length) return <EmptyState title="Todavía no hay equipos publicados">Los equipos aparecerán cuando existan inscripciones verificadas y autorizadas para publicación.</EmptyState>;
  return <div className="public-team-list">{teams.map((team, index) => <TeamCard team={team} index={index} key={`${team.name}-${index}`} />)}</div>;
}

function ParticipantList({ participants, pagination, search, setSearch, page, setPage, loading }) {
  const totalPages = pagination?.totalPages || 0;
  const total = pagination?.total ?? participants?.length ?? 0;
  const offset = ((page || 1) - 1) * (pagination?.limit || 12);
  return <div className="public-participants"><div className="participant-toolbar"><div className="participant-total"><small>Participantes publicados</small><strong>{total}</strong></div><label><span className="sr-only">Buscar participante</span><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Buscar participante" /></label></div>{loading ? <div className="participant-loading">Cargando participantes…</div> : !participants?.length ? <EmptyState title="Todavía no hay participantes publicados">Cuando existan inscripciones verificadas y autorizadas, aparecerán aquí.</EmptyState> : <div className="public-participant-list">{participants.map((participant, index) => <div className="public-participant-row" key={`${participant.name}-${index}`}><span className="participant-index">{String(offset + index + 1).padStart(2, '0')}</span><Avatar name={participant.name} /><span><strong>{participant.name}</strong></span></div>)}</div>}{totalPages > 1 && <div className="pagination-controls"><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button><span>Página {page} de {totalPages}</span><button disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Siguiente</button></div>}</div>;
}

function DetailTabs({ active, onChange, teamMode, count }) {
  const tabs = [['info', 'Información', 'info'], ['participants', teamMode ? 'Equipos' : 'Participantes', 'users'], ['matches', 'Enfrentamientos', 'matches'], ['ranking', 'Clasificación', 'ranking']];
  return <div className="detail-tabs" role="tablist" aria-label="Secciones de la competición">{tabs.map(([key, label, icon]) => <button className={active === key ? 'selected' : ''} onClick={() => onChange(key)} role="tab" aria-selected={active === key} key={key}><Icon name={icon} />{label}{key === 'participants' && <span className="tab-count">{count ?? 0}</span>}</button>)}</div>;
}

function EventFacts({ game, competition }) {
  const deadline = competition?.registrationEndsAt || game.registration?.deadline;
  return <aside className="detail-info-aside"><div className="info-aside-heading"><span className="eyebrow">DATOS DEL EVENTO</span><h3>Información operativa</h3></div><dl className="event-facts"><div><dt><Icon name="calendar" />Edición</dt><dd>{readableEdition(competition?.edition)}</dd></div><div><dt><Icon name="calendar" />Fecha límite</dt><dd>{readableDate(deadline)}</dd></div><div><dt><Icon name="clock" />Horario</dt><dd>{readableDateTime(competition?.startsAt)}</dd></div><div><dt><Icon name="location" />Ubicación</dt><dd>Pendiente de publicación</dd></div></dl></aside>;
}

function InformationPanel({ game, competition, onCompetitionChange }) {
  const description = game.description || game.shortDescription;
  return <div className="detail-info-layout"><div className="detail-info-main"><section className="info-section"><span className="eyebrow">LA COMPETICIÓN</span><h2>Información de la competición</h2><p className={description ? '' : 'muted-detail'}>{description || 'Descripción pendiente de publicación.'}</p></section><section className="info-section"><span className="eyebrow">FORMATO</span><div className="info-detail-grid"><div><small>Modalidad</small><strong>{modalityName(competition?.modality || game.supportedModalities?.[0])}</strong></div><div><small>Formato</small><strong>{formatLabel[competition?.tournamentFormat] || 'Pendiente de publicación'}</strong></div><div><small>Sistema de puntuación</small><strong>{scoringLabel[competition?.scoringEngine] || scoringLabel[competition?.scoringSystem] || 'Pendiente de publicación'}</strong></div></div></section><section className="info-section"><span className="eyebrow">REGLAMENTO</span><p className={competition?.rules ? '' : 'muted-detail'}>{competition?.rules || 'Reglamento pendiente de publicación.'}</p></section>{game.competitions?.length > 1 && <div className="competition-selector"><label htmlFor="competition-select">Competición</label><select id="competition-select" value={competition?.id || ''} onChange={(event) => onCompetitionChange(event.target.value)}>{game.competitions.map((item) => <option value={item.id} key={item.id}>{item.name} · {statusLabel[item.status] || 'Estado pendiente'}</option>)}</select></div>}</div><EventFacts game={game} competition={competition} /></div>;
}

export function PublicGameDetail({ game, loading, error, onBack, onLoadParticipants }) {
  const [tab, setTab] = useState('info');
  const modalities = game?.supportedModalities || [];
  const [mode, setMode] = useState(modalities[0] || 'INDIVIDUAL');
  const [participantSearch, setParticipantSearch] = useState('');
  const [participantPage, setParticipantPage] = useState(1);
  const [participantData, setParticipantData] = useState({ data: [], pagination: { page: 1, limit: 12, total: 0, totalPages: 0 } });
  const [participantLoaded, setParticipantLoaded] = useState(false);
  const [participantLoading, setParticipantLoading] = useState(false);
  const [participantError, setParticipantError] = useState('');
  const [competitionId, setCompetitionId] = useState(game?.competitions?.[0]?.id || '');
  const [teamData, setTeamData] = useState(game?.teams || []);
  const [teamLoaded, setTeamLoaded] = useState(Boolean(game?.teams));
  useEffect(() => { setTab('info'); setMode(modalities[0] || 'INDIVIDUAL'); setParticipantSearch(''); setParticipantPage(1); setParticipantLoaded(false); setCompetitionId(game?.competitions?.[0]?.id || ''); setTeamData(game?.teams || []); setTeamLoaded(Boolean(game?.teams)); }, [game?.slug]);
  useEffect(() => { if (!game || !modalities.includes('INDIVIDUAL') || !onLoadParticipants) return undefined; let current = true; setParticipantLoading(true); setParticipantLoaded(false); setParticipantError(''); onLoadParticipants(game.slug, competitionId, participantPage, participantSearch).then((data) => { if (current) { setParticipantData(data); setParticipantLoaded(true); } }).catch((exception) => { if (current) setParticipantError(exception.message); }).finally(() => { if (current) setParticipantLoading(false); }); return () => { current = false; }; }, [game?.slug, competitionId, participantPage, participantSearch, modalities.includes('INDIVIDUAL')]);
  useEffect(() => { setParticipantPage(1); setParticipantLoaded(false); }, [competitionId]);
  useEffect(() => {
    if (!game || !modalities.includes('TEAM')) return undefined;
    let current = true;
    const apiBasePath = window.location.pathname.startsWith('/juegos') ? '/juegos' : '';
    const query = competitionId ? `?competitionId=${encodeURIComponent(competitionId)}` : '';
    setTeamLoaded(false);
    fetch(`${apiBasePath}/api/v1/public/games/${encodeURIComponent(game.slug)}/teams${query}`)
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('No se pudieron cargar los equipos')))
      .then((body) => { if (current) { const teams = body.data || []; game.teams = teams; setTeamData(teams); setTeamLoaded(true); } })
      .catch(() => { if (current) { game.teams = []; setTeamData([]); setTeamLoaded(true); } });
    return () => { current = false; };
  }, [game?.slug, competitionId, modalities.includes('TEAM')]);
  if (loading) return <section className="detail-loading"><div className="detail-skeleton" /><div className="detail-skeleton wide" /></section>;
  if (!game) return <section className="public-detail"><button className="back-link" onClick={onBack}>← Volver a juegos</button><EmptyState title="No pudimos cargar este juego">{error || 'Regresa al catálogo para seleccionar otra competición.'}</EmptyState></section>;
  const teamMode = mode === 'TEAM';
  const teamCount = teamLoaded ? teamData.length : (game.enrollment?.team ?? 0);
  const individualCount = participantLoaded ? participantData.pagination?.total ?? 0 : game.enrollment?.individual ?? 0;
  const count = teamMode ? teamCount : individualCount;
  const selectedCompetition = game.competitions?.find((competition) => competition.id === competitionId) || game.competitions?.[0] || null;
  const banner = game.media?.banner || null;
  const cover = game.media?.cover || null;
  const status = selectedCompetition ? statusLabel[selectedCompetition.status] || 'Estado pendiente' : 'Pendiente de publicación';
  const gameStatus = gameStatusLabel[game.publicStatus] || 'En preparación';
  const participantContent = participantError ? <EmptyState title="No pudimos cargar los participantes">Intenta nuevamente más tarde.</EmptyState> : <ParticipantList participants={participantData.data} pagination={participantData.pagination} search={participantSearch} setSearch={setParticipantSearch} page={participantPage} setPage={setParticipantPage} loading={participantLoading} />;
  return <section className="public-detail"><div className="detail-topbar"><button className="back-link" onClick={onBack}>← Volver a juegos</button></div><div className={`detail-hero ${banner ? 'has-banner' : 'no-banner'}`} style={banner ? { '--detail-image': `url("${banner}")` } : undefined}><div className="detail-cover">{cover ? <img src={cover} alt={`Portada de ${game.name}`} loading="eager" /> : <b>{initials(game.name)}</b>}</div><div className="detail-hero-copy"><span className="eyebrow">{game.category?.name || 'COMPETICIÓN'}</span><h1>{game.name}</h1>{selectedCompetition?.name && <p className="detail-competition-name">{selectedCompetition.name}</p>}{game.description && <p>{game.description}</p>}<div className="detail-badges">{modalities.map((item) => <span key={item}>{modalityName(item)}</span>)}</div></div><aside className="detail-hero-side"><div className="hero-status-heading"><span className="eyebrow">ESTADO DEL JUEGO</span><span className={`competition-status ${game.publicStatus === 'ACTIVE' ? 'is-live' : ''}`}><i />{gameStatus}</span></div><div className="hero-facts"><div><small>Competición seleccionada</small><strong>{status}</strong></div><div><small>Modalidad</small><strong>{modalityName(selectedCompetition?.modality || modalities[0])}</strong></div></div><ShareGame game={game} /></aside></div><Stats game={game} competition={selectedCompetition} count={count} teamMode={teamMode} /><DetailTabs active={tab} onChange={setTab} teamMode={teamMode} count={count} />{modalities.length > 1 && tab === 'participants' && <div className="mode-switch"><span>Ver modalidad</span><button className={mode === 'INDIVIDUAL' ? 'selected' : ''} onClick={() => setMode('INDIVIDUAL')}>Individual</button><button className={mode === 'TEAM' ? 'selected' : ''} onClick={() => setMode('TEAM')}>Grupal</button></div>}{tab === 'info' && <div className="detail-panel"><InformationPanel game={game} competition={selectedCompetition} onCompetitionChange={setCompetitionId} />{selectedCompetition && <CompetitionProgress competition={selectedCompetition} />}</div>}{tab === 'participants' && <div className="detail-panel"><div className="detail-panel-heading"><div><span className="eyebrow">REGISTRO PÚBLICO</span><h2>{teamMode ? 'Equipos inscritos' : 'Jugadores inscritos'}</h2></div><small>{count} {teamMode ? (count === 1 ? 'equipo' : 'equipos') : (count === 1 ? 'jugador' : 'jugadores')}</small></div>{teamMode ? <TeamList teams={teamData} /> : participantContent}</div>}{tab === 'matches' && <div className="detail-panel"><div className="detail-panel-heading"><div><span className="eyebrow">CALENDARIO OFICIAL</span><h2>Enfrentamientos</h2></div></div><MatchesPanel game={game} competition={selectedCompetition} /></div>}{tab === 'ranking' && <div className="detail-panel"><div className="detail-panel-heading"><div><span className="eyebrow">RESULTADOS OFICIALES</span><h2>Clasificación</h2></div></div><StandingsPanel game={game} competition={selectedCompetition} /></div>}</section>;
}
