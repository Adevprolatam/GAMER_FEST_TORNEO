import React, { useEffect, useMemo, useRef, useState } from 'react';

const modalityName = (value) => value === 'INDIVIDUAL' ? 'Individual' : value === 'TEAM' ? 'Grupal' : value;

const gameImage = (game, preferred = 'cover') => game?.media?.[preferred] || game?.media?.banner || game?.media?.cover || null;

const competitionStatus = (competitions = []) => {
  const priority = { IN_PROGRESS: 0, OPEN: 1, CHECK_IN: 1, READY: 1, PAUSED: 1, FINISHED: 2, CANCELLED: 3 };
  return [...competitions].sort((a, b) => (priority[a.status] ?? 9) - (priority[b.status] ?? 9))[0] ?? null;
};

const statusLabel = { OPEN: 'Inscripciones abiertas', IN_PROGRESS: 'En vivo', FINISHED: 'Finalizado', CANCELLED: 'Cancelado' };
const gameStatusLabel = { UNAVAILABLE: 'No disponible', REGISTRATION_OPEN: 'Inscripciones abiertas', REGISTRATION_CLOSED: 'Inscripciones cerradas', PREPARING: 'En preparación', ACTIVE: 'Competición activa' };
const HOODIE_PRICE = '$5';
const pluralize = (count, singular, plural = `${singular}s`) => `${count} ${count === 1 ? singular : plural}`;
const capacityState = (count, limit) => { if (limit == null || limit <= 0) return null; const ratio = count / limit; return ratio >= 1 ? 'Cupo lleno' : ratio >= 0.8 ? 'Casi lleno' : 'Inscripciones abiertas'; };

function CategoryIcon({ slug }) {
  const paths = { all: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', shooter: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 5v8m-4-4h8', 'battle-royale': 'm12 3 8 9-8 9-8-9 8-9Z', peleas: 'M6 5h5v5H6zM13 14h5v5h-5zM11 10l2 4', deportes: 'M5 5h14v14H5zM8 12h8M12 8v8', estrategia: 'M5 5h14v14H5zM9 9h6v6H9z', cartas: 'M7 5h10v14H7zM5 8h10v11H5z' };
  return <svg className="category-icon" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[slug] || paths.all} /></svg>;
}

function EmptyState({ title, children }) {
  return <div className="empty-state"><span className="empty-mark" aria-hidden="true">—</span><h3>{title}</h3><p>{children}</p></div>;
}

export function LoadingSkeleton() {
  return <div className="game-grid" aria-label="Cargando juegos">{[1, 2, 3, 4].map((item) => <div className="game-skeleton" key={item}><span /><div><i /><i /><i /></div></div>)}</div>;
}

export function PublicNavbar({ active, onNavigate, onInternalAccess }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = (destination) => { setMenuOpen(false); onNavigate(destination); };
  return <header className={`public-navbar ${menuOpen ? 'menu-open' : ''}`}>
    <button className={`menu-toggle ${menuOpen ? 'is-open' : ''}`} onClick={() => setMenuOpen((value) => !value)} aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={menuOpen}><span /><span /><span /></button>
    <button className="public-brand" onClick={() => onNavigate('home')} aria-label="Ir al inicio de GamerFest">
      <img className="brand-logo" src="/assets/gamerfest-logo.jpg" alt="GamerFest ESPE 2026" />
    </button>
    <nav className="public-nav" aria-label="Navegación pública">
      <button className={active === 'home' ? 'active' : ''} onClick={() => onNavigate('home')}>Inicio</button>
      <button className={active === 'games' || active === 'detail' ? 'active' : ''} onClick={() => onNavigate('games')}>Juegos</button>
      <button className="nav-disabled" aria-disabled="true" title="Resultados disponibles próximamente">Resultados</button>
      <button className="mobile-login" onClick={() => { setMenuOpen(false); onInternalAccess(); }}>Iniciar sesión</button>
    </nav>
    <button className="internal-access" onClick={onInternalAccess}>Iniciar sesión</button>
  </header>;
}

