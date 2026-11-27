import React, { useEffect, useMemo, useState } from 'react';
import { MatchesPanel, StandingsPanel } from './public-matches.jsx';

const modalityName = (value) => value === 'INDIVIDUAL' ? 'Individual' : value === 'TEAM' ? 'Grupal' : value;
const statusLabel = { OPEN: 'Inscripciones abiertas', IN_PROGRESS: 'En vivo', FINISHED: 'Finalizado', CANCELLED: 'Cancelado' };
const stageFor = { OPEN: 0, IN_PROGRESS: 2, FINISHED: 4 };
const initials = (value = '') => value.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'GF';

function Icon({ name }) {
  const paths = {
    info: 'M12 17v-5m0-4h.01M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z',
    users: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1m7-9a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6-3a3 3 0 0 1 0 6m2 6v-1a4 4 0 0 0-3-3',
    matches: 'M5 5h14v14H5zM8 12h8M12 8v8',
    ranking: 'M5 20V10m7 10V4m7 16v-7',
    share: 'M18 8a3 3 0 1 0-2.83-4A3 3 0 0 0 15 5l-6 3a3 3 0 1 0 0 8l6 3a3 3 0 1 0 .17-1M9 12l6-3',
    check: 'm5 12 4 4L19 6',
  };
  return <svg className="detail-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name] || paths.info} /></svg>;
}

function Avatar({ name, captain = false }) {
  return <span className={`person-avatar ${captain ? 'is-captain' : ''}`} aria-hidden="true">{initials(name)}</span>;
}

function EmptyState({ title, children }) {
  if (title.includes('clasificaci') && typeof window !== 'undefined' && window.__gamerfestCurrentGame) return <StandingsPanel game={window.__gamerfestCurrentGame} />;
  return <div className="detail-empty"><span className="empty-mark" aria-hidden="true">—</span><h3>{title}</h3><p>{children}</p></div>;
}

function ShareGame({ game }) {
  if (typeof window !== 'undefined') window.__gamerfestCurrentGame = game;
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
  if (!competition) return null;
  if (competition.status === 'CANCELLED') return <div className="competition-cancelled">Esta competencia fue cancelada.</div>;
  const activeStage = stageFor[competition.status];
  const stages = ['Inscripción', 'Preparación', 'Competición', 'Final', 'Finalizado'];
  return <div className="tournament-progress"><div className="progress-heading"><div><span className="eyebrow">PROGRESO COMPETITIVO</span><h3>{competition.name}</h3></div><span className={`competition-status ${competition.status === 'IN_PROGRESS' ? 'is-live' : ''}`}>{statusLabel[competition.status] || competition.status}</span></div><div className="progress-track">{stages.map((stage, index) => <div className={`progress-stage ${index <= activeStage ? 'complete' : ''} ${index === activeStage ? 'current' : ''}`} key={stage}><span>{index < activeStage ? <Icon name="check" /> : index + 1}</span><small>{stage}</small></div>)}</div></div>;
}

function TeamCard({ team }) {
  const members = team.members || [];
  const captainIncluded = team.captain && members.some((member) => member.toLocaleLowerCase() === team.captain.toLocaleLowerCase());
  const visibleMembers = captainIncluded ? members.filter((member) => member.toLocaleLowerCase() !== team.captain.toLocaleLowerCase()) : members;
  return <details className="public-team-card"><summary><span className="team-summary-main"><Avatar name={team.name} /><span><strong>{team.name}</strong><small>{team.totalMembers ?? members.length} integrantes</small></span></span><span className="team-summary-side"><span className="expand-label">Ver alineación</span></span></summary><div className="team-roster">{team.captain && <div className="roster-row captain-row"><Avatar name={team.captain} captain /><span><strong>{team.captain}</strong><small>Capitán</small></span></div>}{visibleMembers.map((member, index) => <div className="roster-row" key={`${member}-${index}`}><Avatar name={member} /><span><strong>{member}</strong></span></div>)}</div></details>;
}