export function PublicFooter({ onNavigate, onInternalAccess }) {
  return <footer className="site-footer"><div className="footer-container"><div className="footer-main"><div className="footer-brand"><div className="footer-logos"><img src="/assets/gamerfest-logo.jpg" alt="GamerFest ESPE 2026" /><img className="espe-logo" src="/assets/logo-espe.png" alt="Universidad de las Fuerzas Armadas ESPE" /></div><strong>GAMERFEST</strong><span>La competencia empieza aquí.</span></div><nav className="footer-navigation" aria-label="Enlaces del pie de página"><strong>NAVEGACIÓN</strong><button onClick={() => onNavigate('home')}>Inicio</button><button onClick={() => onNavigate('games')}>Juegos</button><button onClick={onInternalAccess}>Acceso administrativo</button></nav><div className="footer-event"><strong>GAMERFEST 2026</strong><span>ESPE · Ecuador</span></div></div><div className="footer-bottom"><span>© 2026 GamerFest. Todos los derechos reservados.</span><span>Competencia, comunidad y gaming.</span></div></div></footer>;
}

export function PublicLayout({ active, onNavigate, onInternalAccess, children }) {
  return <div className="public-shell"><PublicNavbar active={active} onNavigate={onNavigate} onInternalAccess={onInternalAccess} /><main className="public-main"><EventBreadcrumb />{children}</main><PublicFooter onNavigate={onNavigate} onInternalAccess={onInternalAccess} /></div>;
}

export function HeroCarousel({ games, onExplore, onOpenGame }) {
  const AUTOPLAY_MS = 6000;
  const SWIPE_THRESHOLD = 45;
  const [apiBanners, setApiBanners] = useState(null);
  const [current, setCurrent] = useState(0);
  const [interacting, setInteracting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const resumeTimerRef = useRef(null);
  const touchStartRef = useRef(null);
  const suppressClickRef = useRef(false);

  useEffect(() => { let active = true; fetch('/api/v1/banners/hero/active').then((response) => response.ok ? response.json() : Promise.reject(new Error('No se pudieron cargar los banners'))).then((body) => { if (active && Array.isArray(body.data)) setApiBanners(body.data); }).catch(() => { if (active) setApiBanners([]); }); return () => { active = false; }; }, []);
  const gameSlides = games.filter((game) => game.media?.banner || game.media?.cover).slice(0, 4).map((game) => ({ id: game.id, image: game.media.banner || game.media.cover, subtitle: game.category?.name || 'COMPETENCIA GAMERFEST', title: game.name, text: `${game.category?.name || 'Competencia'} · ${(game.supportedModalities || []).map(modalityName).join(' / ') || 'Modalidad por confirmar'}`, buttonText: 'Ver competencia', slug: game.slug }));
  const slides = apiBanners?.map((banner) => ({ ...banner, id: String(banner._id), image: banner.image, title: banner.title?.replace(/^#\s*/, ''), text: banner.title?.toLowerCase().includes('hoodie') ? `Diseño geométrico exclusivo. Reserva el tuyo hoy por solo ${HOODIE_PRICE} y asegura tu talla antes de que se agote la preventa.` : banner.description, slug: banner.href?.startsWith('#game/') ? banner.href.slice(6) : null })) || gameSlides;
  const bannerSlides = slides.length ? slides : [{ institutional: true, id: 'gamerfest-default', name: 'GAMERFEST 2026', title: 'El juego comienza aquí.', text: 'Descubre las competiciones, conoce a los participantes y sigue cada enfrentamiento.', buttonText: 'Explorar juegos' }];

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotion = () => setReducedMotion(query.matches);
    const updateVisibility = () => setPageVisible(!document.hidden);
    updateMotion(); updateVisibility(); query.addEventListener?.('change', updateMotion); document.addEventListener('visibilitychange', updateVisibility);
    return () => { query.removeEventListener?.('change', updateMotion); document.removeEventListener('visibilitychange', updateVisibility); };
  }, []);
  useEffect(() => { setCurrent((value) => Math.min(value, Math.max(0, bannerSlides.length - 1))); }, [bannerSlides.length]);
  useEffect(() => { if (interacting || reducedMotion || !pageVisible || bannerSlides.length < 2) return undefined; const timer = window.setInterval(() => setCurrent((value) => (value + 1) % bannerSlides.length), AUTOPLAY_MS); return () => window.clearInterval(timer); }, [AUTOPLAY_MS, bannerSlides.length, interacting, pageVisible, reducedMotion]);
  useEffect(() => () => { if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current); }, []);

  const resumeAfterInteraction = () => { setInteracting(true); if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current); resumeTimerRef.current = window.setTimeout(() => setInteracting(false), 1400); };
  const goTo = (index) => { setCurrent((index + bannerSlides.length) % bannerSlides.length); resumeAfterInteraction(); };
  const changeBy = (offset) => goTo(current + offset);
  const handleTouchStart = (event) => { if (event.touches.length === 1) { touchStartRef.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; resumeAfterInteraction(); } };
  const handleTouchEnd = (event) => { if (!touchStartRef.current || event.changedTouches.length !== 1) return; const touch = event.changedTouches[0]; const deltaX = touch.clientX - touchStartRef.current.x; const deltaY = touch.clientY - touchStartRef.current.y; touchStartRef.current = null; if (Math.abs(deltaX) < SWIPE_THRESHOLD || Math.abs(deltaX) <= Math.abs(deltaY)) return; suppressClickRef.current = true; changeBy(deltaX < 0 ? 1 : -1); window.setTimeout(() => { suppressClickRef.current = false; }, 450); };
  const handleClickCapture = (event) => { if (suppressClickRef.current) { event.preventDefault(); event.stopPropagation(); suppressClickRef.current = false; } };
  const slide = bannerSlides[current] || bannerSlides[0];
  const image = slide.image || null;
  const heroClass = `public-hero group ${slide.institutional ? 'institutional' : ''} ${interacting || reducedMotion || !pageVisible ? 'hero-paused' : ''}`;
  return <section key={slide.id} className={heroClass} style={image ? { '--hero-image': `url("${image}")` } : undefined} aria-roledescription="carousel" aria-label="Banners destacados de GamerFest" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd} onClickCapture={handleClickCapture}>
    <div className="hero-content"><span className="eyebrow">{slide.subtitle || slide.name}</span><h1>{slide.title}</h1><p>{slide.text}</p><button className="button-primary" onClick={() => { if (slide.institutional) onExplore(); else if (slide.slug) onOpenGame(slide.slug); else if (slide.href) window.location.href = slide.href; }}>{slide.buttonText} <span aria-hidden="true">→</span></button></div>
    <div className="hero-indicators">{bannerSlides.map((item, index) => <button className={index === current ? 'selected' : ''} onClick={() => goTo(index)} aria-label={`Mostrar slide ${index + 1}`} key={`indicator-${item.id}`}><span>{String(index + 1).padStart(2, '0')}</span><i><b /></i></button>)}</div><div className="hero-side" aria-hidden="true"><span>GF</span><small>2026</small></div>
    {bannerSlides.length > 1 && <div className="hero-controls"><button onClick={() => changeBy(-1)} aria-label="Slide anterior">←</button>{bannerSlides.map((item, index) => <button className={index === current ? 'selected' : ''} onClick={() => goTo(index)} aria-label={`Mostrar slide ${index + 1}`} key={item.id}>{String(index + 1).padStart(2, '0')}</button>)}<button onClick={() => { setInteracting((value) => !value); if (resumeTimerRef.current) window.clearTimeout(resumeTimerRef.current); }} aria-label={interacting ? 'Reanudar carrusel' : 'Pausar carrusel'}>{interacting ? '▶' : 'Ⅱ'}</button><button onClick={() => changeBy(1)} aria-label="Slide siguiente">→</button></div>}
  </section>;
}