function TeamList({ teams }) {
  if (!teams?.length) return <EmptyState title="Este juego todavía no tiene equipos publicados">Los equipos aparecerán cuando existan inscripciones verificadas y autorizadas para publicación.</EmptyState>;
  return <div className="public-team-list">{teams.map((team, index) => <TeamCard team={team} key={`${team.name}-${index}`} />)}</div>;
}

function ParticipantList({ participants, pagination, search, setSearch, page, setPage, loading }) {
  const totalPages = pagination?.totalPages || 0;
  return <div className="public-participants"><div className="participant-toolbar"><label><span className="sr-only">Buscar participante</span><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Buscar participante" /></label>{pagination && <small>{pagination.total} participantes</small>}</div>{loading ? <div className="participant-loading">Cargando participantes...</div> : !participants?.length ? <EmptyState title="Este juego todavía no tiene participantes publicados">Cuando existan inscripciones verificadas y autorizadas, aparecerán aquí.</EmptyState> : <div className="public-participant-list">{participants.map((participant, index) => <div className="public-participant-row" key={`${participant.name}-${index}`}><Avatar name={participant.name} /><span><strong>{participant.name}</strong></span></div>)}</div>}{totalPages > 1 && <div className="pagination-controls"><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button><span>Página {page} de {totalPages}</span><button disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Siguiente</button></div>}</div>;
}

function DetailTabs({ active, onChange, teamMode, count }) {
  const tabs = [['info', 'Información', 'info'], ['participants', teamMode ? 'Equipos' : 'Participantes', 'users'], ['matches', 'Enfrentamientos', 'matches'], ['ranking', 'Clasificación', 'ranking']];
  return <div className="detail-tabs" role="tablist" aria-label="Secciones del juego">{tabs.map(([key, label, icon]) => <button className={active === key ? 'selected' : ''} onClick={() => onChange(key)} role="tab" aria-selected={active === key} key={key}><Icon name={icon} />{label}{key === 'participants' && <span className="tab-count">{count ?? 0}</span>}</button>)}</div>;
}