export function GameCard({ game, onOpen }) {
  const image = gameImage(game);
  const modalities = (game.supportedModalities || []).map(modalityName);
  const isTeam = game.supportedModalities?.length === 1 && game.supportedModalities[0] === 'TEAM';
  const enrollmentCount = isTeam ? game.enrollment?.team : game.enrollment?.individual;
  const enrollmentUnit = isTeam ? (enrollmentCount === 1 ? 'equipo' : 'equipos') : (enrollmentCount === 1 ? 'jugador' : 'jugadores');
  const limit = game.registration?.maxParticipants;
  const progress = limit ? Math.min(100, (enrollmentCount / limit) * 100) : 0;
  const state = capacityState(enrollmentCount, limit);
  const competition = competitionStatus(game.competitions);
  const gameStatus = gameStatusLabel[game.publicStatus] || (competition ? statusLabel[competition.status] : 'En preparación');
  return <button className="public-game-card" onClick={() => onOpen(game.slug)} aria-label={`Ver detalles de ${game.name}`}>
    <span className="game-art">{image ? <img src={image} alt={`Póster de ${game.name}`} loading="lazy" /> : <b>{(game.name || 'GF').slice(0, 2).toUpperCase()}</b>}<span className="game-art-label">{game.category?.name || 'Competencia'}</span></span>
    <span className="game-card-content"><span className="game-card-title">{game.name}</span><span className="game-card-meta">{game.category?.name || 'Categoría por confirmar'} · {modalities.join(' / ') || 'Modalidad por confirmar'}</span><span className="game-card-facts"><span>{enrollmentCount ?? 0} {enrollmentUnit}</span>{game.registration?.maxParticipants != null && <span>Cupo: {game.registration.maxParticipants} {enrollmentUnit}</span>}</span><span className={`competition-status ${game.publicStatus === 'ACTIVE' ? 'is-live' : ''}`}>{gameStatus}{game.competitions.length > 1 && <small> · {game.competitions.length} competencias</small>}</span><span className="game-card-link" aria-hidden="true">→</span></span>
  </button>;
}

export function GameFilters({ categories, query, setQuery, category, setCategory, modality, setModality }) {
  return <div className="game-filters"><label className="search-field"><span className="sr-only">Buscar juego</span><span aria-hidden="true">⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar juego" /></label><div className="category-chips" role="group" aria-label="Filtrar por categoría"><button className={category === 'all' ? 'selected' : ''} onClick={() => setCategory('all')}><CategoryIcon slug="all" />Todos</button>{categories.map((item) => <button className={category === item.slug ? 'selected' : ''} onClick={() => setCategory(item.slug)} key={item.slug}><CategoryIcon slug={item.slug} />{item.name}</button>)}</div><div className="modality-filter" role="group" aria-label="Filtrar por modalidad"><button className={modality === 'all' ? 'selected' : ''} onClick={() => setModality('all')}>Todos</button><button className={modality === 'INDIVIDUAL' ? 'selected' : ''} onClick={() => setModality('INDIVIDUAL')}>Individual</button><button className={modality === 'TEAM' ? 'selected' : ''} onClick={() => setModality('TEAM')}>Grupal</button></div></div>;
}

export function PublicCatalog({ games, categories, loading, error, onOpen }) {
  const [query, setQuery] = useState(''); const [category, setCategory] = useState('all'); const [modality, setModality] = useState('all');
  const availableCategories = categories?.length ? categories : [...new Map(games.map((game) => [game.category?.slug, game.category]).filter(([slug, value]) => slug && value)).values()];
  const filtered = useMemo(() => games.filter((game) => game.name?.toLowerCase().includes(query.toLowerCase().trim())).filter((game) => category === 'all' || game.category?.slug === category).filter((game) => modality === 'all' || game.supportedModalities?.includes(modality)).sort((a, b) => (competitionStatus(a.competitions)?.status === 'IN_PROGRESS' ? 0 : 1) - (competitionStatus(b.competitions)?.status === 'IN_PROGRESS' ? 0 : 1)), [games, query, category, modality]);
  return <section className="catalog-section" id="public-games"><div className="catalog-heading"><div><span className="eyebrow">CATÁLOGO PÚBLICO</span><h2>Elige tu competencia</h2><p>{loading ? 'Cargando catálogo...' : `${filtered.length} ${filtered.length === 1 ? 'juego disponible' : 'juegos disponibles'}`}</p></div></div>{!loading && !error && <GameFilters categories={availableCategories} query={query} setQuery={setQuery} category={category} setCategory={setCategory} modality={modality} setModality={setModality} />}{loading && <LoadingSkeleton />}{error && <EmptyState title="No pudimos cargar el catálogo">{error}</EmptyState>}{!loading && !error && filtered.length > 0 && <div className="game-grid">{filtered.map((game) => <GameCard game={game} onOpen={onOpen} key={game.id} />)}</div>}{!loading && !error && filtered.length === 0 && <EmptyState title="No encontramos ese juego">Prueba con otro nombre, categoría o modalidad.</EmptyState>}</section>;
}

function EventBreadcrumb() { const [messages, setMessages] = useState([]); const [current, setCurrent] = useState(0); useEffect(() => { fetch('/api/v1/public/promo-banner/active').then((response) => response.ok ? response.json() : Promise.reject()).then((body) => setMessages(Array.isArray(body.data) ? body.data : [])).catch(() => setMessages([])); }, []); useEffect(() => { if (messages.length < 2) return undefined; const timer = window.setInterval(() => setCurrent((value) => (value + 1) % messages.length), 3000); return () => window.clearInterval(timer); }, [messages.length]); useEffect(() => { if (current >= messages.length) setCurrent(0); }, [current, messages.length]); if (!messages.length) return null; const message = messages[current]; return <nav className="event-breadcrumb" aria-label="Anuncios del evento"><div className="event-messages"><strong key={message._id}>{message.text}</strong></div></nav>; }
export function PublicHome({ games, categories, loading, error, onOpen, onExplore }) {
  return <><HeroCarousel games={games} onExplore={onExplore} onOpenGame={onOpen} /><PublicCatalog games={games} categories={categories} loading={loading} error={error} onOpen={onOpen} /><section className="public-sponsors"><span className="eyebrow">ALIADOS DEL EVENTO</span><h2>La competencia también se juega en equipo.</h2><p>Próximamente conocerás a las marcas que hacen posible GamerFest.</p><div className="sponsor-placeholders"><span>PARTNER</span><span>PARTNER</span><span>PARTNER</span><span>PARTNER</span></div></section></>;
}

function ParticipantList({ participants }) {
  if (!participants?.length) return <EmptyState title="Aún no hay participantes publicados">Cuando existan inscripciones verificadas y autorizadas, aparecerán aquí.</EmptyState>;
  return <div className="participant-list">{participants.map((participant, index) => <div className="participant-row" key={`${participant.name}-${index}`}><span className="participant-index">{String(index + 1).padStart(2, '0')}</span><strong>{participant.name}</strong><span className="verified-status">Habilitado</span></div>)}</div>;
}

function TeamList({ teams }) {
  if (!teams?.length) return <EmptyState title="Los equipos estarán disponibles próximamente">La API pública actual todavía no expone el detalle de equipos para este juego.</EmptyState>;
  return <div className="team-list">{teams.map((team) => <details className="team-card" key={team.id || team.name}><summary><span><strong>{team.name}</strong><small>{team.totalMembers || team.members?.length || 0} integrantes</small></span><span>Ver integrantes</span></summary><div className="team-members">{(team.members || []).map((member, index) => <span key={`${member}-${index}`}>{typeof member === 'string' ? member : member.name}</span>)}</div></details>)}</div>;
}

function CompetitionStatus({ competition }) {
  return <div className="competition-row"><div><strong>{competition.name}</strong><small>{modalityName(competition.modality)} · {competition.scoringSystem}</small></div><span className={`competition-status ${competition.status === 'IN_PROGRESS' ? 'is-live' : ''}`}>{statusLabel[competition.status] || competition.status}</span></div>;
}

function DetailTabs({ active, onChange, teamMode }) {
  return <div className="detail-tabs" role="tablist" aria-label="Información del juego"><button className={active === 'info' ? 'selected' : ''} onClick={() => onChange('info')} role="tab" aria-selected={active === 'info'}>Información</button><button className={active === 'participants' ? 'selected' : ''} onClick={() => onChange('participants')} role="tab" aria-selected={active === 'participants'}>{teamMode ? 'Equipos' : 'Participantes'}</button><button className={active === 'matches' ? 'selected' : ''} onClick={() => onChange('matches')} role="tab" aria-selected={active === 'matches'}>Enfrentamientos</button><button className={active === 'ranking' ? 'selected' : ''} onClick={() => onChange('ranking')} role="tab" aria-selected={active === 'ranking'}>Clasificación</button></div>;
}