function Stats({ game, teamMode }) {
  const count = teamMode ? game.enrollment?.team : game.enrollment?.individual;
  const unit = teamMode ? 'equipos inscritos' : 'jugadores inscritos';
  const hasCapacity = game.registration?.maxParticipants != null;
  return <div className="detail-summary"><span><small>{unit}</small><strong>{count ?? 0}</strong></span><span><small>{hasCapacity ? `Cupo máximo · ${teamMode ? 'equipos' : 'jugadores'}` : 'Cupo máximo'}</small><strong>{hasCapacity ? game.registration.maxParticipants : '—'}</strong></span><span><small>Inscripción</small><strong>{game.registration?.cost != null ? `$${game.registration.cost}` : 'Consultar'}</strong></span><span><small>Fecha límite</small><strong>{game.registration?.deadline ? new Date(game.registration.deadline).toLocaleDateString('es-EC') : '—'}</strong></span></div>;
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
  useEffect(() => { setTab('info'); setMode(modalities[0] || 'INDIVIDUAL'); setParticipantSearch(''); setParticipantPage(1); setParticipantLoaded(false); setCompetitionId(game?.competitions?.[0]?.id || ''); }, [game?.slug]);
  useEffect(() => { if (!game || !modalities.includes('INDIVIDUAL') || !onLoadParticipants) return undefined; let current = true; setParticipantLoading(true); setParticipantLoaded(false); setParticipantError(''); onLoadParticipants(game.slug, participantPage, participantSearch).then((data) => { if (current) { setParticipantData(data); setParticipantLoaded(true); } }).catch((exception) => { if (current) setParticipantError(exception.message); }).finally(() => { if (current) setParticipantLoading(false); }); return () => { current = false; }; }, [game?.slug, participantPage, participantSearch, modalities.includes('INDIVIDUAL')]);
  if (loading) return <section className="detail-loading"><div className="detail-skeleton" /><div className="detail-skeleton wide" /></section>;
  if (!game) return <section className="public-detail"><button className="back-link" onClick={onBack}>← Volver a juegos</button><EmptyState title="No pudimos cargar este juego">{error || 'Regresa al catálogo para seleccionar otra competencia.'}</EmptyState></section>;
  const teamMode = mode === 'TEAM';
  const teamCount = game.teams?.length ?? game.enrollment?.team ?? 0;
  const individualCount = participantLoaded ? participantData.pagination?.total ?? 0 : game.enrollment?.individual ?? 0;
  const count = teamMode ? teamCount : individualCount;
  const selectedCompetition = game.competitions?.find((competition) => competition.id === competitionId) || game.competitions?.[0] || null;
  const banner = game.media?.banner || null;
  const cover = game.media?.cover || null;
  const participantContent = participantError ? <EmptyState title="No pudimos cargar los participantes">Intenta nuevamente más tarde.</EmptyState> : <ParticipantList participants={participantData.data} pagination={participantData.pagination} search={participantSearch} setSearch={setParticipantSearch} page={participantPage} setPage={setParticipantPage} loading={participantLoading} />;
  return <section className="public-detail"><div className="detail-topbar"><button className="back-link" onClick={onBack}>← Volver a juegos</button><ShareGame game={game} /></div><div className={`detail-hero ${banner ? 'has-banner' : 'no-banner'}`} style={banner ? { '--detail-image': `url("${banner}")` } : undefined}><div className="detail-cover">{cover ? <img src={cover} alt={`Portada de ${game.name}`} loading="eager" /> : <b>{initials(game.name)}</b>}</div><div className="detail-hero-copy"><span className="eyebrow">{game.category?.name || 'COMPETENCIA'}</span><h1>{game.name}</h1>{game.description && <p>{game.description}</p>}<div className="detail-badges">{modalities.map((item) => <span key={item}>{modalityName(item)}</span>)}{selectedCompetition && <span className={selectedCompetition.status === 'IN_PROGRESS' ? 'live-badge' : ''}>{statusLabel[selectedCompetition.status] || selectedCompetition.status}</span>}</div></div></div><Stats game={game} teamMode={teamMode} /><DetailTabs active={tab} onChange={setTab} teamMode={teamMode} count={count} />{modalities.length > 1 && tab === 'participants' && <div className="mode-switch"><span>Ver modalidad</span><button className={mode === 'INDIVIDUAL' ? 'selected' : ''} onClick={() => setMode('INDIVIDUAL')}>Individual</button><button className={mode === 'TEAM' ? 'selected' : ''} onClick={() => setMode('TEAM')}>Grupal</button></div>}{tab === 'info' && <div className="detail-panel"><h2>Información de la competencia</h2>{game.description ? <p>{game.description}</p> : <p className="muted-detail">El organizador todavía no ha publicado una descripción para este juego.</p>}<div className="info-grid"><div><small>Modalidad</small><strong>{modalities.map(modalityName).join(' / ') || 'Por confirmar'}</strong></div><div><small>Estado</small><strong>{selectedCompetition ? statusLabel[selectedCompetition.status] || selectedCompetition.status : 'Torneo pendiente de configuración'}</strong></div><div><small>Inscripción</small><strong>{game.registration?.cost != null ? `$${game.registration.cost}` : 'No publicada'}</strong></div></div>{game.competitions?.length > 0 && <div className="competition-selector"><label htmlFor="competition-select">Competencia</label><select id="competition-select" value={competitionId} onChange={(event) => setCompetitionId(event.target.value)}>{game.competitions.map((competition) => <option value={competition.id} key={competition.id}>{competition.name} · {statusLabel[competition.status] || competition.status}</option>)}</select><CompetitionProgress competition={selectedCompetition} /></div>}</div>}{tab === 'participants' && <div className="detail-panel"><h2>{teamMode ? 'Equipos inscritos' : 'Jugadores inscritos'}</h2>{teamMode ? <TeamList teams={game.teams} /> : participantContent}</div>}{tab === 'matches' && <div className="detail-panel"><MatchesPanel game={game} /></div>}{tab === 'ranking' && <div className="detail-panel"><EmptyState title="La clasificación todavía no está disponible">La tabla se mostrará cuando existan resultados oficiales publicados.</EmptyState></div>}</section>;
}