export function PublicGameDetail({ game, loading, error, onBack }) {
  const [tab, setTab] = useState('info'); const modalities = game?.supportedModalities || []; const [mode, setMode] = useState(modalities[0] || 'INDIVIDUAL');
  useEffect(() => { setTab('info'); setMode(modalities[0] || 'INDIVIDUAL'); }, [game?.slug]);
  if (loading) return <section className="detail-loading"><div className="detail-skeleton" /><div className="detail-skeleton wide" /></section>;
  if (!game) return <section className="public-detail"><button className="back-link" onClick={onBack}>← Volver a juegos</button><EmptyState title="No pudimos cargar este juego">{error || 'Regresa al catálogo para seleccionar otra competencia.'}</EmptyState></section>;
  const teamMode = mode === 'TEAM'; const image = gameImage(game, 'banner');
  return <section className="public-detail"><button className="back-link" onClick={onBack}>← Volver a juegos</button><div className="detail-hero" style={image ? { '--detail-image': `url("${image}")` } : undefined}><div className="detail-cover" style={gameImage(game) ? { backgroundImage: `url("${gameImage(game)}")` } : undefined}>{!gameImage(game) && <b>{game.name.slice(0, 2).toUpperCase()}</b>}</div><div><span className="eyebrow">{game.category?.name || 'COMPETENCIA'}</span><h1>{game.name}</h1><p>{game.description || 'Consulta la información pública, los participantes habilitados y el estado de esta competencia.'}</p><div className="detail-badges">{modalities.map((item) => <span key={item}>{modalityName(item)}</span>)}</div></div></div><div className="detail-summary"><span><small>Participantes publicados</small><strong>{game.participants?.count ?? 0}</strong></span><span><small>Cupo máximo</small><strong>{game.registration?.maxParticipants ?? '—'}</strong></span><span><small>Inscripción</small><strong>{game.registration?.cost ? `$${game.registration.cost}` : 'Consultar'}</strong></span></div><DetailTabs active={tab} onChange={setTab} teamMode={teamMode} />{modalities.length > 1 && tab === 'participants' && <div className="mode-switch"><span>Mostrar modalidad</span><button className={mode === 'INDIVIDUAL' ? 'selected' : ''} onClick={() => setMode('INDIVIDUAL')}>Individual</button><button className={mode === 'TEAM' ? 'selected' : ''} onClick={() => setMode('TEAM')}>Grupal</button></div>}{tab === 'info' && <div className="detail-panel"><h2>Sobre esta competencia</h2><p>{game.description || 'La información detallada de esta competencia se publicará aquí. Revisa sus modalidades, cupos y estado de inscripción.'}</p><div className="info-grid"><div><small>Modalidad</small><strong>{modalities.map(modalityName).join(' / ') || 'Por confirmar'}</strong></div><div><small>Fecha límite</small><strong>{game.registration?.deadline ? new Date(game.registration.deadline).toLocaleDateString('es-EC') : 'Por confirmar'}</strong></div><div><small>Estado</small><strong>{game.competitions?.length ? 'Competencia publicada' : 'Sin torneo publicado'}</strong></div></div>{game.competitions?.length > 0 && <div className="competitions-panel"><h3>Competencias de este juego</h3>{game.competitions.map((competition) => <CompetitionStatus competition={competition} key={competition.id} />)}</div>}</div>}{tab === 'participants' && <div className="detail-panel"><h2>{teamMode ? 'Equipos habilitados' : 'Participantes habilitados'}</h2>{teamMode ? <TeamList teams={game.teams} /> : <ParticipantList participants={game.participants?.data} />}</div>}{tab === 'matches' && <div className="detail-panel"><EmptyState title="Enfrentamientos próximamente">Los cruces aparecerán cuando el módulo de competición esté habilitado.</EmptyState></div>}{tab === 'ranking' && <div className="detail-panel"><EmptyState title="Clasificación próximamente">La tabla se mostrará cuando existan resultados oficiales publicados.</EmptyState></div>}</section>;
}
