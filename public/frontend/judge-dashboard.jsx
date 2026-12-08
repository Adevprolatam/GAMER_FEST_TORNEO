import React, { useEffect, useMemo, useRef, useState } from "react";
import { VisualOrganizerPage } from "./judge-organizer.jsx";
import { CompetitionWizard } from "./competition-wizard.jsx";

const statusLabels = {
  DRAFT: "Borrador",
  OPEN: "Inscripciones abiertas",
  CHECK_IN: "Control de asistencia",
  READY: "Lista para comenzar",
  IN_PROGRESS: "En curso",
  PAUSED: "Pausada",
  FINISHED: "Finalizada",
  CANCELLED: "Cancelada",
  SCHEDULED: "Programada",
  PREPARING: "Lista para iniciar",
  APPEAL: "En revisión",
};
const formatLabels = {
  SINGLE_ELIMINATION: "Eliminación directa",
  DOUBLE_ELIMINATION: "Doble eliminación",
  GROUPS: "Fase de grupos",
  GROUPS_AND_BRACKET: "Grupos y eliminatoria",
  ROUND_ROBIN: "Todos contra todos",
  POINTS_TABLE: "Tabla de posiciones",
  BATTLE_ROYALE: "Battle Royale",
};
const label = (map, value) => map[value] || value || "Pendiente de publicación";
const dateLabel = (value) =>
  value
    ? new Date(value).toLocaleString("es-EC", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Pendiente de publicación";
const initials = (value = "") =>
  value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase() || "GF";
const safeArray = (value) => (Array.isArray(value) ? value : []);
const formatIconNames = {
  SINGLE_ELIMINATION: "git-merge",
  DOUBLE_ELIMINATION: "git-merge",
  ROUND_ROBIN: "repeat",
  GROUPS: "layout-grid",
  GROUPS_AND_BRACKET: "layout-grid",
  POINTS_TABLE: "list-ordered",
  BATTLE_ROYALE: "trophy",
};
const iconPaths = {
  trophy: "M6 4h12v3a6 6 0 0 1-4 5.65V16h3v2H7v-2h3v-3.35A6 6 0 0 1 6 7V4Zm0 2H4v1a4 4 0 0 0 2.5 3.7M18 6h2v1a4 4 0 0 1-2.5 3.7",
  "git-merge": "M7 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm10 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM7 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm2-8h2a4 4 0 0 1 4 4v4M15 8v3a4 4 0 0 1-4 4H9",
  repeat: "M4 8a8 8 0 0 1 13.3-3L19 6M20 4v5h-5M20 16a8 8 0 0 1-13.3 3L5 18M4 20v-5h5",
  "layout-grid": "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  "list-ordered": "M4 6h2M4 12h2M4 18h2M9 6h11M9 12h11M9 18h11",
  users: "M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm6-6a3 3 0 0 1 0 6m2 3h1a4 4 0 0 1 4 4v1",
  history: "M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2",
  "ellipsis-vertical": "M12 5h.01M12 12h.01M12 19h.01",
  "chevron-right": "m9 18 6-6-6-6",
  x: "M6 6l12 12M18 6 6 18",
  check: "m5 12 4 4L19 6",
};
function Icon({ name, size = 17 }) {
  return <svg className="judge-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={iconPaths[name] || iconPaths.trophy} /></svg>;
}
const readTeamMembers = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || !value.trim()) return [];
  try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : []; } catch { return []; }
};

function EmptyState({ title, text, action }) {
  return (
    <div className="judge-empty">
      <strong>{title}</strong>
      <p>{text}</p>
      {action}
    </div>
  );
}
function Stat({ label: title, value, hint }) {
  return (
    <article className="judge-stat">
      <small>{title}</small>
      <strong>{value ?? "—"}</strong>
      <span>{hint}</span>
    </article>
  );
}
function GameSummary({ item, onSelect }) {
  const game = item.game;
  const competitions = safeArray(item.competitions);
  return (
    <button
      type="button"
      className="judge-game-card"
      onClick={() => onSelect(game.id)}
    >
      <span className="judge-game-cover">
        {game.cover ? <img src={game.cover} alt="" /> : initials(game.name)}
      </span>
      <span>
        <strong>{game.name}</strong>
        <small>{game.genre || "Género por confirmar"}</small>
        <em>
          {competitions.length} competición
          {competitions.length === 1 ? "" : "es"}
        </em>
      </span>
    </button>
  );
}
function JudgeGameSelector({ games, selectedGameId, onSelect }) {
  const [open, setOpen] = useState(false);
  const selected =
    games.find((item) => item.game.id === selectedGameId) || games[0];
  if (!selected)
    return (
      <div className="judge-game-selector empty">Sin videojuego asignado</div>
    );
  return (
    <div className="judge-game-selector">
      <button type="button" onClick={() => setOpen((value) => !value)}>
        <span className="judge-selector-cover">
          {selected.game.cover ? (
            <img src={selected.game.cover} alt="" />
          ) : (
            initials(selected.game.name)
          )}
        </span>
        <span>
          <strong>{selected.game.name}</strong>
          <small>
            {games.length} videojuego{games.length === 1 ? "" : "s"} asignado
            {games.length === 1 ? "" : "s"}
          </small>
        </span>
        <b>{open ? "⌃" : "⌄"}</b>
      </button>
      {open && (
        <div className="judge-game-options">
          {games.map((item) => (
            <button
              type="button"
              className={item.game.id === selected.game.id ? "selected" : ""}
              onClick={() => {
                onSelect(item.game.id);
                setOpen(false);
              }}
              key={item.game.id}
            >
              <span className="judge-selector-cover">
                {item.game.cover ? (
                  <img src={item.game.cover} alt="" />
                ) : (
                  initials(item.game.name)
                )}
              </span>
              <span>
                <strong>{item.game.name}</strong>
                <small>
                  {safeArray(item.competitions).length} competiciones
                </small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
function MatchResultEditor({ match, api, token, notify, onSaved }) {
  const [scoreA, setScoreA] = useState(match.sideA?.score ?? "");
  const [scoreB, setScoreB] = useState(match.sideB?.score ?? "");
  const [correctionReason, setCorrectionReason] = useState("");
  const [busy, setBusy] = useState(false);
  const isCorrection = ["FINISHED", "CANCELLED"].includes(match.status);
  const save = async () => {
    if (scoreA === "" || scoreB === "") {
      notify.error("Completa ambos marcadores antes de confirmar.");
      return;
    }
    if (isCorrection && !correctionReason.trim()) {
      notify.error("Indica el motivo de la corrección.");
      return;
    }
    setBusy(true);
    try {
      const response = await api(`/judge/matches/${match._id}/result`, {
        method: "PATCH",
        body: JSON.stringify({ scoreA: Number(scoreA), scoreB: Number(scoreB), correctionReason: correctionReason.trim() || undefined }),
      }, token);
      notify.success(response.message || "Resultado confirmado.");
      onSaved?.(response.data);
      setCorrectionReason("");
    } catch (error) {
      notify.error(error.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="judge-result-editor">
      <div className="judge-result-scores">
        <input aria-label={`Marcador de ${match.sideA?.name || "participante A"}`} type="number" min="0" value={scoreA} onChange={(event) => setScoreA(event.target.value)} />
        <span>:</span>
        <input aria-label={`Marcador de ${match.sideB?.name || "participante B"}`} type="number" min="0" value={scoreB} onChange={(event) => setScoreB(event.target.value)} />
      </div>
      {isCorrection && <input className="judge-result-reason" value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)} placeholder="Motivo de corrección" aria-label="Motivo de corrección" />}
      <button type="button" className="judge-link-button" disabled={busy} onClick={save}>{busy ? "Guardando..." : isCorrection ? "Corregir" : "Confirmar"}</button>
    </div>
  );
}
function BattleRoyaleResultTable({ match, api, token, notify, onSaved }) {
  const existing = new Map((match.result?.entries || []).map((entry) => [entry.competitorKey, entry]));
  const [entries, setEntries] = useState((match.competitors || []).map((competitor) => { const entry = existing.get(competitor.competitorKey) || {}; return { competitorKey: competitor.competitorKey, placement: entry.placement ?? '', eliminations: entry.eliminations ?? '' }; }));
  const [correctionReason, setCorrectionReason] = useState('');
  const [busy, setBusy] = useState(false);
  const isCorrection = ['FINISHED', 'CANCELLED'].includes(match.status) || ['CONFIRMED', 'CORRECTED'].includes(match.result?.status);
  const scoring = match.effectiveConfiguration?.scoring || {};
  const placementPoints = scoring.pointsByPlacement || {};
  const perElimination = Number(scoring.pointsPerElimination ?? 0);
  const update = (index, key, value) => setEntries((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, [key]: value } : entry));
  const summary = (entry) => { const hasPlacement = Number.isInteger(Number(entry.placement)) && Number(entry.placement) > 0; const eliminations = entry.eliminations === '' ? 0 : Number(entry.eliminations); const positionPoints = hasPlacement ? Number(placementPoints[String(entry.placement)] ?? 0) : 0; const eliminationPoints = Number.isFinite(eliminations) && eliminations >= 0 ? eliminations * perElimination : 0; return { hasPlacement, positionPoints, eliminationPoints, total: positionPoints + eliminationPoints }; };
  const save = async (status) => {
    if (isCorrection && !correctionReason.trim()) return notify.error('Indica el motivo de la correccion.');
    if (entries.some((entry) => entry.eliminations !== '' && (!Number.isInteger(Number(entry.eliminations)) || Number(entry.eliminations) < 0))) return notify.error('Las eliminaciones deben ser enteros iguales o mayores que cero.');
    const placements = entries.filter((entry) => entry.placement !== '').map((entry) => Number(entry.placement));
    if (new Set(placements).size !== placements.length) return notify.error('No puede haber posiciones duplicadas.');
    if (status === 'CONFIRMED' && entries.some((entry) => entry.placement === '' || entry.eliminations === '')) return notify.error('Completa posicion y eliminaciones antes de confirmar.');
    setBusy(true);
    try {
      const body = { expectedResultVersion: Number(match.resultVersion || 0), status, correctionReason: correctionReason.trim() || undefined, entries: entries.map((entry) => ({ competitorKey: entry.competitorKey, ...(entry.placement === '' ? {} : { placement: Number(entry.placement) }), eliminations: entry.eliminations === '' ? 0 : Number(entry.eliminations) })) };
      const response = await api(`/judge/matches/${match._id}/result`, { method: 'PATCH', body: JSON.stringify(body) }, token);
      notify.success(response.message || 'Resultado de lobby guardado.'); onSaved?.(response.data); setCorrectionReason('');
    } catch (error) { notify.error(error.message); } finally { setBusy(false); }
  };
  return <div className="judge-result-editor judge-battle-result-editor"><div className="judge-series-editor"><div className="judge-battle-result-heading"><strong>Lobby · {entries.length} competidores</strong><small>Los puntos se calculan en el backend usando la configuracion congelada de esta partida.</small></div><div className="judge-table-wrap"><table className="judge-table judge-battle-result-table"><thead><tr><th>Participante / equipo</th><th>Posicion</th><th>Eliminaciones</th><th>Puntos posicion</th><th>Puntos eliminaciones</th><th>Total</th><th>Estado</th></tr></thead><tbody>{entries.map((entry, index) => { const row = summary(entry); return <tr key={entry.competitorKey}><td>{match.competitors?.find((item) => item.competitorKey === entry.competitorKey)?.displayName || entry.competitorKey}</td><td><input aria-label={`Posicion ${entry.competitorKey}`} type="number" min="1" max={entries.length} value={entry.placement} onChange={(event) => update(index, 'placement', event.target.value)} /></td><td><input aria-label={`Eliminaciones ${entry.competitorKey}`} type="number" min="0" value={entry.eliminations} onChange={(event) => update(index, 'eliminations', event.target.value)} /></td><td>{row.hasPlacement ? row.positionPoints : '—'}</td><td>{row.eliminationPoints}</td><td><strong>{row.total}</strong></td><td><span className={`judge-status ${row.hasPlacement ? 'status-ready' : 'status-pending'}`}>{row.hasPlacement ? 'Listo' : 'Pendiente'}</span></td></tr>; })}</tbody></table></div></div>{isCorrection && <input className="judge-result-reason" value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)} placeholder="Motivo de correccion" aria-label="Motivo de correccion" />}<span className="judge-result-actions"><button type="button" className="judge-link-button" disabled={busy} onClick={() => save('PROVISIONAL')}>Guardar parcial</button><button type="button" className="judge-primary-button" disabled={busy} onClick={() => save('CONFIRMED')}>{busy ? 'Guardando...' : isCorrection ? 'Corregir' : 'Confirmar'}</button></span></div>;
}

function MultiResultEditor({ match, api, token, notify, onSaved }) {
  return <BattleRoyaleResultTable match={match} api={api} token={token} notify={notify} onSaved={onSaved} />;
  const existing = new Map((match.result?.entries || []).map((entry) => [entry.competitorKey, entry]));
  const [entries, setEntries] = useState((match.competitors || []).map((competitor) => { const entry = existing.get(competitor.competitorKey) || {}; return { competitorKey: competitor.competitorKey, placement: entry.placement ?? '', eliminations: entry.eliminations ?? '' }; }));
  const [correctionReason, setCorrectionReason] = useState(''); const [busy, setBusy] = useState(false); const isCorrection = ['FINISHED', 'CANCELLED'].includes(match.status) || ['CONFIRMED', 'CORRECTED'].includes(match.result?.status);
  const scoring = match.effectiveConfiguration?.scoring || {};
  const placementPoints = scoring.pointsByPlacement || {};
  const perElimination = Number(scoring.pointsPerElimination ?? 0);
  const update = (index, key, value) => setEntries((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, [key]: value } : entry));
  const save = async (status) => { if (isCorrection && !correctionReason.trim()) return notify.error('Indica el motivo de la corrección.'); if (entries.some((entry) => entry.placement === '' || entry.eliminations === '')) return notify.error('Completa posición y eliminaciones para cada competidor.'); setBusy(true); try { const body = { expectedResultVersion: Number(match.resultVersion || 0), status, correctionReason: correctionReason.trim() || undefined, entries: entries.map((entry) => ({ competitorKey: entry.competitorKey, placement: Number(entry.placement), eliminations: Number(entry.eliminations) })) }; const response = await api(`/judge/matches/${match._id}/result`, { method: 'PATCH', body: JSON.stringify(body) }, token); notify.success(response.message || 'Resultado de lobby guardado.'); onSaved?.(response.data); setCorrectionReason(''); } catch (error) { notify.error(error.message); } finally { setBusy(false); } };
  return <div className="judge-result-editor"><div className="judge-series-editor"><strong>Lobby · {entries.length} competidores</strong>{entries.map((entry, index) => <div className="judge-result-scores" key={entry.competitorKey}><small>{match.competitors?.find((item) => item.competitorKey === entry.competitorKey)?.displayName || entry.competitorKey}</small><input aria-label={`Posición ${entry.competitorKey}`} type="number" min="1" value={entry.placement} onChange={(event) => update(index, 'placement', event.target.value)} /><input aria-label={`Eliminaciones ${entry.competitorKey}`} type="number" min="0" value={entry.eliminations} onChange={(event) => update(index, 'eliminations', event.target.value)} /></div>)}</div>{isCorrection && <input className="judge-result-reason" value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)} placeholder="Motivo de corrección" aria-label="Motivo de corrección" />}<span className="judge-result-actions"><button type="button" className="judge-link-button" disabled={busy} onClick={() => save('PROVISIONAL')}>Guardar parcial</button><button type="button" className="judge-primary-button" disabled={busy} onClick={() => save('CONFIRMED')}>{busy ? 'Guardando...' : isCorrection ? 'Corregir' : 'Confirmar'}</button></span></div>;
}

function ResultEngineEditor(props) {
  if (props.match.competitors?.length > 2) return <MultiResultEditor {...props} />;
  return <DuelResultEngineEditor {...props} />;
}

function DuelResultEngineEditor({ match, api, token, notify, onSaved }) {
  const [scoreA, setScoreA] = useState(match.result?.scoreA ?? match.sideA?.score ?? "");
  const [scoreB, setScoreB] = useState(match.result?.scoreB ?? match.sideB?.score ?? "");
  const [units, setUnits] = useState((match.result?.units || []).map((unit) => ({ sequence: unit.sequence, scoreA: unit.scoreA, scoreB: unit.scoreB, status: unit.status || "RECORDED", reason: unit.reason || "" })));
  const [finishReason, setFinishReason] = useState(match.result?.finishReason || "");
  const [winnerCompetitorKey, setWinnerCompetitorKey] = useState(match.result?.winnerCompetitorKeys?.[0] || "");
  const [resolutionReason, setResolutionReason] = useState(match.result?.resolutionReason || "");
  const [correctionReason, setCorrectionReason] = useState("");
  const [busy, setBusy] = useState(false);
  const isSeries = ["BO3", "BO5"].includes(match.format || match.series?.format);
  const isCorrection = ["FINISHED", "CANCELLED"].includes(match.status) || ["CONFIRMED", "CORRECTED"].includes(match.result?.status);
  const winsRequired = Number(match.series?.winsRequired || (match.format === "BO5" ? 3 : match.format === "BO3" ? 2 : 1));
  const termination = match.effectiveConfiguration?.termination || {};
  const maxUnits = Math.min(25, Math.max(1, winsRequired * 2 - 1 + Number(termination.maxAdditionalUnits || 0)));
  const usesUnits = isSeries || finishReason === "ADDITIONAL_UNIT";
  const competitors = (match.competitors?.length ? match.competitors : [{ competitorKey: match.sideA?.participantId ? `INDIVIDUAL:${match.sideA.participantId}` : "A", displayName: match.sideA?.name }, { competitorKey: match.sideB?.participantId ? `INDIVIDUAL:${match.sideB.participantId}` : "B", displayName: match.sideB?.name }]).filter((competitor) => competitor?.competitorKey);
  const administrative = ["FORFEIT", "DISQUALIFICATION", "ARBITRAL_DECISION"].includes(finishReason);
  const addUnit = () => { if (units.length >= maxUnits) return notify.warning("La serie ya alcanzó el máximo de unidades configurado."); setUnits((current) => [...current, { sequence: current.length + 1, scoreA: "", scoreB: "" }]); };
  const updateUnit = (index, key, value) => setUnits((current) => current.map((unit, unitIndex) => unitIndex === index ? { ...unit, [key]: value } : unit));
  const save = async (status) => {
    if (isCorrection && !correctionReason.trim()) return notify.error("Indica el motivo de la corrección.");
    if (administrative && !winnerCompetitorKey) return notify.error("Selecciona el ganador de la resoluciÃ³n.");
    if (!administrative && usesUnits && units.some((unit) => unit.scoreA === "" || unit.scoreB === "")) return notify.error("Completa cada unidad registrada.");
    if (!administrative && !usesUnits && (scoreA === "" || scoreB === "")) return notify.error("Completa ambos marcadores.");
    if (finishReason === "ARBITRAL_DECISION" && !resolutionReason.trim()) return notify.error("Indica el motivo de la decisiÃ³n arbitral.");
    setBusy(true);
    try {
      const body = { expectedResultVersion: Number(match.resultVersion || 0), status, correctionReason: correctionReason.trim() || undefined, finishReason: finishReason || undefined, winnerCompetitorKey: winnerCompetitorKey || undefined, resolutionReason: resolutionReason.trim() || undefined, ...(usesUnits ? { units: units.map((unit) => ({ sequence: unit.sequence, scoreA: Number(unit.scoreA), scoreB: Number(unit.scoreB), status: unit.status, reason: unit.reason.trim() || undefined })) } : (!administrative ? { scoreA: Number(scoreA), scoreB: Number(scoreB) } : {})) };
      const response = await api(`/judge/matches/${match._id}/result`, { method: "PATCH", body: JSON.stringify(body) }, token);
      notify.success(response.message || (status === "PROVISIONAL" ? "Resultado parcial guardado." : "Resultado confirmado.")); onSaved?.(response.data); setCorrectionReason("");
    } catch (error) { notify.error(error.message); } finally { setBusy(false); }
  };
  return <div className="judge-result-editor">
    <label className="judge-result-field">Cierre del encuentro<select value={finishReason} onChange={(event) => setFinishReason(event.target.value)}><option value="">Resultado normal</option><option value="TARGET_REACHED">Objetivo alcanzado</option><option value="TIME_LIMIT">LÃ­mite de tiempo</option><option value="ADDITIONAL_UNIT">Unidad adicional</option><option value="FORFEIT">Incomparecencia / abandono</option><option value="DISQUALIFICATION">DescalificaciÃ³n</option><option value="ARBITRAL_DECISION">DecisiÃ³n arbitral</option><option value="DRAW">Empate</option></select></label>
    {administrative || finishReason === "TIME_LIMIT" || finishReason === "ADDITIONAL_UNIT" ? <label className="judge-result-field">Ganador de la resoluciÃ³n<select value={winnerCompetitorKey} onChange={(event) => setWinnerCompetitorKey(event.target.value)}><option value="">Seleccionar</option>{competitors.map((competitor) => <option value={competitor.competitorKey} key={competitor.competitorKey}>{competitor.displayName || competitor.name || competitor.competitorKey}</option>)}</select></label> : null}
    {usesUnits ? <div className="judge-series-editor"><strong>{isSeries ? `${match.format} · ${winsRequired} victorias necesarias` : "Unidad adicional"}</strong>{units.map((unit, index) => <div className="judge-result-scores" key={unit.sequence}><small>Unidad {unit.sequence}</small><input aria-label={`Unidad ${unit.sequence} marcador A`} type="number" min="0" value={unit.scoreA} onChange={(event) => updateUnit(index, "scoreA", event.target.value)} /><span>:</span><input aria-label={`Unidad ${unit.sequence} marcador B`} type="number" min="0" value={unit.scoreB} onChange={(event) => updateUnit(index, "scoreB", event.target.value)} /><label><input type="checkbox" checked={unit.status === "VOID"} onChange={(event) => updateUnit(index, "status", event.target.checked ? "VOID" : "RECORDED")} /> Anulada</label></div>)}{units.length < maxUnits && <button type="button" className="judge-link-button" onClick={addUnit}>Añadir unidad</button>}</div> : <div className="judge-result-scores"><input aria-label={`Marcador de ${match.sideA?.name || "participante A"}`} type="number" min="0" value={scoreA} onChange={(event) => setScoreA(event.target.value)} /><span>:</span><input aria-label={`Marcador de ${match.sideB?.name || "participante B"}`} type="number" min="0" value={scoreB} onChange={(event) => setScoreB(event.target.value)} /></div>}
    {isCorrection && <input className="judge-result-reason" value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)} placeholder="Motivo de corrección" aria-label="Motivo de corrección" />}
    {(finishReason === "ARBITRAL_DECISION" || administrative) && <textarea className="judge-result-reason" value={resolutionReason} onChange={(event) => setResolutionReason(event.target.value)} placeholder="Motivo de la resoluciÃ³n" aria-label="Motivo de la resoluciÃ³n" />}
    <span className="judge-result-actions"><button type="button" className="judge-link-button" disabled={busy} onClick={() => save("PROVISIONAL")}>Guardar parcial</button><button type="button" className="judge-primary-button" disabled={busy} onClick={() => save("CONFIRMED")}>{busy ? "Guardando..." : isCorrection ? "Corregir" : "Confirmar"}</button></span>
  </div>;
}
const dateTimeLocal = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
function MatchScheduleEditor({ match, api, token, notify, onSaved }) {
  const [open, setOpen] = useState(false);
  const [startsAt, setStartsAt] = useState(dateTimeLocal(match.startsAt));
  const [endsAt, setEndsAt] = useState(dateTimeLocal(match.endsAt));
  const [roomId, setRoomId] = useState(match.roomId ? String(match.roomId) : "");
  const [judgeId, setJudgeId] = useState(match.judgeId ? String(match.judgeId) : "");
  const [location, setLocation] = useState(match.location || "");
  const [rooms, setRooms] = useState([]);
  const [judges, setJudges] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open || !startsAt || !endsAt || new Date(startsAt) >= new Date(endsAt)) return undefined;
    let current = true;
    setLoadingRooms(true);
    const query = `?startsAt=${encodeURIComponent(new Date(startsAt).toISOString())}&endsAt=${encodeURIComponent(new Date(endsAt).toISOString())}`;
    api(`/spaces/rooms${query}`, {}, token).then((response) => { if (current) setRooms(response.data || []); }).catch((error) => { if (current) notify.error(error.message); }).finally(() => { if (current) setLoadingRooms(false); });
    return () => { current = false; };
  }, [api, endsAt, notify, open, startsAt, token]);
  useEffect(() => {
    if (!open || !match.tournamentId) return undefined;
    let current = true;
    api(`/judge/competitions/${match.tournamentId}/judges`, {}, token).then((response) => { if (current) setJudges(response.data || []); }).catch((error) => { if (current) notify.error(error.message); });
    return () => { current = false; };
  }, [api, match.tournamentId, notify, open, token]);
  const save = async () => {
    if (!startsAt || !endsAt || new Date(startsAt) >= new Date(endsAt)) { notify.error("El final debe ser posterior al inicio."); return; }
    setBusy(true);
    try {
      const response = await api(`/judge/matches/${match._id}/schedule`, { method: "PATCH", body: JSON.stringify({ startsAt: new Date(startsAt).toISOString(), endsAt: new Date(endsAt).toISOString(), roomId: roomId || null, judgeId: judgeId || null, location: location.trim() || null }) }, token);
      notify.success(response.message || "Planificación guardada.");
      onSaved?.(response.data);
      setOpen(false);
    } catch (error) { notify.error(error.message); } finally { setBusy(false); }
  };
  if (!open) return <button type="button" className="judge-link-button" onClick={() => setOpen(true)}>{match.startsAt ? "Editar" : "Programar"}</button>;
  return <div className="judge-schedule-editor"><label>Inicio<input type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} /></label><label>Fin<input type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} /></label><label>Aula<select value={roomId} onChange={(event) => setRoomId(event.target.value)}><option value="">Sin aula</option>{loadingRooms && <option disabled>Cargando aulas…</option>}{rooms.map((room) => <option value={room.id || room._id} key={room.id || room._id} disabled={room.availability === "UNAVAILABLE"}>{room.code || room.name} · {room.availability === "AVAILABLE" ? "Disponible" : "No disponible"}</option>)}</select></label><label>Juez responsable<select value={judgeId} onChange={(event) => setJudgeId(event.target.value)}><option value="">Sin juez</option>{judges.map((judge) => <option value={judge.id} key={judge.id}>{judge.name}</option>)}</select></label><label>Ubicación pública<input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Opcional" maxLength={120} /></label><span className="judge-schedule-actions"><button type="button" className="judge-link-button" onClick={() => setOpen(false)}>Cancelar</button><button type="button" className="judge-primary-button" disabled={busy} onClick={save}>{busy ? "Guardando…" : "Guardar"}</button></span></div>;
}
function MatchTable({ rows, api, token, notify, onSaved }) {
  return (
    <div className="judge-table-wrap">
      <table className="judge-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Participantes</th>
            <th>Ronda</th>
            <th>Horario</th>
            <th>Planificación</th>
            <th>Marcador</th>
            <th>Estado</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((match) => (
            <tr key={match._id}>
              <td>{match.number ?? "—"}</td>
              <td>
                {match.sideA?.name || "Por determinar"}{" "}
                <span className="versus">vs</span>{" "}
                {match.sideB?.name || "Por determinar"}
                {match.competitors?.some((competitor) => competitor.memberNames?.length) && <details className="judge-team-members"><summary>Integrantes</summary><small>{match.competitors.filter((competitor) => competitor.memberNames?.length).map((competitor) => `${competitor.displayName}: ${competitor.memberNames.join(" · ")}`).join(" | ")}</small></details>}
              </td>
              <td>{match.round || match.phase || "Pendiente"}</td>
              <td>{dateLabel(match.startsAt)}{match.endsAt && <small className="judge-match-end">Hasta {dateLabel(match.endsAt)}</small>}</td>
              <td>{api && !["FINISHED", "CANCELLED"].includes(match.status) ? <MatchScheduleEditor match={match} api={api} token={token} notify={notify} onSaved={onSaved} /> : <span>{match.location || "Pendiente"}</span>}</td>
              <td>{api && match.status !== "CANCELLED" ? <ResultEngineEditor match={match} api={api} token={token} notify={notify} onSaved={onSaved} /> : <span>{match.sideA?.score ?? "—"} : {match.sideB?.score ?? "—"}</span>}</td>
              <td>
                <span
                  className={`judge-status status-${String(match.status || "").toLowerCase()}`}
                >
                  {label(statusLabels, match.status)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function Overview({ data, onNavigate, onSelect }) {
  const games = data?.assignedGames || [];
  const next = data?.nextMatches || [];
  const metrics = data?.metrics || {};
  return (
    <div className="judge-page">
      <div className="judge-page-heading">
        <div>
          <span className="judge-eyebrow">OPERACIÓN EN VIVO</span>
          <h1>Panel del juez</h1>
          <p>
            Gestiona únicamente los videojuegos y competiciones que tienes
            asignados.
          </p>
        </div>
      </div>
      {!games.length ? (
        <EmptyState
          title="Todavía no tienes un videojuego asignado"
          text="Un administrador deberá asignarte un videojuego antes de que puedas gestionar participantes y competiciones."
        />
      ) : (
        <>
          <div className="judge-stats">
            <Stat
              label="Participantes confirmados"
              value={metrics.participantsConfirmed}
              hint="Inscripciones elegibles"
            />
            <Stat
              label="Participantes presentes"
              value={metrics.participantsPresent ?? "No disponible"}
              hint="Se registra desde Participantes"
            />
            <Stat
              label="Competiciones activas"
              value={metrics.activeCompetitions}
              hint="Dentro de tus asignaciones"
            />
            <Stat
              label="Partidas pendientes"
              value={metrics.pendingMatches}
              hint="Programadas o en curso"
            />
            <Stat
              label="Partidas finalizadas"
              value={metrics.finishedMatches}
              hint="Resultados almacenados"
            />
          </div>
          <section className="judge-section">
            <div className="judge-section-heading">
              <div>
                <span className="judge-eyebrow">MIS VIDEOJUEGOS</span>
                <h2>Juegos asignados</h2>
              </div>
              <button
                type="button"
                className="judge-link-button"
                onClick={() => onNavigate("games")}
              >
                Ver todos
              </button>
            </div>
            <div className="judge-game-grid">
              {games.map((item) => (
                <GameSummary
                  key={item.game.id}
                  item={item}
                  onSelect={(id) => {
                    onSelect(id);
                    onNavigate("games");
                  }}
                />
              ))}
            </div>
          </section>
          <section className="judge-section">
            <div className="judge-section-heading">
              <div>
                <span className="judge-eyebrow">AGENDA OPERATIVA</span>
                <h2>Próximas partidas</h2>
              </div>
              <button
                type="button"
                className="judge-link-button"
                onClick={() => onNavigate("matches")}
              >
                Ver partidas
              </button>
            </div>
            {next.length ? (
              <MatchTable rows={next} />
            ) : (
              <EmptyState
                title="No hay partidas pendientes"
                text="Las partidas aparecerán aquí cuando existan enfrentamientos asignados."
              />
            )}
          </section>
        </>
      )}
    </div>
  );
}
function MediaField({ kind, currentUrl, onUpload, notify }) {
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const choose = (file) => {
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      notify.error("Selecciona una imagen JPEG, PNG o WebP de máximo 5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setPending({ file, dataUri: reader.result });
    reader.onerror = () =>
      notify.error("No se pudo leer la imagen seleccionada.");
    reader.readAsDataURL(file);
  };
  const save = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await onUpload(kind, pending.dataUri);
      setPending(null);
    } catch {
      /* La acción ya muestra el error mediante Notyf. */
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="judge-media-field">
      <div className="judge-media-heading">
        <strong>
          {kind === "profile"
            ? "Fotografía de perfil"
            : kind === "cover"
              ? "Portada vertical"
              : "Banner horizontal"}
        </strong>
        <small>
          {kind === "profile"
            ? "JPG, PNG o WebP · máximo 5 MB"
            : `${kind === "cover" ? "Recomendado 3:4" : "Recomendado 16:5"} · JPG, PNG o WebP · máximo 5 MB`}
        </small>
      </div>
      <div
        className={`judge-media-drop ${dragging ? "dragging" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          choose(event.dataTransfer.files?.[0]);
        }}
      >
        {pending ? (
          <img src={pending.dataUri} alt="Vista previa de la nueva imagen" />
        ) : currentUrl ? (
          <img src={currentUrl} alt="Imagen actualmente guardada" />
        ) : (
          <span>
            {kind === "profile"
              ? "Sin fotografía guardada"
              : kind === "cover"
                ? "Sin portada guardada"
                : "Sin banner guardado"}
          </span>
        )}
      </div>
      <div className="judge-media-status">
        {pending ? (
          <span>Nueva imagen seleccionada: {pending.file.name}</span>
        ) : currentUrl ? (
          <span>Imagen guardada actualmente</span>
        ) : (
          <span>Recurso pendiente de configurar</span>
        )}
      </div>
      <div className="judge-media-actions">
        <label className="judge-link-button">
          Reemplazar
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(event) => choose(event.target.files?.[0])}
          />
        </label>
        {pending && (
          <>
            <button
              type="button"
              className="judge-link-button"
              onClick={() => setPending(null)}
              disabled={busy}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="judge-primary-button"
              onClick={save}
              disabled={busy}
            >
              {busy ? "Guardando…" : "Guardar imagen"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
function GameTabs({ tab, onChange }) {
  return (
    <div className="judge-tabs" role="tablist">
      {[
        ["info", "Información general"],
        ["media", "Imágenes"],
        ["config", "Configuración competitiva"],
        ["rules", "Reglamento"],
      ].map(([key, text]) => (
        <button
          type="button"
          role="tab"
          aria-selected={tab === key}
          className={tab === key ? "active" : ""}
          onClick={() => onChange(key)}
          key={key}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
function GameEditor({ games, selectedGameId, api, token, notify, onUpdated }) {
  const selectedItem =
    games.find((item) => item.game.id === selectedGameId) || games[0];
  const game = selectedItem?.game;
  const [tab, setTab] = useState("info");
  const [form, setForm] = useState({
    shortDescription: "",
    description: "",
    trailerUrl: "",
  });
  const [configForm, setConfigForm] = useState(configurationForEditor(game?.competitiveConfig));
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (!game) return;
    setForm({
      shortDescription: game.shortDescription || "",
      description: game.description || "",
      trailerUrl: game.trailerUrl || "",
    });
    setConfigForm(configurationForEditor(game.competitiveConfig));
    setTab("info");
  }, [game?.id]);
  if (!game)
    return (
      <div className="judge-page">
        <EmptyState
          title="Todavía no tienes un videojuego asignado"
          text="Un administrador deberá asignarte un videojuego antes de que puedas gestionar sus recursos."
        />
      </div>
    );
  const saveContent = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await api(
        `/judge/games/${game.id}`,
        { method: "PATCH", body: JSON.stringify({ content: form }) },
        token,
      );
      onUpdated(response.data);
      notify.success("Información del videojuego guardada.");
    } catch (error) {
      notify.error(error.message);
    } finally {
      setSaving(false);
    }
  };
  const saveConfig = async (event) => {
    event.preventDefault();
    const competitiveConfig = compactConfiguration(configForm);
    setSaving(true);
    try {
      const response = await api(
        `/judge/games/${game.id}/configuration`,
        { method: "PATCH", body: JSON.stringify({ competitiveConfig }) },
        token,
      );
      onUpdated(response.data);
      notify.success("Configuración competitiva guardada.");
    } catch (error) {
      notify.error(error.message);
    } finally {
      setSaving(false);
    }
  };
  const upload = async (kind, dataUri) => {
    const response = await api(
      `/judge/games/${game.id}/media`,
      { method: "PATCH", body: JSON.stringify({ kind, dataUri }) },
      token,
    );
    onUpdated(response.data);
    notify.success(
      `${kind === "cover" ? "Portada" : "Banner"} actualizada correctamente.`,
    );
  };
  return (
    <div className="judge-page">
      <section className="judge-game-detail">
        <div className="judge-game-detail-cover">
          {game.cover ? (
            <img src={game.cover} alt={`Portada de ${game.name}`} />
          ) : (
            initials(game.name)
          )}
        </div>
        <div>
          <span className="judge-eyebrow">VIDEOJUEGO ASIGNADO</span>
          <h1>{game.name}</h1>
          <p>
            {game.genre || "Género pendiente"} ·{" "}
            {safeArray(game.modality).join(" / ") || "Modalidad pendiente"}
            {game.platform ? ` · ${game.platform}` : ""}
          </p>
          <p>
            {game.shortDescription ||
              "Descripción corta pendiente de publicación."}
          </p>
        </div>
      </section>
      <GameTabs tab={tab} onChange={setTab} />
      {tab === "info" && (
        <form className="judge-editor" onSubmit={saveContent}>
          <div className="judge-section-heading">
            <div>
              <span className="judge-eyebrow">INFORMACIÓN GENERAL</span>
              <h2>Contenido del videojuego</h2>
            </div>
            <button
              type="submit"
              className="judge-primary-button"
              disabled={saving}
            >
              {saving ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
          <label>
            Descripción corta
            <input
              value={form.shortDescription}
              maxLength={300}
              onChange={(event) =>
                setForm({ ...form, shortDescription: event.target.value })
              }
            />
          </label>
          <label>
            Descripción completa
            <textarea
              rows="8"
              value={form.description}
              maxLength={5000}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
            />
          </label>
          <label>
            Tráiler o enlace de presentación
            <input
              type="url"
              value={form.trailerUrl}
              onChange={(event) =>
                setForm({ ...form, trailerUrl: event.target.value })
              }
              placeholder="Pendiente de publicación"
            />
          </label>
        </form>
      )}
      {tab === "media" && (
        <section className="judge-media-grid">
          <MediaField
            kind="cover"
            currentUrl={game.cover}
            onUpload={upload}
            notify={notify}
          />
          <MediaField
            kind="banner"
            currentUrl={game.banner}
            onUpload={upload}
            notify={notify}
          />
        </section>
      )}
      {tab === "config" && (
        <form className="judge-editor" onSubmit={saveConfig}>
          <div className="judge-section-heading">
            <div>
              <span className="judge-eyebrow">CONFIGURACIÓN PERSISTIDA</span>
              <h2>Configuración competitiva</h2>
            </div>
            <button
              type="submit"
              className="judge-primary-button"
              disabled={saving}
            >
              {saving ? "Guardando…" : "Guardar configuración"}
            </button>
          </div>
          <p className="judge-help">
            Edita únicamente la configuración autorizada de este videojuego. Se
            conserva en MongoDB y no modifica el precio de inscripción.
          </p>
          <CompetitiveRulesEditor game={game} value={configForm} onChange={setConfigForm} disabled={false} />
        </form>
      )}
      {tab === "rules" && (
        <section className="judge-editor">
          <div className="judge-section-heading">
            <div>
              <span className="judge-eyebrow">REGLAMENTO</span>
              <h2>Reglamento de la competición</h2>
            </div>
          </div>
          <EmptyState
            title="Reglamento pendiente de publicación"
            text="El reglamento se gestiona en la configuración de cada competición."
          />
        </section>
      )}
      <section className="judge-section">
        <div className="judge-section-heading">
          <div>
            <span className="judge-eyebrow">COMPETICIONES</span>
            <h2>Competiciones asignadas</h2>
          </div>
        </div>
        <CompetitionList
          rows={selectedItem?.competitions}
          api={api}
          token={token}
          notify={notify}
        />
      </section>
    </div>
  );
}
const premiumGameModalityLabels = { INDIVIDUAL: "Individual", TEAM: "Grupal" };
const premiumGameContent = (game) => ({
  shortDescription: game?.shortDescription || "",
  description: game?.description || "",
  trailerUrl: game?.trailerUrl || "",
});
const premiumCompactValue = (value) => {
  if (value === null || value === undefined || value === "") return "Pendiente";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

function PremiumPropertyList({ items }) {
  return (
    <dl className="judge-property-list">
      {items.map(([title, value]) => (
        <div key={title}>
          <dt>{title}</dt>
          <dd>{value ?? "Pendiente"}</dd>
        </div>
      ))}
    </dl>
  );
}

const isConfigObject = (value) => Boolean(value && typeof value === "object" && !Array.isArray(value));
const cloneConfig = (value) => { try { return JSON.parse(JSON.stringify(value || {})); } catch { return {}; } };
const optionalNumber = (value) => value === "" || value === null || value === undefined ? null : Number(value);
const sanitizeConfigRichText = (value) => String(value || "").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "").replace(/\s+on[a-z-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/\s+(?:href|src)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "").replace(/<(\/?)([a-z0-9]+)(?:\s[^>]*)?>/gi, (match, closing, tag) => ["p", "br", "strong", "b", "em", "i", "u", "ul", "ol", "li"].includes(String(tag).toLowerCase()) ? `<${closing}${String(tag).toLowerCase()}>` : "");
const configurationForEditor = (value) => {
  const config = isConfigObject(value) ? cloneConfig(value) : {};
  return {
    ...config,
    participantConfig: isConfigObject(config.participantConfig) ? config.participantConfig : {},
    teamConfig: isConfigObject(config.teamConfig) ? config.teamConfig : {},
    defaultMatchConfig: isConfigObject(config.defaultMatchConfig) ? config.defaultMatchConfig : {},
    allowedPlatforms: safeArray(config.allowedPlatforms).map(String),
    phaseOverrides: safeArray(config.phaseOverrides),
    sanctions: safeArray(config.sanctions),
    customRules: safeArray(config.customRules),
    rules: typeof config.rules === "string" ? config.rules : "",
  };
};
const compactConfiguration = (value) => {
  const next = cloneConfig(value);
  ["participantConfig", "teamConfig", "defaultMatchConfig"].forEach((key) => { if (isConfigObject(next[key]) && !Object.keys(next[key]).length) delete next[key]; });
  ["allowedPlatforms", "phaseOverrides", "sanctions", "customRules"].forEach((key) => { if (Array.isArray(next[key]) && !next[key].length) delete next[key]; });
  if (next.rules === "") delete next.rules;
  if (next.punctualityMinutes === null || next.punctualityMinutes === undefined || next.punctualityMinutes === "") delete next.punctualityMinutes;
  return next;
};
const configurationCompletion = (game) => {
  const config = isConfigObject(game?.competitiveConfig) ? game.competitiveConfig : {};
  const participant = isConfigObject(config.participantConfig) && Object.keys(config.participantConfig).length > 0;
  const match = isConfigObject(config.defaultMatchConfig) && Object.keys(config.defaultMatchConfig).length > 0;
  const rules = typeof config.rules === "string" && config.rules.replace(/<[^>]+>/g, "").trim().length > 0;
  const checks = [safeArray(game?.modality).length > 0, participant || match, Boolean(game?.platform) || safeArray(config.allowedPlatforms).length > 0, config.punctualityMinutes !== null && config.punctualityMinutes !== undefined, rules || safeArray(config.customRules).length > 0];
  return { complete: checks.filter(Boolean).length, total: checks.length };
};

function ConfigNumberField({ label: fieldLabel, value, onChange, disabled }) {
  return <label className="judge-config-field">{fieldLabel}<input type="number" min="0" value={value ?? ""} disabled={disabled} placeholder="No configurado" onChange={(event) => onChange(optionalNumber(event.target.value))} /></label>;
}

function ConfigListEditor({ items, onChange, disabled, itemLabel, placeholder }) {
  const rows = safeArray(items);
  return <div className="judge-config-list">
    {rows.map((item, index) => <div className="judge-config-list-row" key={item.id || `${item.title || itemLabel}-${index}`}>
      <input value={isConfigObject(item) ? item.title || "" : String(item || "")} disabled={disabled} placeholder={placeholder} onChange={(event) => { const next = [...rows]; next[index] = isConfigObject(item) ? { ...item, title: event.target.value } : event.target.value; onChange(next); }} />
      {isConfigObject(item) && <textarea value={item.description || ""} disabled={disabled} placeholder="Descripción (opcional)" rows="2" onChange={(event) => { const next = [...rows]; next[index] = { ...item, description: event.target.value }; onChange(next); }} />}
      {!disabled && <div className="judge-config-list-actions"><button type="button" onClick={() => index > 0 && onChange(rows.map((row, rowIndex) => rowIndex === index - 1 ? rows[index] : rowIndex === index ? rows[index - 1] : row))} disabled={index === 0} aria-label="Subir">↑</button><button type="button" onClick={() => index < rows.length - 1 && onChange(rows.map((row, rowIndex) => rowIndex === index + 1 ? rows[index] : rowIndex === index ? rows[index + 1] : row))} disabled={index === rows.length - 1} aria-label="Bajar">↓</button><button type="button" onClick={() => onChange(rows.filter((_, rowIndex) => rowIndex !== index))} aria-label={`Eliminar ${itemLabel}`}>×</button></div>}
    </div>)}
    {!disabled && <button type="button" className="judge-config-add" onClick={() => onChange([...rows, itemLabel === "plataforma" ? "" : { title: "", description: "", enabled: true }])}>+ Añadir {itemLabel}</button>}
    {!rows.length && <small className="judge-config-empty">No hay elementos configurados.</small>}
  </div>;
}

function DynamicConfigurationFields({ value, onChange, disabled }) {
  const fields = safeArray(value.configurationSchema?.fields).filter((field) => isConfigObject(field) && field.key);
  if (!fields.length) return null;
  const setField = (key, nextValue) => onChange({ ...value, [key]: nextValue });
  return <section className="judge-config-section"><div className="judge-config-section-heading"><div><span className="judge-eyebrow">ESQUEMA DEL VIDEOJUEGO</span><h3>Configuración específica</h3><p>Estos campos provienen del esquema guardado para este videojuego.</p></div></div><div className="judge-config-grid">
    {fields.map((field) => {
      const type = field.type || "text";
      const current = value[field.key];
      if (type === "boolean") return <label className="judge-config-check" key={field.key}><input type="checkbox" checked={Boolean(current)} disabled={disabled} onChange={(event) => setField(field.key, event.target.checked)} /><span>{field.label || field.key}</span></label>;
      if (type === "number") return <ConfigNumberField key={field.key} label={field.label || field.key} value={current} disabled={disabled} onChange={(next) => setField(field.key, next)} />;
      if (type === "select" || type === "multi-select") return <label className="judge-config-field" key={field.key}>{field.label || field.key}<select multiple={type === "multi-select"} value={type === "multi-select" ? safeArray(current) : current || ""} disabled={disabled} onChange={(event) => setField(field.key, type === "multi-select" ? [...event.target.selectedOptions].map((option) => option.value) : event.target.value)}><option value="">No configurado</option>{safeArray(field.options).map((option) => <option key={String(option.value ?? option)} value={String(option.value ?? option)}>{String(option.label ?? option.value ?? option)}</option>)}</select></label>;
      if (type === "list") return <label className="judge-config-field">{field.label || field.key}<textarea rows="3" value={safeArray(current).join("\n")} disabled={disabled} placeholder="Un valor por línea" onChange={(event) => setField(field.key, event.target.value.split("\n").map((item) => item.trim()).filter(Boolean))} /></label>;
      return <label className="judge-config-field">{field.label || field.key}<input value={current ?? ""} disabled={disabled} placeholder="No configurado" onChange={(event) => setField(field.key, event.target.value)} /></label>;
    })}
  </div></section>;
}

function CompetitiveRulesEditor({ game, value, onChange, disabled }) {
  const participant = value.participantConfig || {};
  const team = value.teamConfig || {};
  const match = value.defaultMatchConfig || {};
  const setNested = (key, next) => onChange({ ...value, [key]: next });
  const setMatch = (key, next) => setNested("defaultMatchConfig", { ...match, [key]: next });
  const modalities = safeArray(game.modality);
  return <div className="judge-config-editor">
    <section className="judge-config-section"><div className="judge-config-section-heading"><div><span className="judge-eyebrow">ALCANCE</span><h3>Modalidades de juego admitidas</h3><p>Se muestran las modalidades definidas en el catálogo del videojuego.</p></div></div><div className="judge-config-chips">{modalities.length ? modalities.map((item) => <span key={item}>{premiumGameModalityLabels[item] || item}</span>) : <small>Pendiente de configuración</small>}</div></section>
    <section className="judge-config-section"><div className="judge-config-section-heading"><div><span className="judge-eyebrow">PARTICIPACIÓN</span><h3>Restricciones competitivas</h3></div></div><div className="judge-config-grid"><ConfigNumberField label="Mínimo de participantes" value={participant.minEntries} disabled={disabled} onChange={(next) => setNested("participantConfig", { ...participant, minEntries: next })} /><ConfigNumberField label="Máximo de participantes" value={participant.maxEntries} disabled={disabled} onChange={(next) => setNested("participantConfig", { ...participant, maxEntries: next })} /><ConfigNumberField label="Participantes exactos" value={participant.exactEntries} disabled={disabled} onChange={(next) => setNested("participantConfig", { ...participant, exactEntries: next })} />{modalities.includes("TEAM") && <><ConfigNumberField label="Jugadores por equipo" value={team.playersPerTeam} disabled={disabled} onChange={(next) => setNested("teamConfig", { ...team, playersPerTeam: next })} /><ConfigNumberField label="Suplentes por equipo" value={team.maxSubstitutes} disabled={disabled} onChange={(next) => setNested("teamConfig", { ...team, maxSubstitutes: next })} /><ConfigNumberField label="Mínimo para iniciar" value={team.minimumPlayersToStart} disabled={disabled} onChange={(next) => setNested("teamConfig", { ...team, minimumPlayersToStart: next })} /></>}</div></section>
    <section className="judge-config-section"><div className="judge-config-section-heading"><div><span className="judge-eyebrow">PARTIDA</span><h3>Configuración de cada partida</h3><p>Se conserva separada de la configuración de la competición.</p></div></div><div className="judge-config-grid"><ConfigNumberField label="Mejor de (BO)" value={match.bestOf} disabled={disabled} onChange={(next) => setMatch("bestOf", next)} /><ConfigNumberField label="Victorias necesarias" value={match.winsRequired} disabled={disabled} onChange={(next) => setMatch("winsRequired", next)} /><ConfigNumberField label="Duración en minutos" value={match.durationMinutes} disabled={disabled} onChange={(next) => setMatch("durationMinutes", next)} /><ConfigNumberField label="Puntuación objetivo" value={match.targetScore} disabled={disabled} onChange={(next) => setMatch("targetScore", next)} /><label className="judge-config-field">Unidad de competición<input value={match.unit || ""} disabled={disabled} placeholder="No configurado" onChange={(event) => setMatch("unit", event.target.value)} /></label><label className="judge-config-field">Desempate<input value={match.tieBreaker || ""} disabled={disabled} placeholder="No configurado" onChange={(event) => setMatch("tieBreaker", event.target.value)} /></label><label className="judge-config-check"><input type="checkbox" checked={Boolean(match.allowDraw)} disabled={disabled} onChange={(event) => setMatch("allowDraw", event.target.checked)} /><span>Permite empate</span></label></div></section>
    <section className="judge-config-section"><div className="judge-config-section-heading"><div><span className="judge-eyebrow">ENTORNO</span><h3>Dispositivos y plataformas permitidas</h3><p>{game.platform ? `Plataforma del catálogo: ${game.platform}` : "La plataforma del catálogo está pendiente de publicación."}</p></div></div><ConfigListEditor items={value.allowedPlatforms} onChange={(next) => onChange({ ...value, allowedPlatforms: next })} disabled={disabled} itemLabel="plataforma" placeholder="Ejemplo definido por la organización" /></section>
    <section className="judge-config-section"><div className="judge-config-section-heading"><div><span className="judge-eyebrow">ASISTENCIA</span><h3>Políticas de asistencia y retrasos</h3></div></div><div className="judge-config-grid"><ConfigNumberField label="Tolerancia de puntualidad (minutos)" value={value.punctualityMinutes} disabled={disabled} onChange={(next) => onChange({ ...value, punctualityMinutes: next })} /></div></section>
    <section className="judge-config-section"><div className="judge-config-section-heading"><div><span className="judge-eyebrow">INCIDENCIAS</span><h3>Desconexiones y reclamaciones</h3><p>Configura estas reglas solo cuando exista una política definida por la organización.</p></div></div><div className="judge-config-grid"><label className="judge-config-field">Política de desconexión<input value={value.disconnectPolicy || ""} disabled={disabled} placeholder="No configurado" onChange={(event) => onChange({ ...value, disconnectPolicy: event.target.value })} /></label><label className="judge-config-field">Canal de reclamaciones<input value={value.claimsPolicy || ""} disabled={disabled} placeholder="No configurado" onChange={(event) => onChange({ ...value, claimsPolicy: event.target.value })} /></label></div></section>
    <section className="judge-config-section"><div className="judge-config-section-heading"><div><span className="judge-eyebrow">CUMPLIMIENTO</span><h3>Infracciones y sanciones</h3></div></div><ConfigListEditor items={value.sanctions} onChange={(next) => onChange({ ...value, sanctions: next })} disabled={disabled} itemLabel="sanción" placeholder="Título de la sanción" /></section>
    <section className="judge-config-section"><div className="judge-config-section-heading"><div><span className="judge-eyebrow">REGLAMENTO</span><h3>Reglamento general</h3><p>El contenido se guarda como HTML limitado y se sanitiza antes de persistirlo.</p></div></div>{disabled ? <div className="judge-rich-text-preview" dangerouslySetInnerHTML={{ __html: sanitizeConfigRichText(value.rules) || "<span>No configurado</span>" }} /> : <div className="judge-rich-text-editor"><div className="judge-rich-text-toolbar"><button type="button" onMouseDown={(event) => { event.preventDefault(); document.execCommand("bold"); }}>Negrita</button><button type="button" onMouseDown={(event) => { event.preventDefault(); document.execCommand("italic"); }}>Cursiva</button><button type="button" onMouseDown={(event) => { event.preventDefault(); document.execCommand("insertUnorderedList"); }}>Lista</button></div><div className="judge-rich-text-input" contentEditable suppressContentEditableWarning dangerouslySetInnerHTML={{ __html: sanitizeConfigRichText(value.rules) }} onInput={(event) => onChange({ ...value, rules: sanitizeConfigRichText(event.currentTarget.innerHTML) })} /></div>}</section>
    <section className="judge-config-section"><div className="judge-config-section-heading"><div><span className="judge-eyebrow">REGLAS PERSONALIZADAS</span><h3>Reglas añadidas por la organización</h3></div></div><ConfigListEditor items={value.customRules} onChange={(next) => onChange({ ...value, customRules: next })} disabled={disabled} itemLabel="regla" placeholder="Título de la regla" /></section>
    <DynamicConfigurationFields value={value} onChange={onChange} disabled={disabled} />
  </div>;
}

function CompetitiveRulesSummary({ game, config }) {
  const completion = configurationCompletion({ ...game, competitiveConfig: config });
  return <div className="judge-config-summary"><div className="judge-config-summary-score"><strong>{completion.complete}/{completion.total}</strong><span>criterios configurados</span></div><PremiumPropertyList items={[["Modalidades", safeArray(game.modality).map((item) => premiumGameModalityLabels[item] || item).join(", ") || "Pendiente"], ["Plataforma", game.platform || safeArray(config.allowedPlatforms).join(", ") || "Pendiente"], ["Restricciones", Object.keys(config.participantConfig || {}).length || Object.keys(config.teamConfig || {}).length ? "Configuradas" : "Pendiente"], ["Partidas", Object.keys(config.defaultMatchConfig || {}).length ? "Configuradas" : "Pendiente"], ["Reglamento", config.rules || safeArray(config.customRules).length ? "Disponible" : "Pendiente"], ["Versión", game.competitiveConfigVersion || 0]]} /></div>;
}

function PremiumReadiness({ game, competitions }) {
  const checks = [
    ["Portada", Boolean(game.cover), "Imagen vertical registrada"],
    ["Banner", Boolean(game.banner), "Imagen horizontal registrada"],
    ["Descripción", Boolean(game.description?.trim()), "Contenido público disponible"],
    ["Reglas competitivas", configurationCompletion(game).complete > 0, `${configurationCompletion(game).complete} de ${configurationCompletion(game).total} criterios configurados`],
    ["Competiciones", competitions.length > 0, "Planificación asociada"],
  ];
  const complete = checks.filter(([, value]) => value).length;
  return (
    <section className="judge-readiness-panel">
      <div className="judge-panel-heading">
        <div>
          <span className="judge-eyebrow">ESTADO DE PREPARACIÓN</span>
          <h2>Centro de preparación</h2>
        </div>
        <strong>{complete}/{checks.length}</strong>
      </div>
      <div className="judge-readiness-list">
        {checks.map(([title, value, text]) => (
          <div className="judge-readiness-row" key={title}>
            <span className={value ? "is-ready" : "is-pending"} aria-hidden="true">{value ? "✓" : "!"}</span>
            <div><strong>{title}</strong><small>{value ? text : "Pendiente de configurar"}</small></div>
          </div>
        ))}
      </div>
      <div className="judge-readiness-progress" aria-label={`${complete} de ${checks.length} requisitos completos`}>
        <span style={{ width: `${Math.round((complete / checks.length) * 100)}%` }} />
      </div>
    </section>
  );
}

function PremiumPublicPreview({ game, competitions }) {
  const competition = competitions[0];
  return (
    <section className="judge-public-preview">
      <div className="judge-panel-heading">
        <div><span className="judge-eyebrow">VISTA PÚBLICA</span><h2>Así lo verán los participantes</h2></div>
      </div>
      <div className="judge-preview-card">
        <div className="judge-preview-hero">{game.banner ? <img src={game.banner} alt="" /> : <span>Banner pendiente</span>}</div>
        <div className="judge-preview-body">
          <div className="judge-preview-cover">{game.cover ? <img src={game.cover} alt="" /> : initials(game.name)}</div>
          <div><strong>{game.name}</strong><small>{game.shortDescription || "Descripción pendiente de publicación."}</small><span>{competition ? label(formatLabels, competition.tournamentFormat) : "Competición pendiente"}</span></div>
        </div>
      </div>
      <p className="judge-help">La vista utiliza únicamente recursos y datos guardados.</p>
    </section>
  );
}

function PremiumGameTabs({ tab, onChange }) {
  return (
    <div className="judge-tabs" role="tablist" aria-label="Secciones del videojuego">
      {[["info", "Vista general"], ["media", "Contenido e imágenes"], ["config", "Reglas competitivas"], ["competitions", "Competiciones"]].map(([key, text]) => (
        <button type="button" role="tab" aria-selected={tab === key} className={tab === key ? "active" : ""} onClick={() => onChange(key)} key={key}>{text}</button>
      ))}
    </div>
  );
}

function PremiumGameEditor({ games, selectedGameId, api, token, notify, onUpdated, onDirtyChange }) {
  const selectedItem = games.find((item) => item.game.id === selectedGameId) || games[0];
  const game = selectedItem?.game;
  const [tab, setTab] = useState("info");
  const [form, setForm] = useState(premiumGameContent(game));
  const [savedForm, setSavedForm] = useState(premiumGameContent(game));
  const [configForm, setConfigForm] = useState(configurationForEditor(game?.competitiveConfig));
  const [savedConfigForm, setSavedConfigForm] = useState(configurationForEditor(game?.competitiveConfig));
  const [contentEditing, setContentEditing] = useState(false);
  const [configEditing, setConfigEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [competitionRows, setCompetitionRows] = useState(safeArray(selectedItem?.competitions));
  const contentDirty = JSON.stringify(form) !== JSON.stringify(savedForm);
  const configDirty = JSON.stringify(configForm) !== JSON.stringify(savedConfigForm);
  const dirty = contentDirty || configDirty;

  useEffect(() => {
    if (!game) return;
    const nextForm = premiumGameContent(game);
    const nextConfig = configurationForEditor(game.competitiveConfig);
    setForm(nextForm); setSavedForm(nextForm); setConfigForm(nextConfig); setSavedConfigForm(nextConfig);
    setContentEditing(false); setConfigEditing(false);
  }, [game?.id]);
  useEffect(() => setCompetitionRows(safeArray(selectedItem?.competitions)), [selectedGameId, selectedItem?.competitions]);
  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);
  useEffect(() => {
    const beforeUnload = (event) => { if (!dirty) return; event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty]);

  if (!game) return <div className="judge-page"><EmptyState title="Todavía no tienes un videojuego asignado" text="Un administrador deberá asignarte un videojuego antes de que puedas gestionar sus recursos." /></div>;

  const assignment = competitionRows.find((item) => item.assignment)?.assignment;
  const assignmentLabel = assignment?.status ? label({ ASSIGNED: "Asignado", INCOMPLETE: "Incompleto" }, assignment.status) : "Asignación activa";
  const modalities = safeArray(game.modality).map((item) => premiumGameModalityLabels[item] || item).join(" / ");
  const changeTab = (next) => { if (next === tab) return; if (dirty && !window.confirm("Hay cambios sin guardar. ¿Deseas cambiar de sección?")) return; setTab(next); };
  const updateGame = (nextGame) => {
    onUpdated(nextGame);
    const nextForm = premiumGameContent(nextGame); const nextConfig = configurationForEditor(nextGame.competitiveConfig);
    setForm(nextForm); setSavedForm(nextForm); setConfigForm(nextConfig); setSavedConfigForm(nextConfig);
  };
  const saveContent = async (event) => {
    event?.preventDefault(); if (!contentDirty) { setContentEditing(false); return; } setSaving(true);
    try { const response = await api(`/judge/games/${game.id}`, { method: "PATCH", body: JSON.stringify({ content: form }) }, token); updateGame(response.data); setContentEditing(false); notify.success("Información del videojuego guardada."); }
    catch (error) { notify.error(error.message); } finally { setSaving(false); }
  };
  const cancelContent = () => { if (contentDirty && !window.confirm("¿Descartar los cambios de contenido?")) return; setForm(savedForm); setContentEditing(false); };
  const saveConfig = async (event) => {
    event?.preventDefault(); if (!configDirty) { setConfigEditing(false); return; }
    const competitiveConfig = compactConfiguration(configForm);
    setSaving(true);
    try { const response = await api(`/judge/games/${game.id}/configuration`, { method: "PATCH", body: JSON.stringify({ competitiveConfig }) }, token); updateGame(response.data); setConfigEditing(false); notify.success("Configuración competitiva guardada."); }
    catch (error) { notify.error(error.message); } finally { setSaving(false); }
  };
  const cancelConfig = () => { if (configDirty && !window.confirm("¿Descartar la configuración pendiente?")) return; setConfigForm(savedConfigForm); setConfigEditing(false); };
  const upload = async (kind, dataUri) => {
    try { const response = await api(`/judge/games/${game.id}/media`, { method: "PATCH", body: JSON.stringify({ kind, dataUri }) }, token); onUpdated(response.data); notify.success(`${kind === "cover" ? "Portada" : "Banner"} actualizada correctamente.`); }
    catch (error) { notify.error(error.message); throw error; }
  };
  const refreshCompetitions = async () => {
    try { const response = await api("/judge/games", {}, token); const fresh = safeArray(response.data).find((item) => item.game?.id === game.id); if (fresh) { setCompetitionRows(safeArray(fresh.competitions)); onUpdated(fresh.game); } }
    catch (error) { notify.error(error.message); }
  };
  const openPublic = () => { if (!game.slug) return; const prefix = window.location.pathname.startsWith("/juegos") ? "/juegos" : ""; window.open(`${prefix}/#game/${encodeURIComponent(game.slug)}`, "_blank", "noopener,noreferrer"); };

  const contentPanel = <section className="judge-surface"><div className="judge-panel-heading"><div><span className="judge-eyebrow">CONTENIDO</span><h2>Información general</h2><p>Consulta la información registrada y edítala cuando sea necesario.</p></div>{!contentEditing ? <button type="button" className="judge-link-button" onClick={() => setContentEditing(true)}>Editar</button> : <div className="judge-panel-actions"><button type="button" className="judge-link-button" onClick={cancelContent}>Cancelar</button><button type="button" className="judge-primary-button" disabled={saving || !contentDirty} onClick={saveContent}>{saving ? "Guardando…" : "Guardar"}</button></div>}</div>{!contentEditing ? <><PremiumPropertyList items={[["Género", game.genre], ["Modalidad", modalities], ["Plataforma", game.platform], ["Estado de asignación", assignmentLabel], ["Competiciones", competitionRows.length]]} /><div className="judge-description-block"><small>Descripción corta</small><p>{game.shortDescription || "Pendiente de publicación"}</p><small>Descripción completa</small><p>{game.description || "Pendiente de publicación"}</p>{game.trailerUrl && <a href={game.trailerUrl} target="_blank" rel="noreferrer">Abrir enlace de presentación</a>}</div></> : <form className="judge-inline-form" onSubmit={saveContent}><label>Descripción corta<input maxLength={300} value={form.shortDescription} onChange={(event) => setForm({ ...form, shortDescription: event.target.value })} /></label><label>Descripción completa<textarea rows="9" maxLength={5000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label><label>Tráiler o enlace de presentación<input type="url" value={form.trailerUrl} onChange={(event) => setForm({ ...form, trailerUrl: event.target.value })} placeholder="Pendiente de publicación" /></label></form>}</section>;

  return <div className="judge-page judge-game-page">
    <header className="judge-game-header"><div><span className="judge-breadcrumb">Mis videojuegos / {game.name}</span><h1>Gestionar videojuego</h1><p>Administra contenido, recursos y preparación competitiva del juego asignado.</p></div><div className="judge-header-actions"><button type="button" className="judge-link-button" disabled={!game.slug} onClick={openPublic}>Vista pública</button><button type="button" className="judge-primary-button" onClick={() => { setTab("info"); setContentEditing(true); }}>Editar juego</button></div></header>
    <section className="judge-game-identity"><div className="judge-game-identity-main"><div className="judge-game-detail-cover">{game.cover ? <img src={game.cover} alt={`Portada de ${game.name}`} /> : initials(game.name)}</div><div className="judge-game-identity-copy"><span className="judge-eyebrow">VIDEOJUEGO ASIGNADO</span><h2>{game.name}</h2><p>{game.genre || "Género pendiente"} · {modalities || "Modalidad pendiente"}{game.platform ? ` · ${game.platform}` : ""}</p><div className="judge-game-badges"><span className="judge-badge is-active">{assignmentLabel}</span><span className="judge-badge">{competitionRows.length} competición{competitionRows.length === 1 ? "" : "es"}</span></div></div></div><PremiumReadiness game={game} competitions={competitionRows} /></section>
    <PremiumGameTabs tab={tab} onChange={changeTab} />
    {tab === "info" && <div className="judge-game-columns"><div className="judge-game-column-main">{contentPanel}<section className="judge-surface"><div className="judge-panel-heading"><div><span className="judge-eyebrow">COMPETICIONES ASOCIADAS</span><h2>Planificación actual</h2></div><button type="button" className="judge-link-button" onClick={() => changeTab("competitions")}>Ver todas</button></div><CompetitionList rows={competitionRows.slice(0, 3)} /></section></div><aside className="judge-game-column-side"><PremiumPublicPreview game={game} competitions={competitionRows} /><PremiumReadiness game={game} competitions={competitionRows} /></aside></div>}
    {tab === "media" && <section className="judge-surface"><div className="judge-panel-heading"><div><span className="judge-eyebrow">RECURSOS MULTIMEDIA</span><h2>Contenido e imágenes</h2><p>Reemplaza los recursos guardados sin alterar los demás datos del videojuego.</p></div></div><div className="judge-media-grid"><MediaField kind="cover" currentUrl={game.cover} onUpload={upload} notify={notify} /><MediaField kind="banner" currentUrl={game.banner} onUpload={upload} notify={notify} /></div>{safeArray(game.gallery).length > 0 && <div className="judge-gallery"><div className="judge-panel-heading"><div><h3>Galería adicional</h3><p>Recursos existentes de solo consulta.</p></div></div><div className="judge-gallery-grid">{safeArray(game.gallery).map((url, index) => <img src={url} alt={`Recurso adicional ${index + 1}`} key={url} />)}</div></div>}</section>}
    {tab === "config" && <section className="judge-surface"><div className="judge-panel-heading"><div><span className="judge-eyebrow">REGLAS DEL VIDEOJUEGO</span><h2>Reglas competitivas</h2><p>Administra el reglamento general sin editar JSON. Las reglas específicas de cada competición siguen separadas.</p></div>{!configEditing ? <button type="button" className="judge-link-button" onClick={() => setConfigEditing(true)}>Editar reglas</button> : <div className="judge-panel-actions"><button type="button" className="judge-link-button" onClick={cancelConfig}>Cancelar</button><button type="button" className="judge-primary-button" disabled={saving || !configDirty} onClick={saveConfig}>{saving ? "Guardando…" : "Guardar"}</button></div>}</div>{configEditing ? <form onSubmit={saveConfig}><CompetitiveRulesEditor game={game} value={configForm} onChange={setConfigForm} disabled={false} /></form> : Object.keys(game.competitiveConfig || {}).length ? <><CompetitiveRulesSummary game={game} config={configForm} /><CompetitiveRulesEditor game={game} value={configForm} onChange={() => {}} disabled /></> : <EmptyState title="Reglas pendientes" text="Todavía no existe una configuración competitiva para este videojuego." />}</section>}
    {tab === "competitions" && <div className="judge-competition-tab"><div className="judge-section-heading"><div><span className="judge-eyebrow">PLANIFICACIÓN</span><h2>Competiciones asociadas</h2><p>Consulta y prepara únicamente las competiciones asignadas a este videojuego.</p></div><CompetitionWizard gameId={game.id} game={game} api={api} token={token} notify={notify} onCreated={(item) => setCompetitionRows((current) => [item, ...current])} /></div><CompetitionList rows={competitionRows} api={api} token={token} notify={notify} onRefresh={refreshCompetitions} /></div>}
  </div>;
}

function ParticipantActions({ row, api, token, gameId, notify, onSaved }) {
  const [attendance, setAttendance] = useState(row.attendance || "PENDING");
  const [eligibility, setEligibility] = useState(row.eligibility || "PENDING");
  const [competitiveStatus, setCompetitiveStatus] = useState(
    row.competitiveStatus || "ELIGIBLE",
  );
  const [reason, setReason] = useState(row.stateReason || "");
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (competitiveStatus === "DISQUALIFIED" && !reason.trim()) {
      notify.error("La descalificación requiere un motivo.");
      return;
    }
    setSaving(true);
    try {
      await api(
        `/judge/games/${gameId}/participants/${encodeURIComponent(row.participantId)}/state`,
        {
          method: "PATCH",
          body: JSON.stringify({
            attendance,
            eligibility,
            competitiveStatus,
            ...(reason.trim() ? { reason: reason.trim() } : {}),
          }),
        },
        token,
      );
      onSaved({
        attendance,
        eligibility,
        competitiveStatus,
        stateReason: reason.trim() || null,
      });
      notify.success("Estado del participante actualizado.");
    } catch (error) {
      notify.error(error.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="judge-participant-actions">
      <select
        value={attendance}
        onChange={(event) => setAttendance(event.target.value)}
        aria-label="Asistencia"
      >
        <option value="PENDING">Pendiente</option>
        <option value="PRESENT">Presente</option>
        <option value="ABSENT">Ausente</option>
      </select>
      <select
        value={eligibility}
        onChange={(event) => setEligibility(event.target.value)}
        aria-label="Elegibilidad"
      >
        <option value="PENDING">Pendiente</option>
        <option value="ELIGIBLE">Elegible</option>
        <option value="REVIEW">Revisar</option>
        <option value="INELIGIBLE">No elegible</option>
      </select>
      <select
        value={competitiveStatus}
        onChange={(event) => setCompetitiveStatus(event.target.value)}
        aria-label="Estado competitivo"
      >
        <option value="ELIGIBLE">Elegible</option>
        <option value="IN_COMPETITION">En competición</option>
        <option value="QUALIFIED">Clasificado</option>
        <option value="ELIMINATED">Eliminado</option>
        <option value="DISQUALIFIED">Descalificado</option>
        <option value="WITHDRAWN">Retirado</option>
      </select>
      {competitiveStatus === "DISQUALIFIED" && (
        <input
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Motivo obligatorio"
        />
      )}
      {
        <button
          type="button"
          className="judge-link-button"
          disabled={saving}
          onClick={save}
        >
          {saving ? "Guardando…" : "Guardar"}
        </button>
      }
    </div>
  );
}
function LegacyParticipantsPage({ api, token, selectedGameId, notify }) {
  const [state, setState] = useState({
    loading: true,
    rows: [],
    pagination: null,
    error: "",
  });
  const [search, setSearch] = useState("");
  useEffect(() => {
    if (!selectedGameId) {
      setState({ loading: false, rows: [], pagination: null, error: "" });
      return undefined;
    }
    let current = true;
    setState((old) => ({ ...old, loading: true, error: "" }));
    const timer = window.setTimeout(() => {
      api(
        `/judge/games/${selectedGameId}/participants?page=1&limit=50${search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ""}`,
        {},
        token,
      )
        .then((response) => {
          if (current)
            setState({
              loading: false,
              rows: response.data || [],
              pagination: response.pagination,
              error: "",
            });
        })
        .catch((error) => {
          if (current)
            setState({
              loading: false,
              rows: [],
              pagination: null,
              error: error.message,
            });
        });
    }, 220);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [api, token, selectedGameId, search]);
  const saveRow = (participantId, updates) =>
    setState((old) => ({
      ...old,
      rows: old.rows.map((row) =>
        row.participantId === participantId ? { ...row, ...updates } : row,
      ),
    }));
  return (
    <div className="judge-page">
      <div className="judge-page-heading">
        <div>
          <span className="judge-eyebrow">PARTICIPANTES</span>
          <h1>Participantes</h1>
          <p>
            Registra asistencia y elegibilidad sin modificar pagos ni
            inscripciones.
          </p>
        </div>
      </div>
      {state.error ? (
        <EmptyState
          title="No se pudieron cargar los participantes"
          text={state.error}
        />
      ) : (
        <section className="judge-section">
          <div className="judge-toolbar">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar participante"
            />
            <span>{state.pagination?.total ?? 0} registros</span>
          </div>
          {state.loading ? (
            <div className="judge-loading">Cargando participantes…</div>
          ) : state.rows.length ? (
            <div className="judge-table-wrap">
              <table className="judge-table">
                <thead>
                  <tr>
                    <th>Participante</th>
                    <th>Equipo</th>
                    <th>Inscripción</th>
                    <th>Asistencia</th>
                    <th>Elegibilidad</th>
                    <th>Estado competitivo</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {state.rows.map((row) => (
                    <tr
                      key={`${row.participantId}-${row.registration_id || row.registrationId}`}
                    >
                      <td>
                        <strong>{row.name || "Sin nombre"}</strong>
                        {row.nickname && <small>{row.nickname}</small>}
                      </td>
                      <td>{row.team_name || row.team?.name || "Individual"}</td>
                      <td>{row.status || "Pendiente"}</td>
                      <td>{row.attendance || "Pendiente"}</td>
                      <td>{row.eligibility || "Pendiente"}</td>
                      <td>{row.competitiveStatus || "Elegible"}</td>
                      <td>
                        <ParticipantActions
                          row={row}
                          api={api}
                          token={token}
                          gameId={selectedGameId}
                          notify={notify}
                          onSaved={(updates) =>
                            saveRow(row.participantId, updates)
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No hay participantes registrados"
              text="No existen inscripciones que coincidan con la búsqueda."
            />
          )}
        </section>
      )}
    </div>
  );
}
const participantAttendanceLabels = { PENDING: "Pendiente", PRESENT: "Presente", ABSENT: "Ausente" };
const participantEligibilityLabels = { PENDING: "Pendiente", ELIGIBLE: "Elegible", REVIEW: "Revisar", INELIGIBLE: "No elegible" };
const participantCompetitiveLabels = { ELIGIBLE: "Elegible", IN_COMPETITION: "En competicion", QUALIFIED: "Clasificado", ELIMINATED: "Eliminado", DISQUALIFIED: "Descalificado", WITHDRAWN: "Retirado" };

function ParticipantAvatar({ row, size = "normal" }) {
  const name = row.name || row.fullName || row.nickname || "Participante";
  const image = row.avatar || row.profileImage?.url || row.photoUrl;
  return <span className={`judge-participant-avatar ${size === "small" ? "is-small" : ""}`}>{image ? <img src={image} alt="" /> : initials(name)}</span>;
}

function ParticipantPill({ value, labels, tone = "" }) {
  const safeValue = value || "PENDING";
  return <span className={`judge-participant-pill ${tone} is-${safeValue.toLowerCase()}`}>{labels[safeValue] || safeValue}</span>;
}

function SkeletonBlock({ className = "", width = "100%" }) {
  return <span className={`judge-skeleton ${className}`} style={{ width }} aria-hidden="true" />;
}

function ParticipantTableSkeleton() {
  return <div className="judge-table-wrap judge-participant-skeleton" aria-hidden="true"><div className="judge-skeleton-table-heading"><SkeletonBlock width="18px" /><SkeletonBlock width="110px" /><SkeletonBlock width="90px" /><SkeletonBlock width="72px" /></div>{Array.from({ length: 6 }, (_, index) => <div className="judge-skeleton-table-row" key={index}><SkeletonBlock className="is-avatar" width="30px" /><div><SkeletonBlock width="min(180px, 65%)" /><SkeletonBlock width="min(110px, 45%)" /></div><SkeletonBlock width="80px" /><SkeletonBlock width="70px" /><SkeletonBlock width="68px" /></div>)}</div>;
}

function ParticipantDrawer({ row, onClose, onUpdate, busy }) {
  const previousFocusRef = useRef(null);
  useEffect(() => {
    if (!row) return undefined;
    previousFocusRef.current = document.activeElement;
    document.querySelector(".judge-participant-drawer .judge-drawer-close")?.focus();
    const handleKeyDown = (event) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", handleKeyDown);
    return () => { document.removeEventListener("keydown", handleKeyDown); previousFocusRef.current?.focus?.(); };
  }, [row, onClose]);
  if (!row) return null;
  const name = row.name || row.fullName || row.nickname || "Participante";
  const teamMembers = readTeamMembers(row.miembros || row.members || row.team?.members);
  const contact = [
    ["Correo", row.email || row.emailAddress],
    ["Telefono", row.phone || row.phoneNumber || row.telefono],
    ["ID competitivo", row.competitiveId || row.playerId],
  ].filter(([, value]) => value);
  const academic = [
    ["Institucion", row.institution || row.university],
    ["Carrera", row.career || row.degree],
    ["Semestre", row.semester],
  ].filter(([, value]) => value);
  return (
    <div className="judge-drawer-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <aside className="judge-participant-drawer" role="dialog" aria-modal="true" aria-label={`Ficha de ${name}`}>
        <header className="judge-drawer-header">
          <div><span className="judge-eyebrow">FICHA DEL PARTICIPANTE</span><h2>{name}</h2><p>{row.team_name || row.team?.name || "Participacion individual"}</p></div>
          <button type="button" className="judge-drawer-close" onClick={onClose} aria-label="Cerrar ficha">×</button>
        </header>
        <div className="judge-drawer-body">
          <div className="judge-participant-profile"><ParticipantAvatar row={row} /><div><strong>{name}</strong><small>{row.nickname || "Alias no disponible"}</small></div></div>
          <section className="judge-drawer-section"><h3>Estados operativos</h3><div className="judge-drawer-fields">
            <label>Asistencia<select value={row.attendance || "PENDING"} disabled={busy} onChange={(event) => onUpdate({ attendance: event.target.value })}>{Object.entries(participantAttendanceLabels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>
            <label>Elegibilidad<select value={row.eligibility || "PENDING"} disabled={busy} onChange={(event) => onUpdate({ eligibility: event.target.value })}>{Object.entries(participantEligibilityLabels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>
            <label>Estado competitivo<select value={row.competitiveStatus || "ELIGIBLE"} disabled={busy} onChange={(event) => onUpdate({ competitiveStatus: event.target.value })}>{Object.entries(participantCompetitiveLabels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>
          </div></section>
          <section className="judge-drawer-section"><h3>Contacto</h3>{contact.length ? <dl className="judge-detail-list">{contact.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl> : <p className="judge-detail-empty">No hay datos de contacto disponibles en la respuesta actual.</p>}</section>
          <section className="judge-drawer-section"><h3>Informacion competitiva</h3><dl className="judge-detail-list"><div><dt>Inscripcion</dt><dd>{row.status || "Pendiente"}</dd></div><div><dt>Equipo</dt><dd>{row.team_name || row.team?.name || "Individual"}</dd></div><div><dt>Ultima actualizacion</dt><dd>{row.updatedAt ? dateLabel(row.updatedAt) : "Sin cambios manuales"}</dd></div></dl></section>
          {teamMembers.length > 0 && <section className="judge-drawer-section"><h3>Integrantes del equipo</h3><ul className="judge-member-list">{teamMembers.map((member, index) => <li key={index}>{typeof member === "string" ? member : member.name || member.fullName || member.nickname || member.id || "Integrante"}</li>)}</ul></section>}
          {academic.length > 0 && <section className="judge-drawer-section"><h3>Datos academicos</h3><dl className="judge-detail-list">{academic.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl></section>}
          <section className="judge-drawer-section"><h3>Notas internas</h3><textarea className="judge-note-input" defaultValue={row.stateReason || ""} placeholder="Añade una nota si necesitas justificar un cambio" onBlur={(event) => { const reason = event.target.value.trim(); if (reason !== String(row.stateReason || "").trim()) onUpdate({ reason }); }} /><p className="judge-note">Solo se conserva la nota que se guarda desde este panel.</p></section>
        </div>
      </aside>
    </div>
  );
}

function csvValue(value) {
  const text = String(value ?? "");
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

function exportParticipants(rows) {
  const headers = ["Participante", "Equipo", "Inscripcion", "Asistencia", "Elegibilidad", "Estado competitivo"];
  const lines = rows.map((row) => [
    row.name || row.fullName || row.nickname || "",
    row.team_name || row.team?.name || "Individual",
    row.status || "",
    participantAttendanceLabels[row.attendance] || row.attendance || "",
    participantEligibilityLabels[row.eligibility] || row.eligibility || "",
    participantCompetitiveLabels[row.competitiveStatus] || row.competitiveStatus || "",
  ].map(csvValue).join(","));
  const blob = new Blob([[`﻿${headers.map(csvValue).join(",")}\n${lines.join("\n")}`]], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "participantes-gamerfest.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function shiftAttendanceStats(stats, from, to, amount = 1) {
  if (!stats || from === to) return stats;
  const keys = { PRESENT: "present", ABSENT: "absent", PENDING: "pending" };
  const next = { ...stats };
  if (keys[from]) next[keys[from]] = Math.max(0, Number(next[keys[from]] || 0) - amount);
  if (keys[to]) next[keys[to]] = Number(next[keys[to]] || 0) + amount;
  return next;
}

function LegacyParticipantsPageV2({ api, token, selectedGameId, selectedGame, notify }) {
  const [state, setState] = useState({ loading: true, rows: [], pagination: null, stats: null, error: "" });
  const [search, setSearch] = useState("");
  const [attendanceTab, setAttendanceTab] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkAttendance, setBulkAttendance] = useState("PRESENT");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [drawerRow, setDrawerRow] = useState(null);
  const [busyParticipant, setBusyParticipant] = useState("");
  const [competitionId, setCompetitionId] = useState("");
  const competitions = safeArray(selectedGame?.competitions);

  useEffect(() => {
    if (!selectedGameId) { setState({ loading: false, rows: [], pagination: null, stats: null, error: "" }); return undefined; }
    let current = true;
    setState((old) => ({ ...old, loading: true, error: "" }));
    const timer = window.setTimeout(() => {
      const query = `/judge/games/${selectedGameId}/participants?page=${page}&limit=50${search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ""}`;
      api(query, {}, token).then((response) => {
        if (current) { setState({ loading: false, rows: response.data || [], pagination: response.pagination, stats: response.stats || null, error: "" }); setSelectedIds([]); }
      }).catch((error) => { if (current) setState({ loading: false, rows: [], pagination: null, stats: null, error: error.message }); });
    }, 250);
    return () => { current = false; window.clearTimeout(timer); };
  }, [api, token, selectedGameId, search, page]);

  const updateLocalRow = (participantId, updates) => setState((old) => {
    const previous = old.rows.find((row) => row.participantId === participantId);
    return { ...old, rows: old.rows.map((row) => row.participantId === participantId ? { ...row, ...updates } : row), stats: shiftAttendanceStats(old.stats, previous?.attendance || "PENDING", updates.attendance || previous?.attendance || "PENDING") };
  });
  const updateParticipant = async (row, updates) => {
    if (updates.competitiveStatus === "DISQUALIFIED" && !String(row.stateReason || "").trim()) { notify.error("La descalificacion requiere una nota interna."); return; }
    setBusyParticipant(row.participantId);
    try {
      const response = await api(`/judge/games/${selectedGameId}/participants/${encodeURIComponent(row.participantId)}/state`, { method: "PATCH", body: JSON.stringify(updates) }, token);
      updateLocalRow(row.participantId, { ...updates, ...(response.data || {}), stateReason: response.data?.reason ?? row.stateReason });
      setDrawerRow((current) => current?.participantId === row.participantId ? { ...current, ...updates, ...(response.data || {}) } : current);
      notify.success("Estado actualizado.");
    } catch (error) { notify.error(error.message); } finally { setBusyParticipant(""); }
  };
  const filteredRows = state.rows.filter((row) => attendanceTab === "ALL" || (row.attendance || "PENDING") === attendanceTab);
  const allVisibleSelected = filteredRows.length > 0 && filteredRows.every((row) => selectedIds.includes(row.participantId));
  const toggleAll = () => setSelectedIds(allVisibleSelected ? selectedIds.filter((id) => !filteredRows.some((row) => row.participantId === id)) : [...new Set([...selectedIds, ...filteredRows.map((row) => row.participantId)])]);
  const applyBulk = async () => {
    if (!selectedIds.length || bulkBusy) return;
    setBulkBusy(true);
    try {
      await api(`/judge/games/${selectedGameId}/participants/bulk-state`, { method: "PATCH", body: JSON.stringify({ participantIds: selectedIds, state: { attendance: bulkAttendance } }) }, token);
      setState((old) => {
        let nextStats = old.stats;
        const rows = old.rows.map((row) => {
          if (!selectedIds.includes(row.participantId)) return row;
          nextStats = shiftAttendanceStats(nextStats, row.attendance || "PENDING", bulkAttendance);
          return { ...row, attendance: bulkAttendance };
        });
        return { ...old, rows, stats: nextStats };
      });
      setSelectedIds([]);
      notify.success("Asistencia actualizada para la seleccion.");
    } catch (error) { notify.error(error.message); } finally { setBulkBusy(false); }
  };
  const stats = state.stats;
  const knownStats = stats || { total: null, present: null, pending: null, absent: null };
  const tabs = [["ALL", "Todos", knownStats.total], ["PRESENT", "Presentes", knownStats.present], ["PENDING", "Pendientes", knownStats.pending], ["ABSENT", "Ausentes", knownStats.absent]];
  return (
    <div className="judge-page judge-participants-page">
      <div className="judge-page-heading"><div><span className="judge-eyebrow">OPERACION EN VIVO</span><h1>Participantes</h1><p>Controla asistencia y elegibilidad de los registros reales del videojuego asignado.</p></div><button type="button" className="judge-link-button" onClick={() => exportParticipants(filteredRows)} disabled={!filteredRows.length}>Exportar CSV</button></div>
      <div className="judge-participant-context">
        <div><span className="judge-eyebrow">VIDEOJUEGO</span><strong>{selectedGame?.game?.name || "Videojuego asignado"}</strong></div>
        {competitions.length > 1 && <label>Competicion<select value={competitionId} onChange={(event) => setCompetitionId(event.target.value)}><option value="">Todas las competiciones</option>{competitions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
      </div>
      <section className="judge-participant-stats">{[["Total", knownStats.total, "total"], ["Presentes", knownStats.present, "present"], ["Pendientes", knownStats.pending, "pending"], ["Ausentes", knownStats.absent, "absent"]].map(([title, value, tone]) => <article key={title} className={`judge-participant-stat is-${tone}`}><small>{title}</small><strong>{value === null ? <SkeletonBlock className="is-stat" width="34px" /> : value}</strong></article>)}</section>
      {competitionId && <p className="judge-data-note">La inscripcion disponible en esta fuente esta asociada al videojuego. La competicion seleccionada se mantiene como contexto de trabajo y no duplica participantes.</p>}
      {state.error ? <EmptyState title="No se pudieron cargar los participantes" text={state.error} /> : <section className="judge-section">
        <div className="judge-participant-toolbar"><div className="judge-search-wrap"><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Buscar por nombre o dato disponible" aria-label="Buscar participantes" /></div><span className="judge-toolbar-count">{state.loading ? <SkeletonBlock width="110px" /> : `${filteredRows.length} visibles de ${state.pagination?.total ?? 0}`}</span></div>
        <div className="judge-participant-tabs">{tabs.map(([value, text, count]) => <button key={value} type="button" className={attendanceTab === value ? "active" : ""} onClick={() => setAttendanceTab(value)}>{text}<b>{count}</b></button>)}</div>
        <div className="judge-bulk-toolbar"><label className="judge-check-label"><input type="checkbox" checked={allVisibleSelected} onChange={toggleAll} /> Seleccionar visibles</label><div className="judge-bulk-actions"><select value={bulkAttendance} onChange={(event) => setBulkAttendance(event.target.value)} aria-label="Asistencia masiva"><option value="PRESENT">Marcar presentes</option><option value="PENDING">Marcar pendientes</option><option value="ABSENT">Marcar ausentes</option></select><button type="button" className="judge-primary-button" onClick={applyBulk} disabled={!selectedIds.length || bulkBusy}>{bulkBusy ? "Actualizando..." : `Aplicar (${selectedIds.length})`}</button></div></div>
        {state.loading ? <ParticipantTableSkeleton /> : filteredRows.length ? <div className="judge-table-wrap"><table className="judge-table judge-participants-table"><thead><tr><th><span className="sr-only">Seleccionar</span></th><th>Participante</th><th>Contacto</th><th>Asistencia</th><th>Elegibilidad</th><th>Estado competitivo</th><th>Acciones</th></tr></thead><tbody>{filteredRows.map((row, index) => { const selected = selectedIds.includes(row.participantId); const busy = busyParticipant === row.participantId; return <tr key={`${row.participantId}-${row.registration_id || row.registrationId || index}`}><td><input type="checkbox" checked={selected} onChange={() => setSelectedIds((ids) => selected ? ids.filter((id) => id !== row.participantId) : [...ids, row.participantId])} aria-label={`Seleccionar ${row.name || "participante"}`} /></td><td><div className="judge-participant-cell"><ParticipantAvatar row={row} size="small" /><span><strong>{row.name || row.fullName || row.nickname || "Sin nombre"}</strong><small>{row.nickname || row.team_name || row.team?.name || "Individual"}</small></span></div></td><td><div className="judge-contact-cell">{row.email || row.phone || row.telefono ? <><span>{row.email || "Correo no disponible"}</span><small>{row.phone || row.telefono || "Telefono no disponible"}</small></> : <small>No disponible</small>}</div></td><td><select className="judge-attendance-select" value={row.attendance || "PENDING"} disabled={busy} onChange={(event) => updateParticipant(row, { attendance: event.target.value })} aria-label={`Asistencia de ${row.name || "participante"}`}>{Object.entries(participantAttendanceLabels).map(([value, text]) => <option key={value} value={text}>{text}</option>)}</select></td><td><ParticipantPill value={row.eligibility} labels={participantEligibilityLabels} /></td><td><ParticipantPill value={row.competitiveStatus} labels={participantCompetitiveLabels} tone="competitive" /></td><td><button type="button" className="judge-link-button judge-detail-button" onClick={() => setDrawerRow(row)}>Ver ficha</button></td></tr>; })}</tbody></table></div> : <EmptyState title="No hay participantes para esta vista" text="No existen inscripciones que coincidan con la busqueda o el filtro seleccionado." />}
        {state.pagination?.totalPages > 1 && <div className="judge-pagination"><button type="button" className="judge-link-button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Anterior</button><span>Pagina {page} de {state.pagination.totalPages}</span><button type="button" className="judge-link-button" disabled={page >= state.pagination.totalPages} onClick={() => setPage((value) => value + 1)}>Siguiente</button></div>}
      </section>}
      <ParticipantDrawer row={drawerRow} onClose={() => setDrawerRow(null)} busy={busyParticipant === drawerRow?.participantId} onUpdate={(updates) => drawerRow && updateParticipant(drawerRow, updates)} />
    </div>
  );
}

function ParticipantsPage({ api, token, selectedGameId, selectedGame, notify }) {
  const [state, setState] = useState({ loading: true, rows: [], pagination: null, stats: null, error: "" });
  const [search, setSearch] = useState("");
  const [attendanceTab, setAttendanceTab] = useState("ALL");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkAttendance, setBulkAttendance] = useState("PRESENT");
  const [bulkBusy, setBulkBusy] = useState(false);
  const [drawerRow, setDrawerRow] = useState(null);
  const [busyParticipant, setBusyParticipant] = useState("");
  const [retryNonce, setRetryNonce] = useState(0);
  useEffect(() => {
    if (!selectedGameId) { setState({ loading: false, rows: [], pagination: null, stats: null, error: "" }); return undefined; }
    let current = true;
    setState({ loading: true, rows: [], pagination: null, stats: null, error: "" });
    const timer = window.setTimeout(() => {
      api(`/judge/games/${selectedGameId}/participants?page=${page}&limit=50${search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ""}`, {}, token).then((response) => { if (current) { setState({ loading: false, rows: safeArray(response.data), pagination: response.pagination || null, stats: response.stats || null, error: "" }); setSelectedIds([]); } }).catch((error) => { if (current) setState({ loading: false, rows: [], pagination: null, stats: null, error: error.message || "No se pudo consultar la información." }); });
    }, 180);
    return () => { current = false; window.clearTimeout(timer); };
  }, [api, token, selectedGameId, page, search, retryNonce]);
  const updateLocalRow = (participantId, updates) => setState((old) => { const previous = old.rows.find((row) => row.participantId === participantId); return { ...old, rows: old.rows.map((row) => row.participantId === participantId ? { ...row, ...updates } : row), stats: shiftAttendanceStats(old.stats, previous?.attendance || "PENDING", updates.attendance || previous?.attendance || "PENDING") }; });
  const updateParticipant = async (row, updates) => {
    if (updates.competitiveStatus === "DISQUALIFIED" && !String(updates.reason || row.stateReason || "").trim()) { notify.error("La descalificación requiere una nota interna."); return; }
    setBusyParticipant(row.participantId);
    try { const response = await api(`/judge/games/${selectedGameId}/participants/${encodeURIComponent(row.participantId)}/state`, { method: "PATCH", body: JSON.stringify(updates) }, token); const next = { ...updates, ...(response.data || {}), stateReason: response.data?.reason ?? updates.reason ?? row.stateReason }; updateLocalRow(row.participantId, next); setDrawerRow((current) => current?.participantId === row.participantId ? { ...current, ...next } : current); notify.success("Estado actualizado."); } catch (error) { notify.error(error.message); } finally { setBusyParticipant(""); }
  };
  const filteredRows = state.rows.filter((row) => attendanceTab === "ALL" || (row.attendance || "PENDING") === attendanceTab);
  const allVisibleSelected = filteredRows.length > 0 && filteredRows.every((row) => selectedIds.includes(row.participantId));
  const toggleAll = () => setSelectedIds(allVisibleSelected ? selectedIds.filter((id) => !filteredRows.some((row) => row.participantId === id)) : [...new Set([...selectedIds, ...filteredRows.map((row) => row.participantId)])]);
  const applyBulk = async () => {
    if (!selectedIds.length || bulkBusy) return;
    setBulkBusy(true);
    try { await api(`/judge/games/${selectedGameId}/participants/bulk-state`, { method: "PATCH", body: JSON.stringify({ participantIds: selectedIds, state: { attendance: bulkAttendance } }) }, token); setState((old) => { let nextStats = old.stats; const rows = old.rows.map((row) => { if (!selectedIds.includes(row.participantId)) return row; nextStats = shiftAttendanceStats(nextStats, row.attendance || "PENDING", bulkAttendance); return { ...row, attendance: bulkAttendance }; }); return { ...old, rows, stats: nextStats }; }); setSelectedIds([]); notify.success("Asistencia actualizada para la selección."); } catch (error) { notify.error(error.message); } finally { setBulkBusy(false); }
  };
  const stats = state.stats;
  const tabs = [["ALL", "Todos", stats?.total], ["PRESENT", "Presentes", stats?.present], ["PENDING", "Pendientes", stats?.pending], ["ABSENT", "Ausentes", stats?.absent]];
  const gameName = selectedGame?.game?.name || selectedGame?.name || "Videojuego asignado";
  return <div className="judge-page judge-participants-page"><div className="judge-page-heading"><div><span className="judge-eyebrow">OPERACIÓN EN VIVO</span><h1>Participantes</h1><p>{gameName} · asistencia y elegibilidad de registros reales.</p></div><button type="button" className="judge-link-button" onClick={() => exportParticipants(filteredRows)} disabled={!filteredRows.length}>Exportar CSV</button></div><section className="judge-participant-stats" aria-label="Resumen de participantes">{[["Total", stats?.total, "total"], ["Presentes", stats?.present, "present"], ["Pendientes", stats?.pending, "pending"], ["Ausentes", stats?.absent, "absent"]].map(([title, value, tone]) => <article key={title} className={`judge-participant-stat is-${tone}`}><small>{title}</small><strong>{value === null || value === undefined ? <SkeletonBlock className="is-stat" width="34px" /> : value}</strong></article>)}</section>{state.error ? <EmptyState title="No se pudieron cargar los participantes" text={state.error} action={<button type="button" className="judge-primary-button" onClick={() => setRetryNonce((value) => value + 1)}>Reintentar</button>} /> : <section className="judge-section"><div className="judge-participant-toolbar"><div className="judge-search-wrap"><span aria-hidden="true">⌕</span><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Buscar por nombre, alias o equipo" aria-label="Buscar participantes" /></div><span className="judge-toolbar-count">{state.loading ? <SkeletonBlock width="110px" /> : `${filteredRows.length} visibles de ${state.pagination?.total ?? 0}`}</span></div><div className="judge-participant-tabs" role="tablist" aria-label="Filtrar por asistencia">{tabs.map(([value, text, count]) => <button key={value} type="button" role="tab" aria-selected={attendanceTab === value} className={attendanceTab === value ? "active" : ""} onClick={() => setAttendanceTab(value)}>{text}<b>{count === null || count === undefined ? "…" : count}</b></button>)}</div>{selectedIds.length > 0 && <div className="judge-bulk-toolbar is-active"><strong>{selectedIds.length} seleccionados</strong><select value={bulkAttendance} onChange={(event) => setBulkAttendance(event.target.value)} aria-label="Asistencia masiva"><option value="PRESENT">Marcar presentes</option><option value="PENDING">Marcar pendientes</option><option value="ABSENT">Marcar ausentes</option></select><button type="button" className="judge-primary-button" onClick={applyBulk} disabled={bulkBusy}>{bulkBusy ? "Actualizando…" : "Aplicar"}</button><button type="button" className="judge-link-button" onClick={() => setSelectedIds([])}>Cancelar</button></div>}{state.loading ? <ParticipantTableSkeleton /> : filteredRows.length ? <div className="judge-table-wrap"><table className="judge-table judge-participants-table"><thead><tr><th><input type="checkbox" checked={allVisibleSelected} onChange={toggleAll} aria-label="Seleccionar participantes visibles" /></th><th>Participante</th><th>Equipo</th><th>Asistencia</th><th>Elegibilidad</th><th>Acción</th></tr></thead><tbody>{filteredRows.map((row, index) => { const selected = selectedIds.includes(row.participantId); const busy = busyParticipant === row.participantId; const teamName = row.team_name || row.teamName || row.team?.name || "Individual"; return <tr key={`${row.participantId}-${row.registration_id || row.registrationId || index}`}><td><input type="checkbox" checked={selected} onChange={() => setSelectedIds((ids) => selected ? ids.filter((id) => id !== row.participantId) : [...ids, row.participantId])} aria-label={`Seleccionar ${row.name || "participante"}`} /></td><td><div className="judge-participant-cell"><ParticipantAvatar row={row} size="small" /><span><strong>{row.name || row.fullName || row.nickname || "Sin nombre"}</strong><small>{row.nickname || "Alias no disponible"}</small></span></div></td><td>{teamName}</td><td><select className="judge-attendance-select" value={row.attendance || "PENDING"} disabled={busy} onChange={(event) => updateParticipant(row, { attendance: event.target.value })} aria-label={`Asistencia de ${row.name || "participante"}`}>{Object.entries(participantAttendanceLabels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></td><td><ParticipantPill value={row.eligibility} labels={participantEligibilityLabels} /></td><td><button type="button" className="judge-link-button judge-detail-button" onClick={() => setDrawerRow(row)}>Ver detalles</button></td></tr>; })}</tbody></table></div> : <EmptyState title={search.trim() || attendanceTab !== "ALL" ? "No hay resultados" : "No hay participantes registrados"} text={search.trim() || attendanceTab !== "ALL" ? "Prueba con otra búsqueda o filtro." : "El videojuego todavía no tiene inscripciones disponibles."} />}{state.pagination?.totalPages > 1 && <div className="judge-pagination"><button type="button" className="judge-link-button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Anterior</button><span>Página {page} de {state.pagination.totalPages}</span><button type="button" className="judge-link-button" disabled={page >= state.pagination.totalPages} onClick={() => setPage((value) => value + 1)}>Siguiente</button></div>}</section>}<ParticipantDrawer row={drawerRow} onClose={() => setDrawerRow(null)} busy={busyParticipant === drawerRow?.participantId} onUpdate={(updates) => drawerRow && updateParticipant(drawerRow, updates)} /></div>;
}

function LegacyCompetitionActions({ item, api, token, notify, onRefresh, onEdit }) {
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const generationSupported = ["SINGLE_ELIMINATION", "ROUND_ROBIN"].includes(item.tournamentFormat);
  const transition =
    item.status === "DRAFT"
      ? "OPEN"
      : item.status === "READY"
        ? "IN_PROGRESS"
        : item.status === "IN_PROGRESS"
          ? "PAUSED"
          : item.status === "PAUSED"
            ? "IN_PROGRESS"
            : null;
  const run = async (path, body, message, method = "POST") => {
    setBusy(true);
    try {
      await api(path, { method, body: JSON.stringify(body || {}) }, token);
      notify.success(message);
      await onRefresh?.();
    } catch (error) {
      notify.error(error.message);
    } finally {
      setBusy(false);
    }
  };
  const cancel = async () => {
    if (!cancelReason.trim()) { notify.error("Indica el motivo de la cancelación."); return; }
    await run(`/judge/competitions/${item.id}/status`, { status: "CANCELLED", reason: cancelReason.trim() }, "Competición cancelada.", "PATCH");
    setCancelOpen(false);
    setCancelReason("");
  };
  const deleteDraft = async () => {
    if (item.status !== "DRAFT" || !window.confirm("¿Eliminar este borrador? Esta acción no se puede deshacer.")) return;
    await run(`/judge/competitions/${item.id}`, null, "Borrador eliminado.", "DELETE");
  };
  const archive = async () => { if (window.confirm("¿Archivar esta competición? Se conservará su historial y dejará de aparecer en los listados habituales.")) await run(`/judge/competitions/${item.id}/archive`, null, "Competición archivada.", "PATCH"); };
  const restore = async () => { if (window.confirm("¿Restaurar esta competición? Su estado competitivo no cambiará automáticamente.")) await run(`/judge/competitions/${item.id}/restore`, null, "Competición restaurada.", "PATCH"); };
  const reopen = async () => { if (window.confirm("Se reabrirá como borrador para revisión; no se activará automáticamente. ¿Continuar?")) await run(`/judge/competitions/${item.id}/reopen`, null, "Competición reabierta como borrador.", "PATCH"); };
  const resetOrganization = async () => { if (window.confirm("Se descartará la organización provisional, conservando la configuración, los inscritos y los resultados protegidos. ¿Continuar?")) await run(`/judge/competitions/${item.id}/organization/reset`, null, "Organización reiniciada."); };
  const duplicate = async () => { if (window.confirm("Se creará una copia en borrador sin inscritos, partidas ni resultados. ¿Continuar?")) await run(`/judge/competitions/${item.id}/duplicate`, null, "Competición duplicada como borrador."); };
  return (
    <span className="judge-competition-actions">
      {item.status === "DRAFT" && onEdit && <button type="button" disabled={busy} onClick={() => onEdit(item)}>Editar</button>}
      {item.status === "DRAFT" && generationSupported && (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            run(
              `/judge/competitions/${item.id}/generate`,
              {},
              "Enfrentamientos generados.",
            )
          }
        >
          Generar
        </button>
      )}
      {item.status === "DRAFT" && <button type="button" disabled={busy} onClick={deleteDraft}>Eliminar borrador</button>}
      {item.status !== "CANCELLED" && item.visibility !== "ARCHIVED" && <button type="button" disabled={busy} onClick={archive}>Archivar</button>}
      {item.visibility === "ARCHIVED" && <button type="button" disabled={busy} onClick={restore}>Restaurar</button>}
      <button type="button" disabled={busy} onClick={duplicate}>Duplicar</button>
      {item.status === "CANCELLED" && <button type="button" disabled={busy} onClick={reopen}>Reabrir como borrador</button>}
      {item.status !== "CANCELLED" && item.status !== "FINISHED" && <button type="button" disabled={busy} onClick={resetOrganization}>Reiniciar organización</button>}
      {transition && (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            run(
              `/judge/competitions/${item.id}/status`,
              { status: transition },
              "Estado actualizado.",
              "PATCH",
            )
          }
        >
          {transition === "IN_PROGRESS"
            ? "Iniciar"
            : transition === "PAUSED"
              ? "Pausar"
              : "Abrir"}
        </button>
      )}
      {!['FINISHED', 'CANCELLED'].includes(item.status) && <button type="button" disabled={busy} onClick={() => setCancelOpen((current) => !current)}>Cancelar</button>}
      {cancelOpen && <span className="judge-cancel-inline"><input value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} maxLength={500} placeholder="Motivo obligatorio" aria-label="Motivo de cancelación" /><button type="button" disabled={busy} onClick={cancel}>{busy ? "Guardando..." : "Confirmar"}</button></span>}
    </span>
  );
}
function LegacyCompetitionList({ rows, api, token, notify, onRefresh, onEdit }) {
  const list = safeArray(rows);
  return list.length ? (
    <div className="judge-competition-list">
      {list.map((item) => (
        <div className="judge-competition-row" key={item.id}>
          <div className="judge-competition-main">
            <span>
              <strong>{item.name}</strong>
              <small>
                {label(formatLabels, item.tournamentFormat)} ·{" "}
                {item.modality === "TEAM" ? "Grupal" : "Individual"}
              </small>
            </span>
            <span
              className={`judge-status status-${String(item.status).toLowerCase()}`}
            >
              {label(statusLabels, item.status)}
            </span>
            <small className="judge-competition-metadata">{item.visibility === "ARCHIVED" ? "Archivada" : "Visible"} · {item.selectedCompetitorsCount ?? 0} competidores · {item.officialMatchesCount ?? 0} partidas · Actualizada {item.lastUpdatedAt ? new Date(item.lastUpdatedAt).toLocaleDateString("es-EC") : "—"}</small>
          </div>
          {api && (
            <LegacyCompetitionActions
              item={item}
              api={api}
              token={token}
              notify={notify}
              onRefresh={onRefresh}
              onEdit={onEdit}
            />
          )}
        </div>
      ))}
    </div>
  ) : (
    <EmptyState
      title="No hay competiciones asignadas"
      text="Las competiciones aparecerán cuando un administrador complete una asignación."
    />
  );
}
const policyAllowed = (item, key) => Boolean(item?.operationPolicy?.[key]?.allowed);
const visibilityLabels = { INTERNAL: 'Interna', PUBLIC: 'Pública', ARCHIVED: 'Archivada' };
const nextStepLabels = { configuration: 'Completar configuración', participants: 'Seleccionar participantes', organization: 'Organizar competición', scheduling: 'Programar partidas', publication: 'Revisar publicación', results: 'Gestionar resultados' };

let lastCompetitionRouteItem = null;
function competitionRoute(next, item) {
  const routeItem = item || lastCompetitionRouteItem;
  const query = routeItem?.id ? `?competitionId=${encodeURIComponent(routeItem.id)}` : '';
  window.location.hash = `#judge/${next}${query}`;
}

function CompetitionContextMenu({ item, api, token, notify, onRefresh }) {
  const [busy, setBusy] = useState(false);
  const run = async (path, body, message, method = 'POST') => {
    if (path.endsWith('/duplicate') && !canDuplicate) return notify.error('La política del ciclo de vida no permite duplicar esta competición.');
    setBusy(true);
    try {
      await api(path, { method, body: JSON.stringify(body || {}) }, token);
      notify.success(message);
      await onRefresh?.();
    } catch (error) { notify.error(error.message); } finally { setBusy(false); }
  };
  const cancel = () => {
    if (!canCancel) return notify.error('La política del ciclo de vida no permite cancelar esta competición.');
    const reason = window.prompt('Motivo obligatorio de cancelación');
    if (reason?.trim()) run(`/judge/competitions/${item.id}/status`, { status: 'CANCELLED', reason: reason.trim() }, 'Competición cancelada.', 'PATCH');
  };
  const policy = item.operationPolicy || {};
  const canDelete = policyAllowed(item, 'canDeleteDraft');
  const canArchive = policyAllowed(item, 'canArchiveCompetition');
  const canRestore = policyAllowed(item, 'canRestoreCompetition');
  const canReset = policyAllowed(item, 'canResetOrganization') && item.organization?.exists;
  const canReopen = policyAllowed(item, 'canReopenCompetition');
  const canCancel = policyAllowed(item, 'canCancelCompetition');
  const canDuplicate = policyAllowed(item, 'canDuplicateCompetition');
  return <details className="judge-competition-menu"><summary aria-label={`Más acciones para ${item.name}`}>⋯</summary><div className="judge-competition-menu-panel">
    {canReset && <button type="button" disabled={busy} onClick={() => run(`/judge/competitions/${item.id}/organization/reset`, null, 'Organización reiniciada.')}>Reiniciar organización</button>}
    {canDelete && <button type="button" disabled={busy} onClick={() => window.confirm('¿Eliminar este borrador? Esta acción no se puede deshacer.') && run(`/judge/competitions/${item.id}`, null, 'Borrador eliminado.', 'DELETE')}>Eliminar borrador</button>}
    {canArchive && <button type="button" disabled={busy} onClick={() => window.confirm('¿Archivar esta competición? Se conservará su historial.') && run(`/judge/competitions/${item.id}/archive`, null, 'Competición archivada.', 'PATCH')}>Archivar</button>}
    {canRestore && <button type="button" disabled={busy} onClick={() => run(`/judge/competitions/${item.id}/restore`, null, 'Competición restaurada.', 'PATCH')}>Restaurar</button>}
    {canReopen && <button type="button" disabled={busy} onClick={() => window.confirm('Se reabrirá como borrador para revisión. ¿Continuar?') && run(`/judge/competitions/${item.id}/reopen`, null, 'Competición reabierta como borrador.', 'PATCH')}>Reabrir como borrador</button>}
    {item.status !== 'CANCELLED' && !['FINISHED', 'CANCELLED'].includes(item.status) && <button type="button" disabled={busy} onClick={cancel}>Cancelar competición</button>}
    {item.status !== 'CANCELLED' && item.status !== 'FINISHED' && <button type="button" disabled={busy} onClick={() => window.confirm('¿Duplicar esta competición como borrador?') && run(`/judge/competitions/${item.id}/duplicate`, null, 'Competición duplicada como borrador.')}>Duplicar</button>}
  </div></details>;
}

function CompetitionActions({ item, api, token, notify, onRefresh, onEdit }) {
  lastCompetitionRouteItem = item;
  const canEdit = policyAllowed(item, 'canEditConfiguration') || item.status === 'DRAFT';
  const canOrganize = policyAllowed(item, 'canSelectParticipants') || policyAllowed(item, 'canEditOrganization') || policyAllowed(item, 'canSaveDraft');
  const next = item.progress?.nextStep;
  const primary = next === 'participants' || next === 'organization' ? { label: nextStepLabels[next], action: () => competitionRoute('organize') } : next === 'scheduling' ? { label: nextStepLabels.scheduling, action: () => competitionRoute('agenda') } : next === 'publication' ? { label: nextStepLabels.publication, action: () => competitionRoute('organize') } : next === 'results' ? { label: nextStepLabels.results, action: () => competitionRoute('results') } : canEdit ? { label: 'Editar configuración', action: () => onEdit ? onEdit(item) : competitionRoute('competitions') } : canOrganize ? { label: 'Organizar', action: () => competitionRoute('organize') } : { label: 'Consultar', action: () => competitionRoute('matches') };
  const primaryAction = primary.action;
  primary.action = () => { lastCompetitionRouteItem = item; primaryAction(); };
  const secondary = primary.label === 'Editar' && canOrganize ? { label: 'Organizar', action: () => { lastCompetitionRouteItem = item; competitionRoute('organize'); } } : null;
  return <div className="judge-competition-actions"><button type="button" className="judge-primary-button judge-competition-primary" onClick={primary.action}>{primary.label}</button>{secondary && <button type="button" className="judge-link-button judge-competition-secondary" onClick={secondary.action}>{secondary.label}</button>}<CompetitionContextMenu item={item} api={api} token={token} notify={notify} onRefresh={onRefresh} /></div>;
}

function CompetitionPreparation({ progress }) {
  const stages = safeArray(progress?.stages);
  if (!stages.length) return <span className="judge-progress-empty">Preparación pendiente de consultar</span>;
  return <div className="judge-competition-progress" aria-label={`Preparación ${progress.completed} de ${progress.total}`}><div className="judge-progress-bar"><span style={{ width: `${Math.round((Number(progress.completed || 0) / Math.max(1, Number(progress.total || 1))) * 100)}%` }} /></div><span><strong>{progress.completed}/{progress.total}</strong> · {nextStepLabels[progress.nextStep] || progress.nextLabel}</span><div className="judge-progress-stages">{stages.filter((stage) => stage.required).map((stage) => <span className={stage.ready ? 'is-ready' : ''} key={stage.key} title={stage.label}>{stage.ready ? '✓' : '○'} {stage.label}</span>)}</div></div>;
}

function LegacyCompetitionListV2({ rows, api, token, notify, onRefresh, onEdit, compact = false }) {
  const list = safeArray(rows);
  if (!list.length) return <EmptyState title="No hay competiciones en esta vista" text="Crea una competición o cambia los filtros para consultar el historial." />;
  return <div className={`judge-competition-list ${compact ? 'is-compact' : ''}`}>
    {list.map((item) => <article className="judge-competition-row" key={item.id}>
      <div className="judge-competition-main"><div className="judge-competition-title"><strong>{item.name}</strong><span>{label(formatLabels, item.tournamentFormat)} · {item.modality === 'TEAM' ? 'Grupal' : 'Individual'}</span></div><div className="judge-competition-badges"><span className={`judge-status status-${String(item.status).toLowerCase()}`}>{label(statusLabels, item.status)}</span><span className={`judge-visibility is-${String(item.visibility || 'INTERNAL').toLowerCase()}`}>{visibilityLabels[item.visibility] || 'Interna'}</span></div><dl className="judge-competition-facts"><div><dt>Competidores</dt><dd>{item.selectedCompetitorsCount ?? 0} seleccionados</dd></div><div><dt>Partidas</dt><dd>{item.officialMatchesCount ?? 0} oficiales</dd></div><div><dt>Organización</dt><dd>{item.organization?.exists ? `${item.organization.nodeCount || 0} nodos` : 'Sin borrador'}</dd></div><div><dt>Actualización</dt><dd>{item.lastUpdatedAt ? dateLabel(item.lastUpdatedAt) : 'Pendiente'}</dd></div></dl><CompetitionPreparation progress={item.progress} /></div>
      {api && <CompetitionActions item={item} api={api} token={token} notify={notify} onRefresh={onRefresh} onEdit={onEdit} />}
    </article>)}
  </div>;
}

const canEditCompetitionV2 = (item) => !item?.archivedAt && (policyAllowed(item, 'canEditConfiguration') || item?.status === 'DRAFT');
const historicalCompetitionV2 = (item) => Boolean(item?.archivedAt) || ['CANCELLED', 'FINISHED'].includes(item?.status);
const auditLabelsV2 = { COMPETITION_CREATED: 'Competición creada', PARTICIPANTS_ASSIGNED: 'Participantes organizados', ORGANIZATION_SAVED: 'Organización guardada', ORGANIZATION_PUBLISHED: 'Organización publicada', ORGANIZATION_RESET: 'Organización reiniciada', MATCHES_GENERATED: 'Enfrentamientos generados', COMPETITION_ARCHIVED: 'Competición archivada', COMPETITION_RESTORED: 'Competición restaurada', COMPETITION_REOPENED: 'Competición reabierta', COMPETITION_DUPLICATED: 'Competición duplicada' };

function CompetitionDetailsDrawerV2({ item, api, token, onClose, onEdit }) {
  const [tab, setTab] = useState('summary');
  const [details, setDetails] = useState(item);
  const [activity, setActivity] = useState(null);
  const closeButtonRef = useRef(null);
  useEffect(() => {
    const previousFocus = document.activeElement;
    let active = true;
    const onKeyDown = (event) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKeyDown);
    requestAnimationFrame(() => closeButtonRef.current?.focus());
    Promise.all([api(`/judge/competitions/${item.id}`, {}, token).catch(() => null), api(`/judge/competitions/${item.id}/audit`, {}, token).catch(() => null)]).then(([detailResponse, activityResponse]) => {
      if (!active) return;
      const fresh = detailResponse?.data?.competition || detailResponse?.competition;
      if (fresh) setDetails((current) => ({ ...current, ...fresh, selectedCompetitorsCount: fresh.selectedCompetitorsCount ?? current.selectedCompetitorsCount, officialMatchesCount: fresh.officialMatchesCount ?? current.officialMatchesCount, progress: current.progress }));
      setActivity(activityResponse ? safeArray(activityResponse.data) : []);
    });
    return () => { active = false; document.removeEventListener('keydown', onKeyDown); previousFocus?.focus?.(); };
  }, [api, item.id, token]);
  const historical = historicalCompetitionV2(details);
  const configuration = details.competitiveConfiguration || details.competitiveConfig || {};
  const phases = safeArray(configuration.phases).map((phase) => phase.name || phase.label).filter(Boolean);
  const progress = details.progress;
  const nextStep = historical ? 'Consulta histórica' : nextStepLabels[progress?.nextStep] || progress?.nextLabel || 'Pendiente de consultar';
  const edit = () => { onClose(); onEdit?.(details); };
  return <div className="judge-competition-drawer-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><aside className="judge-competition-details-drawer" role="dialog" aria-modal="true" aria-labelledby="competition-details-title"><header className="judge-competition-details-header"><div className="judge-competition-details-heading"><span className="judge-competition-format-icon"><Icon name={formatIconNames[details.tournamentFormat]} size={20} /></span><div><span className="judge-eyebrow">DETALLE DE COMPETICIÓN</span><h2 id="competition-details-title">{details.name}</h2><p>{label(formatLabels, details.tournamentFormat)} · {details.modality === 'TEAM' ? 'Grupal' : 'Individual'}</p></div></div><button ref={closeButtonRef} type="button" className="judge-drawer-close" onClick={onClose} aria-label="Cerrar detalles"><Icon name="x" size={19} /></button></header><nav className="judge-competition-details-tabs" role="tablist" aria-label="Detalles de la competición">{[['summary', 'Resumen', 'trophy'], ['rules', 'Reglas', 'list-ordered'], ['activity', 'Actividad', 'history']].map(([key, text, icon]) => <button type="button" key={key} role="tab" aria-selected={tab === key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}><Icon name={icon} size={15} />{text}</button>)}</nav><div className="judge-competition-details-body">
    {tab === 'summary' && <section className="judge-details-section"><div className="judge-details-status-line"><span className={`judge-status status-${String(details.status).toLowerCase()}`}>{label(statusLabels, details.status)}</span><span className={`judge-visibility is-${String(details.visibility || 'INTERNAL').toLowerCase()}`}>{visibilityLabels[details.visibility] || 'Interna'}</span></div><dl className="judge-details-list"><div><dt>Formato</dt><dd>{label(formatLabels, details.tournamentFormat)}</dd></div><div><dt>Modalidad</dt><dd>{details.modality === 'TEAM' ? 'Grupal' : 'Individual'}</dd></div><div><dt>Competidores</dt><dd>{details.selectedCompetitorsCount ?? 'No disponible'} seleccionados</dd></div><div><dt>Partidas oficiales</dt><dd>{details.officialMatchesCount ?? 'No disponible'}</dd></div><div><dt>Organización</dt><dd>{details.organization?.exists ? `${details.organization.nodeCount || 0} elementos · ${details.organization.status || 'Borrador'}` : 'Sin organización'}</dd></div></dl><div className="judge-details-progress"><div className="judge-details-progress-heading"><strong>Preparación</strong><span>{progress ? `${progress.completed}/${progress.total}` : 'Pendiente'}</span></div>{progress && <div className="judge-progress-bar"><span style={{ width: `${Math.round((Number(progress.completed || 0) / Math.max(1, Number(progress.total || 1))) * 100)}%` }} /></div>}<p>{nextStep}</p></div></section>}
    {tab === 'rules' && <section className="judge-details-section"><dl className="judge-details-list"><div><dt>Estructura</dt><dd>{label(formatLabels, details.tournamentFormat)}</dd></div><div><dt>Fases</dt><dd>{phases.length ? phases.join(' · ') : 'No especificadas'}</dd></div><div><dt>Sistema de puntuación</dt><dd>{label({ DIRECT_RESULT: 'Resultado directo', GAME_WINS: 'Partidas ganadas', ROUND_WINS: 'Rondas ganadas', MAP_WINS: 'Mapas ganados', AGGREGATE_SCORE: 'Marcador acumulado', TARGET_SCORE: 'Puntuación objetivo', BATTLE_ROYALE_POINTS: 'Puntos por posición', WIN_DRAW_LOSS: 'Victoria, empate y derrota' }, details.scoringEngine)}</dd></div><div><dt>Formato de serie</dt><dd>{configuration.defaultMatchConfig?.bestOf ? `Mejor de ${configuration.defaultMatchConfig.bestOf}` : 'No especificado'}</dd></div><div><dt>Desempates</dt><dd>{safeArray(configuration.scoringConfig?.tieBreakers || configuration.tieBreakers).length ? safeArray(configuration.scoringConfig?.tieBreakers || configuration.tieBreakers).join(' · ') : 'No especificados'}</dd></div><div><dt>Cupo</dt><dd>{details.capacity?.effectiveLimit ?? details.maxParticipants ?? 'Sin límite verificado'}</dd></div>{details.modality === 'TEAM' && <div><dt>Composición de equipos</dt><dd>{configuration.teamConfig?.playersPerTeam ? `${configuration.teamConfig.playersPerTeam} titulares · ${configuration.teamConfig.maxSubstitutes || 0} suplentes` : 'No especificada'}</dd></div>}</dl><div className="judge-details-rules"><h3>Reglamento adicional</h3><p>{details.rules || 'No hay reglamento adicional registrado.'}</p></div></section>}
    {tab === 'activity' && <section className="judge-details-section"><dl className="judge-details-list"><div><dt>Creación</dt><dd>{dateLabel(details.createdAt)}</dd></div><div><dt>Última actualización</dt><dd>{dateLabel(details.lastUpdatedAt)}</dd></div></dl>{activity === null ? <p className="judge-details-empty">Cargando actividad…</p> : activity.length ? <ol className="judge-activity-list">{activity.map((entry) => <li key={entry._id || `${entry.action}-${entry.createdAt}`}><span className="judge-activity-dot"><Icon name="history" size={14} /></span><div><strong>{auditLabelsV2[entry.action] || 'Cambio registrado'}</strong><p>{entry.reason || 'Actualización de la competición.'}</p><small>{dateLabel(entry.createdAt)}{entry.actorId?.username ? ` · ${entry.actorId.username}` : ''}</small></div></li>)}</ol> : <p className="judge-details-empty">No hay actividad registrada para esta competición.</p>}</section>}
  </div><footer className="judge-competition-details-footer"><button type="button" className="judge-link-button" onClick={onClose}>Cerrar</button>{canEditCompetitionV2(details) && <button type="button" className="judge-primary-button" onClick={edit}>Editar configuración</button>}</footer></aside></div>;
}

function CompetitionContextMenuV2({ item, api, token, notify, onRefresh, onDetails, onEdit }) {
  const [busy, setBusy] = useState(false);
  const menuRef = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [opensUp, setOpensUp] = useState(false);
  useEffect(() => {
    if (!menuOpen) { setOpensUp(false); return undefined; }
    const updatePlacement = () => {
      const details = menuRef.current;
      const summary = details?.querySelector('summary');
      const panel = details?.querySelector('.judge-competition-menu-panel');
      if (!details?.open || !summary || !panel) return;
      const summaryRect = summary.getBoundingClientRect();
      const spaceBelow = window.innerHeight - summaryRect.bottom;
      const panelHeight = panel.getBoundingClientRect().height;
      setOpensUp(spaceBelow < panelHeight + 12 && summaryRect.top > spaceBelow);
    };
    const frame = window.requestAnimationFrame(updatePlacement);
    window.addEventListener('resize', updatePlacement);
    window.addEventListener('scroll', updatePlacement, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', updatePlacement);
      window.removeEventListener('scroll', updatePlacement, true);
    };
  }, [menuOpen]);
  const run = async (path, body, message, method = 'POST') => { setBusy(true); try { await api(path, { method, body: JSON.stringify(body || {}) }, token); notify.success(message); await onRefresh?.(); } catch (error) { notify.error(error.message); } finally { setBusy(false); } };
  const canDelete = policyAllowed(item, 'canDeleteDraft');
  const canArchive = policyAllowed(item, 'canArchiveCompetition');
  const canRestore = policyAllowed(item, 'canRestoreCompetition');
  const canReset = policyAllowed(item, 'canResetOrganization') && item.organization?.exists;
  const canReopen = policyAllowed(item, 'canReopenCompetition');
  const canCancel = policyAllowed(item, 'canCancelCompetition');
  const canDuplicate = policyAllowed(item, 'canDuplicateCompetition');
  const cancel = () => { const reason = window.prompt('Motivo obligatorio de cancelación'); if (reason?.trim()) run(`/judge/competitions/${item.id}/status`, { status: 'CANCELLED', reason: reason.trim() }, 'Competición cancelada.', 'PATCH'); };
  return <details ref={menuRef} onToggle={(event) => setMenuOpen(event.currentTarget.open)} className={opensUp ? 'judge-competition-menu is-open-up' : 'judge-competition-menu'}><summary aria-label={`Más acciones para ${item.name}`}><Icon name="ellipsis-vertical" size={18} /></summary><div className="judge-competition-menu-panel"><button type="button" disabled={busy} onClick={onDetails}>Ver detalles</button>{canEditCompetitionV2(item) && <button type="button" disabled={busy} onClick={() => onEdit?.(item)}>Editar configuración</button>}{canReset && <button type="button" disabled={busy} onClick={() => run(`/judge/competitions/${item.id}/organization/reset`, null, 'Organización reiniciada.')}>Reiniciar organización</button>}{canRestore && <button type="button" disabled={busy} onClick={() => run(`/judge/competitions/${item.id}/restore`, null, 'Competición restaurada.', 'PATCH')}>Restaurar</button>}{canReopen && <button type="button" disabled={busy} onClick={() => window.confirm('Se reabrirá como borrador para revisión. ¿Continuar?') && run(`/judge/competitions/${item.id}/reopen`, null, 'Competición reabierta como borrador.', 'PATCH')}>Reabrir como borrador</button>}{canDuplicate && <button type="button" disabled={busy} onClick={() => window.confirm('¿Duplicar esta competición como borrador?') && run(`/judge/competitions/${item.id}/duplicate`, null, 'Competición duplicada como borrador.')}>Duplicar</button>}{(canArchive || canDelete || canCancel) && <div className="judge-menu-divider" />}{canArchive && <button type="button" disabled={busy} onClick={() => window.confirm('¿Archivar esta competición? Se conservará su historial.') && run(`/judge/competitions/${item.id}/archive`, null, 'Competición archivada.', 'PATCH')}>Archivar</button>}{canDelete && <button type="button" disabled={busy} onClick={() => window.confirm('¿Eliminar este borrador? Esta acción no se puede deshacer.') && run(`/judge/competitions/${item.id}`, null, 'Borrador eliminado.', 'DELETE')}>Eliminar borrador</button>}{canCancel && <button type="button" disabled={busy} onClick={cancel}>Cancelar competición</button>}</div></details>;
}

function CompetitionActionsV2({ item, api, token, notify, onRefresh, onEdit, onDetails }) {
  lastCompetitionRouteItem = item;
  const canEdit = canEditCompetitionV2(item);
  const canSelect = policyAllowed(item, 'canSelectParticipants');
  const canOrganize = policyAllowed(item, 'canEditOrganization') || policyAllowed(item, 'canSaveDraft');
  const canSchedule = policyAllowed(item, 'canScheduleMatch');
  const canPublish = policyAllowed(item, 'canPublishOrganization');
  const next = item.progress?.nextStep;
  const historical = historicalCompetitionV2(item);
  let primary = { label: 'Ver detalles', action: onDetails };
  if (!historical && next === 'participants' && canSelect) primary = { label: nextStepLabels.participants, action: () => competitionRoute('organize') };
  else if (!historical && next === 'organization' && canOrganize) primary = { label: nextStepLabels.organization, action: () => competitionRoute('organize') };
  else if (!historical && next === 'scheduling' && canSchedule) primary = { label: nextStepLabels.scheduling, action: () => competitionRoute('agenda') };
  else if (!historical && next === 'publication' && canPublish) primary = { label: nextStepLabels.publication, action: () => competitionRoute('organize') };
  else if (item.status === 'FINISHED') primary = { label: 'Ver resultados', action: () => competitionRoute('results') };
  else if (['IN_PROGRESS', 'PAUSED'].includes(item.status)) primary = { label: 'Ver partidas', action: () => competitionRoute('matches') };
  else if (canEdit) primary = { label: 'Editar configuración', action: () => onEdit ? onEdit(item) : competitionRoute('competitions') };
  else if (!historical && canOrganize) primary = { label: 'Organizar', action: () => competitionRoute('organize') };
  const primaryAction = () => { lastCompetitionRouteItem = item; primary.action?.(); };
  const secondary = primary.label === 'Editar configuración' && canOrganize ? { label: 'Organizar', action: () => { lastCompetitionRouteItem = item; competitionRoute('organize'); } } : null;
  return <div className="judge-competition-actions"><button type="button" className="judge-primary-button judge-competition-primary" onClick={primaryAction}>{primary.label}</button>{secondary && <button type="button" className="judge-link-button judge-competition-secondary" onClick={secondary.action}>{secondary.label}</button>}<CompetitionContextMenuV2 item={item} api={api} token={token} notify={notify} onRefresh={onRefresh} onDetails={onDetails} onEdit={onEdit} /></div>;
}

function CompetitionList({ rows, api, token, notify, onRefresh, onEdit, compact = false }) {
  const list = safeArray(rows);
  const [details, setDetails] = useState(null);
  if (!list.length) return <EmptyState title="No hay competiciones en esta vista" text="Crea una competición o cambia los filtros para consultar el historial." />;
  return <><div className={`judge-competition-list ${compact ? 'is-compact' : ''}`}>{list.map((item) => <article className="judge-competition-row" key={item.id}><button type="button" className="judge-competition-main" onClick={() => api && setDetails(item)} disabled={!api}><span className="judge-competition-format-icon"><Icon name={formatIconNames[item.tournamentFormat]} size={19} /></span><span className="judge-competition-copy"><strong>{item.name}</strong><span>{label(formatLabels, item.tournamentFormat)} · {item.modality === 'TEAM' ? 'Grupal' : 'Individual'}</span></span><span className={`judge-status status-${String(item.status).toLowerCase()}`}>{label(statusLabels, item.status)}</span><Icon name="chevron-right" size={17} /></button>{api && <CompetitionActionsV2 item={item} api={api} token={token} notify={notify} onRefresh={onRefresh} onEdit={onEdit} onDetails={() => setDetails(item)} />}</article>)}</div>{details && api && <CompetitionDetailsDrawerV2 item={details} api={api} token={token} onClose={() => setDetails(null)} onEdit={onEdit} />}</>;
}

function LegacyNewCompetitionForm({ gameId, api, token, notify, onCreated }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    name: "",
    modality: "INDIVIDUAL",
    tournamentFormat: "SINGLE_ELIMINATION",
    competitionType: "DUEL",
    scoringEngine: "DIRECT_RESULT",
    scoringSystem: "SINGLE_ELIMINATION",
    eventMode: "PRESENCIAL",
    logistics: {},
  });
  const [saving, setSaving] = useState(false);
  const setLogistics = (key, value) =>
    setForm((current) => ({
      ...current,
      logistics: { ...(current.logistics || {}), [key]: value },
    }));
  if (!open)
    return (
      <button
        type="button"
        className="judge-primary-button"
        onClick={() => setOpen(true)}
      >
        Nueva competición
      </button>
    );
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await api(
        `/judge/games/${gameId}/competitions`,
        { method: "POST", body: JSON.stringify(form) },
        token,
      );
      notify.success(response.message);
      setOpen(false);
      onCreated(response.data);
    } catch (error) {
      notify.error(error.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="judge-editor judge-new-competition" onSubmit={save}>
      <div className="judge-section-heading">
        <div>
          <span className="judge-eyebrow">NUEVA COMPETICIÓN</span>
          <h2>Información inicial</h2>
        </div>
        <button
          type="button"
          className="judge-link-button"
          onClick={() => setOpen(false)}
        >
          Cancelar
        </button>
      </div>
      <label>
        Nombre
        <input
          required
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
        />
      </label>
      <div className="judge-form-grid">
        <label>
          Modalidad
          <select
            value={form.modality}
            onChange={(event) =>
              setForm({
                ...form,
                modality: event.target.value,
                competitionType:
                  event.target.value === "TEAM" ? "TEAM_VS_TEAM" : "DUEL",
              })
            }
          >
            <option value="INDIVIDUAL">Individual</option>
            <option value="TEAM">Grupal</option>
          </select>
        </label>
        <label>
          Formato
          <select
            value={form.tournamentFormat}
            onChange={(event) =>
              setForm({ ...form, tournamentFormat: event.target.value })
            }
          >
            <option value="SINGLE_ELIMINATION">Eliminación directa</option>
            <option value="POINTS_TABLE">Tabla de posiciones</option>
            <option value="ROUND_ROBIN">Todos contra todos</option>
            <option value="GROUPS">Fase de grupos</option>
            <option value="GROUPS_AND_BRACKET">Grupos y eliminatoria</option>
            <option value="DOUBLE_ELIMINATION">Doble eliminación</option>
            <option value="BATTLE_ROYALE">Battle Royale</option>
          </select>
        </label>
        <label>
          Motor de puntuación
          <select
            value={form.scoringEngine}
            onChange={(event) =>
              setForm({ ...form, scoringEngine: event.target.value })
            }
          >
            <option value="DIRECT_RESULT">Resultado directo</option>
            <option value="BATTLE_ROYALE_POINTS">Puntos por posición</option>
            <option value="WIN_DRAW_LOSS">Victoria, empate y derrota</option>
          </select>
        </label>
      </div>
      <div className="judge-form-grid">
        <label>
          Modalidad del evento
          <select
            value={form.eventMode}
            onChange={(event) =>
              setForm({ ...form, eventMode: event.target.value })
            }
          >
            <option value="PRESENCIAL">Presencial</option>
            <option value="VIRTUAL">Virtual</option>
            <option value="HIBRIDA">Híbrida</option>
          </select>
        </label>
        {(form.eventMode === "PRESENCIAL" || form.eventMode === "HIBRIDA") && (
          <label>
            Ubicación o indicaciones
            <input
              value={form.logistics?.location || ""}
              onChange={(event) => setLogistics("location", event.target.value)}
              placeholder="Pendiente de configurar"
            />
          </label>
        )}
        {(form.eventMode === "VIRTUAL" || form.eventMode === "HIBRIDA") && (
          <label>
            Plataforma virtual
            <input
              value={form.logistics?.platform || ""}
              onChange={(event) => setLogistics("platform", event.target.value)}
              placeholder="Discord, Meet, Teams…"
            />
          </label>
        )}
      </div>
      <button type="submit" className="judge-primary-button" disabled={saving}>
        {saving ? "Creando…" : "Crear borrador"}
      </button>
    </form>
  );
}
function NewCompetitionForm({ gameId, api, token, notify, onCreated }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionId, setSuggestionId] = useState("");
  const [form, setForm] = useState({
    name: "",
    eventMode: "PRESENCIAL",
    modality: "INDIVIDUAL",
    competitionType: "DUEL",
    tournamentFormat: "SINGLE_ELIMINATION",
    scoringEngine: "DIRECT_RESULT",
    scoringSystem: "SINGLE_ELIMINATION",
    maxParticipants: null,
    rules: "",
    logistics: {},
    competitiveConfig: { participantConfig: {}, teamConfig: {}, defaultMatchConfig: {} },
  });
  useEffect(() => {
    if (!open || !gameId) return;
    api(`/judge/games/${gameId}/templates`, {}, token).then((response) => setSuggestions(safeArray(response.data))).catch(() => setSuggestions([]));
  }, [api, gameId, open, token]);
  const setConfig = (key, value) => setForm((current) => ({ ...current, competitiveConfig: { ...(current.competitiveConfig || {}), [key]: value } }));
  const setNestedConfig = (key, field, value) => setConfig(key, { ...(form.competitiveConfig?.[key] || {}), [field]: value === "" || value === null || value === undefined ? null : Number(value) });
  useEffect(() => { if (form.tournamentFormat === "ROUND_ROBIN" && form.scoringSystem !== "POINTS") setForm((current) => ({ ...current, scoringSystem: "POINTS" })); }, [form.tournamentFormat, form.scoringSystem]);
  const applySuggestion = (templateId) => {
    setSuggestionId(templateId);
    const template = suggestions.find((item) => String(item._id) === String(templateId));
    if (!template) return;
    setForm((current) => ({ ...current, modality: template.modality, competitionType: template.competitionType, tournamentFormat: template.tournamentFormat || "SINGLE_ELIMINATION", scoringEngine: template.scoringEngine || "DIRECT_RESULT", scoringSystem: template.tournamentFormat === "POINTS_TABLE" ? "POINTS" : template.tournamentFormat === "GROUPS" ? "GROUPS" : "SINGLE_ELIMINATION", maxParticipants: template.participantConfig?.maxEntries ?? template.participantConfig?.exactEntries ?? null, rules: safeArray(template.rules).join("\n"), competitiveConfig: { participantConfig: template.participantConfig || {}, teamConfig: template.teamConfig || {}, defaultMatchConfig: template.defaultMatchConfig || {}, phaseOverrides: template.phaseOverrides || [], punctualityMinutes: template.punctualityMinutes ?? null, scoringConfig: template.scoringConfig || {}, evidenceConfig: template.evidenceConfig || {}, pendingDecisions: template.pendingDecisions || [] } }));
  };
  const close = () => { if (saving) return; setOpen(false); setStep(1); setSuggestionId(""); };
  const save = async (event) => {
    event.preventDefault();
    if (step < 5) { setStep((current) => current + 1); return; }
    if (!form.name.trim()) { notify.error("Ingresa el nombre de la competición."); setStep(1); return; }
    setSaving(true);
    try { const response = await api(`/judge/games/${gameId}/competitions`, { method: "POST", body: JSON.stringify({ ...form, name: form.name.trim(), maxParticipants: form.maxParticipants === "" ? null : form.maxParticipants ? Number(form.maxParticipants) : null }) }, token); notify.success(response.message); onCreated(response.data); close(); }
    catch (error) { notify.error(error.message); }
    finally { setSaving(false); }
  };
  if (!open) return <button type="button" className="judge-primary-button" onClick={() => setOpen(true)}>Nueva competición</button>;
  return <div className="judge-dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && close()}><form className="judge-competition-drawer" onSubmit={save} role="dialog" aria-modal="true" aria-label="Organizar nueva competición">
    <header className="judge-competition-drawer-header"><div><span className="judge-eyebrow">ORGANIZAR COMPETICIÓN</span><h2>{form.name || "Nueva competición"}</h2><p>Se guardará como borrador y no quedará vinculada a ninguna plantilla.</p></div><button type="button" className="judge-link-button" onClick={close}>Cerrar</button></header>
    <div className="judge-wizard-steps">{["General", "Participación", "Formato", "Reglamento", "Revisión"].map((item, index) => <span className={step === index + 1 ? "active" : step > index + 1 ? "done" : ""} key={item}>{index + 1}. {item}</span>)}</div>
     <div className="judge-competition-drawer-body">
       
      {step === 1 && <section className="judge-wizard-section"><h3>Información general</h3><label className="judge-config-field">Nombre de la competición<input required minLength="3" maxLength="120" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><label className="judge-config-field">Modo de batalla<input value={form.competitiveConfig?.battleMode || ""} placeholder="Nombre definido por la organización" onChange={(event) => setConfig("battleMode", event.target.value)} /></label><label className="judge-config-field">Descripción del modo<textarea rows="3" value={form.competitiveConfig?.battleDescription || ""} onChange={(event) => setConfig("battleDescription", event.target.value)} /></label><label className="judge-config-field">Configuración sugerida (opcional)<select value={suggestionId} onChange={(event) => applySuggestion(event.target.value)}><option value="">Crear desde cero</option>{suggestions.map((item) => <option value={item._id} key={item._id}>{item.name} · v{item.version}</option>)}</select></label></section>}
      {step === 2 && <section className="judge-wizard-section"><h3>Modo y participación</h3><div className="judge-config-grid"><label className="judge-config-field">Modalidad<select value={form.modality} onChange={(event) => setForm({ ...form, modality: event.target.value, competitionType: event.target.value === "TEAM" ? "TEAM_VS_TEAM" : "DUEL" })}><option value="INDIVIDUAL">Individual</option><option value="TEAM">Parejas o equipos</option></select></label><label className="judge-config-field">Tipo de competición<select value={form.competitionType} onChange={(event) => setForm({ ...form, competitionType: event.target.value })}><option value="DUEL">Duelo</option><option value="TEAM_VS_TEAM">Equipo contra equipo</option><option value="BATTLE_ROYALE">Battle royale</option><option value="FREE_FOR_ALL">Todos contra todos</option></select></label><ConfigNumberField label="Capacidad mínima" value={form.competitiveConfig?.participantConfig?.minEntries} onChange={(value) => setNestedConfig("participantConfig", "minEntries", value)} /><ConfigNumberField label="Capacidad máxima" value={form.maxParticipants ?? form.competitiveConfig?.participantConfig?.maxEntries} onChange={(value) => { setForm((current) => ({ ...current, maxParticipants: value })); setNestedConfig("participantConfig", "maxEntries", value); }} />{form.modality === "TEAM" && <><ConfigNumberField label="Titulares por equipo" value={form.competitiveConfig?.teamConfig?.playersPerTeam} onChange={(value) => setNestedConfig("teamConfig", "playersPerTeam", value)} /><ConfigNumberField label="Suplentes por equipo" value={form.competitiveConfig?.teamConfig?.maxSubstitutes} onChange={(value) => setNestedConfig("teamConfig", "maxSubstitutes", value)} /></>}</div></section>}
      {step === 3 && <section className="judge-wizard-section"><h3>Formato y sistema de puntuación</h3><label className="judge-config-field">Formato competitivo<select value={form.tournamentFormat} onChange={(event) => setForm({ ...form, tournamentFormat: event.target.value })}><option value="SINGLE_ELIMINATION">Eliminación directa</option><option value="ROUND_ROBIN">Todos contra todos</option><option value="GROUPS">Fase de grupos</option><option value="GROUPS_AND_BRACKET">Grupos y eliminatoria</option><option value="DOUBLE_ELIMINATION">Doble eliminación</option><option value="BATTLE_ROYALE">Battle Royale</option><option value="POINTS_TABLE">Tabla de puntos</option></select><small>{form.tournamentFormat === "ROUND_ROBIN" ? "Una partida por cada cruce único." : form.tournamentFormat === "BATTLE_ROYALE" ? "Lobbies multi-competidor con posiciones y métricas." : form.tournamentFormat === "GROUPS_AND_BRACKET" ? "Clasificación de grupos conectada a un cuadro." : "La estructura se generará y validará con datos reales del servidor."}</small></label><label className="judge-config-field">Motor de puntuación<select value={form.scoringEngine} onChange={(event) => setForm({ ...form, scoringEngine: event.target.value })}><option value="DIRECT_RESULT">Resultado directo</option><option value="GAME_WINS">Partidas ganadas</option><option value="ROUND_WINS">Rondas ganadas</option><option value="MAP_WINS">Mapas ganados</option><option value="AGGREGATE_SCORE">Marcador acumulado</option><option value="TARGET_SCORE">Puntuación objetivo</option><option value="BATTLE_ROYALE_POINTS">Puntos por posición</option><option value="WIN_DRAW_LOSS">Victoria, empate y derrota</option></select></label><div className="judge-config-grid"><ConfigNumberField label="Mejor de (BO)" value={form.competitiveConfig?.defaultMatchConfig?.bestOf} onChange={(value) => setNestedConfig("defaultMatchConfig", "bestOf", value)} /><ConfigNumberField label="Victorias necesarias" value={form.competitiveConfig?.defaultMatchConfig?.winsRequired} onChange={(value) => setNestedConfig("defaultMatchConfig", "winsRequired", value)} /><ConfigNumberField label="Objetivo de puntuación" value={form.competitiveConfig?.defaultMatchConfig?.targetScore} onChange={(value) => setNestedConfig("defaultMatchConfig", "targetScore", value)} /></div></section>}
      {step === 4 && <section className="judge-wizard-section"><h3>Reglamento y restricciones</h3><div className="judge-config-grid"><label className="judge-config-field">Modalidad del evento<select value={form.eventMode} onChange={(event) => setForm({ ...form, eventMode: event.target.value })}><option value="PRESENCIAL">Presencial</option><option value="VIRTUAL">Virtual</option><option value="HIBRIDA">Híbrida</option></select></label><label className="judge-config-field">Ubicación o plataforma<input value={form.logistics?.location || form.logistics?.platform || ""} onChange={(event) => setForm({ ...form, logistics: { ...(form.logistics || {}), [form.eventMode === "VIRTUAL" ? "platform" : "location"]: event.target.value } })} placeholder="Pendiente de configurar" /></label></div><label className="judge-config-field">Reglamento general<textarea rows="8" value={form.rules} onChange={(event) => setForm({ ...form, rules: event.target.value })} placeholder="Escribe únicamente reglas confirmadas por la organización." /></label></section>}
      {step === 5 && <section className="judge-wizard-section"><h3>Revisión del borrador</h3><dl className="judge-property-list"><div><dt>Competición</dt><dd>{form.name || "Pendiente"}</dd></div><div><dt>Modo</dt><dd>{form.competitiveConfig?.battleMode || "Pendiente"}</dd></div><div><dt>Modalidad</dt><dd>{form.modality === "TEAM" ? "Parejas o equipos" : "Individual"}</dd></div><div><dt>Formato</dt><dd>{formatLabels[form.tournamentFormat] || form.tournamentFormat}</dd></div><div><dt>Puntuación</dt><dd>{form.scoringEngine}</dd></div><div><dt>Sugerencia aplicada</dt><dd>{suggestionId ? "Sí, editable" : "No; creada desde cero"}</dd></div></dl><p className="judge-help">Se creará como borrador. Los requisitos de publicación y generación se validarán posteriormente con datos reales.</p></section>}
    </div>
    <footer className="judge-competition-drawer-footer"><button type="button" className="judge-link-button" onClick={() => step > 1 ? setStep((current) => current - 1) : close()}>{step > 1 ? "Atrás" : "Cancelar"}</button><button type="submit" className="judge-primary-button" disabled={saving}>{saving ? "Guardando…" : step < 5 ? "Continuar" : "Crear borrador"}</button></footer>
  </form></div>;
}
function CompetitionsPage({ rows, api, token, notify, selectedGameId, selectedGame: selectedGameProp }) {
  const bySelectedGame = (items) => safeArray(items).filter((item) => {
    if (!selectedGameId) return true;
    const itemGameId = item.game?.id || item.gameId?._id || item.gameId?.id || item.gameId;
    return String(itemGameId || "") === String(selectedGameId);
  });
  const [list, setList] = useState(() => bySelectedGame(rows));
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [view, setView] = useState("active");
  const selectedGameRecord = selectedGameProp || safeArray(rows).find((item) => String(item.game?.id || item.gameId?._id || item.gameId?.id || item.gameId || "") === String(selectedGameId));
  const selectedGame = selectedGameRecord?.game || selectedGameRecord;
  useEffect(() => setList(bySelectedGame(rows)), [rows, selectedGameId]);
  const refresh = () =>
    api("/judge/competitions", {}, token)
      .then((response) => setList(bySelectedGame(response.data)))
      .catch((error) => notify.error(error.message));
  const terminal = new Set(["FINISHED", "CANCELLED"]);
  const historyRows = list.filter((item) => terminal.has(item.status) || item.visibility === "ARCHIVED");
  const activeRows = list.filter((item) => !terminal.has(item.status) && item.visibility !== "ARCHIVED");
  const visibleRows = (view === "history" ? historyRows : activeRows).filter((item) => {
    const matchesSearch = !search.trim() || `${item.name || ""} ${item.tournamentFormat || ""} ${item.status || ""}`.toLowerCase().includes(search.trim().toLowerCase());
    const matchesStatus = statusFilter === "ALL" || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });
  const externalRegistrations = selectedGameRecord?.stats?.totalEligibleParticipants ?? selectedGameRecord?.stats?.totalEligibleTeams ?? selectedGameRecord?.stats?.totalRegistrations ?? selectedGame?.stats?.totalEligibleParticipants ?? selectedGame?.stats?.totalEligibleTeams ?? selectedGame?.stats?.totalRegistrations ?? null;
  const summary = [
    ["Total", list.length],
    ["En preparación", activeRows.filter((item) => ["DRAFT", "OPEN", "CHECK_IN", "READY"].includes(item.status)).length],
    ["Publicadas", list.filter((item) => item.visibility === "PUBLIC").length],
    ["En curso", list.filter((item) => ["IN_PROGRESS", "PAUSED"].includes(item.status)).length],
    ...(externalRegistrations !== null && externalRegistrations !== undefined ? [["Inscripciones", externalRegistrations]] : []),
  ];
  return (
    <div className="judge-page">
      <div className="judge-page-heading">
        <div>
          <span className="judge-eyebrow">COMPETICIONES ASIGNADAS</span>
          <h1>Competiciones</h1>
          <p>Configura y prepara competiciones del videojuego seleccionado.</p>
        </div>
        <CompetitionWizard
          gameId={selectedGameId}
          game={selectedGame}
          api={api}
          token={token}
          notify={notify}
          onCreated={(item) => { setList((current) => editing ? current.map((row) => row.id === item.id ? item : row) : bySelectedGame([item, ...current])); if (editing) setEditing(null); }}
          competition={editing}
          onClose={() => setEditing(null)}
        />
      </div>
      <section className="judge-competition-directory-summary" aria-label="Resumen de competiciones">
        {summary.map(([labelText, value]) => <div className="judge-competition-directory-stat" key={labelText}><small>{labelText}</small><strong>{value}</strong></div>)}
      </section>
      <section className="judge-competition-directory-toolbar" aria-label="Filtros de competiciones">
        <label className="judge-search-field"><span>Buscar</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nombre o formato" /></label>
        <label><span>Estado</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="ALL">Todos</option>{Object.entries(statusLabels).filter(([key]) => key !== "SCHEDULED" && key !== "PREPARING" && key !== "APPEAL").map(([key, text]) => <option value={key} key={key}>{text}</option>)}</select></label>
        <div className="judge-competition-view-tabs" role="tablist" aria-label="Vista de competiciones"><button type="button" className={view === "active" ? "active" : ""} onClick={() => setView("active")} role="tab" aria-selected={view === "active"}>Activas y preparación <span>{activeRows.length}</span></button><button type="button" className={view === "history" ? "active" : ""} onClick={() => setView("history")} role="tab" aria-selected={view === "history"}>Historial <span>{historyRows.length}</span></button></div>
      </section>
      <section className="judge-section">
        <CompetitionList
          rows={visibleRows}
          api={api}
          token={token}
          notify={notify}
          onRefresh={refresh}
          onEdit={setEditing}
        />
      </section>
    </div>
  );
}
function OrganizeCompetitionPage({ competitions, selectedGameId, api, token, notify }) {
  const gameCompetitions = safeArray(competitions).filter((item) => String(item.game?.id || item.gameId?._id || item.gameId?.id || item.gameId || "") === String(selectedGameId));
  const [competitionId, setCompetitionId] = useState("");
  const [search, setSearch] = useState("");
  const [state, setState] = useState({ loading: false, saving: false, rows: [], selectedIds: [], total: 0, assignedCount: 0, maxParticipants: null, error: "" });
  const selectedCompetition = gameCompetitions.find((item) => item.id === competitionId) || gameCompetitions[0];
  const generationSupported = ["SINGLE_ELIMINATION", "ROUND_ROBIN"].includes(selectedCompetition?.tournamentFormat);
  useEffect(() => { setCompetitionId(selectedCompetition?.id || ""); }, [selectedGameId, competitions]);
  useEffect(() => {
    if (!selectedCompetition?.id) { setState((current) => ({ ...current, rows: [], selectedIds: [], total: 0, assignedCount: 0, error: "" })); return undefined; }
    let active = true;
    setState((current) => ({ ...current, loading: true, error: "" }));
    api(`/judge/competitions/${selectedCompetition.id}/participants${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ""}`, {}, token).then((response) => { if (active) { const selectedIds = safeArray(response.assignedParticipantIds).map(String); setState({ loading: false, saving: false, rows: safeArray(response.data), selectedIds, total: Number(response.total || 0), assignedCount: Number(response.assignedCount || selectedIds.length), maxParticipants: response.maxParticipants ?? null, error: "" }); } }).catch((error) => { if (active) setState((current) => ({ ...current, loading: false, error: error.message })); });
    return () => { active = false; };
  }, [api, selectedCompetition?.id, search, token]);
  const toggle = (participantId) => setState((current) => { const selected = new Set(current.selectedIds); if (selected.has(participantId)) selected.delete(participantId); else selected.add(participantId); return { ...current, selectedIds: [...selected], rows: current.rows.map((row) => row.participantId === participantId ? { ...row, assigned: selected.has(participantId) } : row) }; });
  const save = async () => {
    if (!selectedCompetition?.id) return;
    const participantIds = state.selectedIds;
    setState((current) => ({ ...current, saving: true }));
    try { const response = await api(`/judge/competitions/${selectedCompetition.id}/participants`, { method: "PUT", body: JSON.stringify({ participantIds }) }, token); const selectedIds = safeArray(response.assignedParticipantIds).map(String); setState((current) => ({ ...current, saving: false, rows: safeArray(response.data), selectedIds, total: Number(response.total || current.total), assignedCount: Number(response.assignedCount || selectedIds.length), maxParticipants: response.maxParticipants ?? current.maxParticipants })); notify.success(response.message || "Participantes organizados correctamente."); }
    catch (error) { setState((current) => ({ ...current, saving: false })); notify.error(error.message); }
  };
  const generate = async () => {
    if (!selectedCompetition?.id) return;
    if (!generationSupported) { notify.warning("Este formato todavía no tiene un generador operativo."); return; }
    try { const response = await api(`/judge/competitions/${selectedCompetition.id}/generate`, { method: "POST", body: JSON.stringify({ participantIds: state.selectedIds }) }, token); notify.success(`${response.message || "Enfrentamientos generados correctamente."} ${response.data?.participantCount ? `Participantes: ${response.data.participantCount}.` : ""}`); }
    catch (error) { notify.error(error.message); }
  };
  return <div className="judge-page judge-organize-page"><div className="judge-page-heading"><div><span className="judge-eyebrow">ORGANIZACIÓN</span><h1>Organizar competición</h1><p>Selecciona participantes reales de la competición del videojuego activo y prepara su estructura.</p></div><div className="judge-panel-actions"><button type="button" className="judge-primary-button" disabled={!selectedCompetition || state.saving || !state.assignedCount} onClick={generate}>Generar eliminatoria</button><button type="button" className="judge-primary-button" disabled={!selectedCompetition || state.saving} onClick={save}>{state.saving ? "Guardando…" : "Guardar selección"}</button></div></div>{!gameCompetitions.length ? <EmptyState title="Sin competiciones para este videojuego" text="Crea primero un borrador desde Competiciones." /> : <><section className="judge-organize-toolbar"><label className="judge-config-field">Competición<select value={selectedCompetition?.id || ""} onChange={(event) => setCompetitionId(event.target.value)}>{gameCompetitions.map((item) => <option key={item.id} value={item.id}>{item.name} · {label(statusLabels, item.status)}</option>)}</select></label><label className="judge-config-field">Buscar participantes<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nombre, alias o equipo" /></label><div className="judge-organize-count"><strong>{state.assignedCount}</strong><span>asignados{state.maxParticipants ? ` de ${state.maxParticipants}` : ""}</span></div></section><section className="judge-surface judge-organize-surface">{state.error ? <EmptyState title="No se pudieron cargar los participantes" text={state.error} /> : state.loading ? <div className="judge-loading">Cargando participantes…</div> : state.rows.length ? <div className="judge-organize-list">{state.rows.map((row, index) => <label className={row.assigned ? "judge-organize-row selected" : "judge-organize-row"} key={row.participantId}><input type="checkbox" checked={Boolean(row.assigned)} onChange={() => toggle(row.participantId)} /><span className="judge-participant-avatar is-small">{row.avatar ? <img src={row.avatar} alt="" /> : initials(row.name)}</span><span className="judge-organize-person"><strong>{index + 1}. {row.name}</strong><small>{row.nickname || row.teamName || "Participante"}</small></span><span className={row.eligible ? "judge-organize-status eligible" : "judge-organize-status"}>{row.eligible ? "Elegible" : "Pendiente"}</span></label>)}</div> : <EmptyState title="No hay participantes disponibles" text="La respuesta del servicio no contiene registros para esta competición." />}</section></>}</div>;
}
function MatchesPage({ api, token, notify }) {
  const [state, setState] = useState({ loading: true, rows: [], error: "" });
  useEffect(() => {
    let current = true;
    api("/judge/matches?page=1&limit=100", {}, token)
      .then((response) => {
        if (current)
          setState({ loading: false, rows: response.data || [], error: "" });
      })
      .catch((error) => {
        if (current)
          setState({ loading: false, rows: [], error: error.message });
      });
    return () => {
      current = false;
    };
  }, [api, token]);
  return (
    <div className="judge-page">
      <div className="judge-page-heading">
        <div>
          <span className="judge-eyebrow">AGENDA OPERATIVA</span>
          <h1>Partidas</h1>
          <p>Enfrentamientos vinculados a tus competiciones asignadas.</p>
        </div>
      </div>
      <section className="judge-section">
        {state.error ? (
          <EmptyState
            title="No se pudieron cargar las partidas"
            text={state.error}
          />
        ) : state.loading ? (
          <div className="judge-loading">Cargando partidas…</div>
        ) : state.rows.length ? (
          <MatchTable rows={state.rows} api={api} token={token} notify={notify} onSaved={(saved) => setState((current) => ({ ...current, rows: current.rows.map((row) => row._id === saved._id ? saved : row) }))} />
        ) : (
          <EmptyState
            title="No hay partidas disponibles"
            text="Todavía no existen enfrentamientos persistidos para tus competiciones."
          />
        )}
      </section>
    </div>
  );
}
function ResultsPage({ api, token }) {
  const [state, setState] = useState({ loading: true, rows: [], error: "" });
  useEffect(() => {
    let current = true;
    api("/judge/matches?page=1&limit=100", {}, token)
      .then((response) => {
        if (current)
          setState({ loading: false, rows: response.data || [], error: "" });
      })
      .catch((error) => {
        if (current)
          setState({ loading: false, rows: [], error: error.message });
      });
    return () => {
      current = false;
    };
  }, [api, token]);
  return (
    <div className="judge-page">
      <div className="judge-page-heading">
        <div>
          <span className="judge-eyebrow">RESULTADOS PERSISTIDOS</span>
          <h1>Resultados</h1>
          <p>
            Consulta únicamente resultados guardados en tus competiciones
            asignadas.
          </p>
        </div>
      </div>
      <section className="judge-section">
        {state.error ? (
          <EmptyState
            title="No se pudieron cargar los resultados"
            text={state.error}
          />
        ) : state.loading ? (
          <div className="judge-loading">Cargando resultados…</div>
        ) : state.rows.length ? (
          <MatchTable rows={state.rows} api={api} token={token} onSaved={(saved) => setState((current) => ({ ...current, rows: current.rows.map((row) => row._id === saved._id ? saved : row) }))} />
        ) : (
          <EmptyState
            title="No hay resultados todavía"
            text="Los resultados aparecerán cuando existan partidas finalizadas con marcador persistido."
          />
        )}
      </section>
    </div>
  );
}
function SpacesPage({ api, token, notify, competitions }) {
  const [filters, setFilters] = useState({
    date: new Date().toISOString().slice(0, 10),
    starts: "09:00",
    ends: "11:00",
    buildingId: "",
    minCapacity: "",
    type: "",
  });
  const [state, setState] = useState({
    loading: true,
    rooms: [],
    buildings: [],
    error: "",
  });
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [reservation, setReservation] = useState({
    tournamentId: "",
    notes: "",
  });
  const [saving, setSaving] = useState(false);
  const load = () => {
    const startsAt = new Date(
      `${filters.date}T${filters.starts}:00`,
    ).toISOString();
    const endsAt = new Date(`${filters.date}T${filters.ends}:00`).toISOString();
    if (new Date(startsAt) >= new Date(endsAt)) {
      notify.error("La hora final debe ser posterior a la inicial.");
      return;
    }
    setState((old) => ({ ...old, loading: true, error: "" }));
    Promise.all([
      api(
        `/spaces/rooms?startsAt=${encodeURIComponent(startsAt)}&endsAt=${encodeURIComponent(endsAt)}${filters.buildingId ? `&buildingId=${filters.buildingId}` : ""}${filters.minCapacity ? `&minCapacity=${filters.minCapacity}` : ""}${filters.type ? `&type=${encodeURIComponent(filters.type)}` : ""}`,
        {},
        token,
      ),
      api("/spaces/buildings", {}, token),
    ])
      .then(([rooms, buildings]) =>
        setState({
          loading: false,
          rooms: rooms.data || [],
          buildings: buildings.data || [],
          error: "",
        }),
      )
      .catch((error) =>
        setState({
          loading: false,
          rooms: [],
          buildings: [],
          error: error.message,
        }),
      );
  };
  useEffect(() => {
    load();
  }, [
    filters.date,
    filters.starts,
    filters.ends,
    filters.buildingId,
    filters.minCapacity,
    filters.type,
  ]);
  const submit = async (event) => {
    event.preventDefault();
    if (!selectedRoom || !reservation.tournamentId) {
      notify.error("Selecciona una competición y un aula disponible.");
      return;
    }
    setSaving(true);
    try {
      const startsAt = new Date(
        `${filters.date}T${filters.starts}:00`,
      ).toISOString();
      const endsAt = new Date(
        `${filters.date}T${filters.ends}:00`,
      ).toISOString();
      const response = await api(
        "/spaces/reservations",
        {
          method: "POST",
          body: JSON.stringify({
            roomId: selectedRoom.id,
            tournamentId: reservation.tournamentId,
            startsAt,
            endsAt,
            notes: reservation.notes || null,
          }),
        },
        token,
      );
      notify.success(response.message);
      setSelectedRoom(null);
      setReservation({ tournamentId: "", notes: "" });
      load();
    } catch (error) {
      notify.error(error.message);
    } finally {
      setSaving(false);
    }
  };
  const grouped = state.rooms.reduce((map, room) => {
    const key =
      room.building?.id ||
      room.building?._id ||
      room.building?.code ||
      "sin-bloque";
    const current = map.get(key) || { building: room.building, rooms: [] };
    current.rooms.push(room);
    map.set(key, current);
    return map;
  }, new Map());
  return (
    <div className="judge-page">
      <div className="judge-page-heading">
        <div>
          <span className="judge-eyebrow">ORGANIZACIÓN</span>
          <h1>Espacios y aulas</h1>
          <p>
            Consulta la disponibilidad global y solicita un aula para una
            competición asignada.
          </p>
        </div>
      </div>
      <section className="judge-editor judge-space-filters">
        <div className="judge-form-grid">
          <label>
            Fecha
            <input
              type="date"
              value={filters.date}
              onChange={(event) =>
                setFilters({ ...filters, date: event.target.value })
              }
            />
          </label>
          <label>
            Hora inicial
            <input
              type="time"
              value={filters.starts}
              onChange={(event) =>
                setFilters({ ...filters, starts: event.target.value })
              }
            />
          </label>
          <label>
            Hora final
            <input
              type="time"
              value={filters.ends}
              onChange={(event) =>
                setFilters({ ...filters, ends: event.target.value })
              }
            />
          </label>
          <label>
            Bloque
            <select
              value={filters.buildingId}
              onChange={(event) =>
                setFilters({ ...filters, buildingId: event.target.value })
              }
            >
              <option value="">Todos los bloques</option>
              {state.buildings.map((building) => (
                <option value={building._id} key={building._id}>
                  {building.code} · {building.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Capacidad mínima
            <input
              type="number"
              min="1"
              value={filters.minCapacity}
              onChange={(event) =>
                setFilters({ ...filters, minCapacity: event.target.value })
              }
              placeholder="Sin especificar"
            />
          </label>
          <label>
            Tipo de espacio
            <input
              value={filters.type}
              onChange={(event) =>
                setFilters({ ...filters, type: event.target.value })
              }
              placeholder="Todos"
            />
          </label>
        </div>
      </section>
      {state.error ? (
        <EmptyState
          title="No se pudieron consultar las aulas"
          text={state.error}
        />
      ) : state.loading ? (
        <div className="judge-loading">Consultando disponibilidad…</div>
      ) : (
        <div className="judge-space-groups">
          {[...grouped.values()].map((group) => (
            <section
              className="judge-section judge-space-group"
              key={group.building?._id || group.building?.code || "empty"}
            >
              <div className="judge-section-heading">
                <div>
                  <span className="judge-eyebrow">BLOQUE</span>
                  <h2>
                    {group.building?.code || "Sin bloque"} ·{" "}
                    {group.building?.name || "Pendiente"}
                  </h2>
                </div>
                <span className="judge-toolbar-count">
                  {
                    group.rooms.filter(
                      (room) => room.availability === "AVAILABLE",
                    ).length
                  }{" "}
                  disponibles
                </span>
              </div>
              <div className="judge-room-grid">
                {group.rooms.map((room) => (
                  <article
                    className={`judge-room-card ${room.availability === "AVAILABLE" ? "available" : "unavailable"}`}
                    key={room.id}
                  >
                    <div>
                      <strong>{room.code}</strong>
                      <small>
                        {room.type || "Tipo pendiente"} ·{" "}
                        {room.capacity
                          ? `${room.capacity} personas`
                          : "Capacidad pendiente"}
                      </small>
                    </div>
                    <span className="judge-room-status">
                      {room.availability === "AVAILABLE"
                        ? "Disponible"
                        : room.operationalStatus !== "ENABLED"
                          ? "No habilitada"
                          : "Ocupada"}
                    </span>
                    <p>
                      {[
                        room.computerCount != null
                          ? `${room.computerCount} equipos`
                          : null,
                        room.internetAvailable === true ? "Internet" : null,
                        room.projectorAvailable === true ? "Proyector" : null,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Equipamiento pendiente de configurar"}
                    </p>
                    {room.availability === "AVAILABLE" && (
                      <button
                        type="button"
                        className="judge-link-button"
                        onClick={() => setSelectedRoom(room)}
                      >
                        Solicitar aula
                      </button>
                    )}
                  </article>
                ))}
              </div>
            </section>
          ))}
          {!grouped.size && (
            <EmptyState
              title="No hay aulas registradas"
              text="El catálogo de espacios debe ser configurado por un administrador."
            />
          )}
        </div>
      )}
      {selectedRoom && (
        <div className="judge-modal-backdrop">
          <form className="judge-modal judge-editor" onSubmit={submit}>
            <div className="judge-section-heading">
              <div>
                <span className="judge-eyebrow">SOLICITUD DE RESERVA</span>
                <h2>{selectedRoom.code}</h2>
              </div>
              <button
                type="button"
                className="judge-link-button"
                onClick={() => setSelectedRoom(null)}
              >
                Cerrar
              </button>
            </div>
            <p className="judge-help">
              {filters.date} · {filters.starts}–{filters.ends}. Las solicitudes
              quedan pendientes de aprobación administrativa.
            </p>
            <label>
              Competición
              <select
                required
                value={reservation.tournamentId}
                onChange={(event) =>
                  setReservation({
                    ...reservation,
                    tournamentId: event.target.value,
                  })
                }
              >
                <option value="">Seleccionar competición</option>
                {safeArray(competitions).map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Observaciones
              <input
                value={reservation.notes}
                onChange={(event) =>
                  setReservation({ ...reservation, notes: event.target.value })
                }
                placeholder="Opcional"
              />
            </label>
            <button
              type="submit"
              className="judge-primary-button"
              disabled={saving}
            >
              {saving ? "Enviando…" : "Enviar solicitud"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function AgendaPage({ api, token, competitions }) {
  const [state, setState] = useState({
    loading: true,
    reservations: [],
    matches: [],
    error: "",
  });
  const [gameId, setGameId] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all([
      api("/spaces/reservations", {}, token),
      api("/judge/matches?page=1&limit=100", {}, token),
    ])
      .then(([reservations, matches]) => {
        if (active)
          setState({
            loading: false,
            reservations: reservations.data || [],
            matches: matches.data || [],
            error: "",
          });
      })
      .catch((error) => {
        if (active)
          setState({
            loading: false,
            reservations: [],
            matches: [],
            error: error.message,
          });
      });
    return () => {
      active = false;
    };
  }, [api, token]);
  const allowedCompetitionIds = new Set(
    safeArray(competitions)
      .filter((item) => !gameId || item.game?.id === gameId)
      .map((item) => item.id),
  );
  const selectedReservations = state.reservations.filter(
    (item) => !gameId || allowedCompetitionIds.has(item.tournament?.id),
  );
  const selectedMatches = state.matches.filter(
    (item) => !gameId || allowedCompetitionIds.has(String(item.tournamentId)),
  );
  const entries = [
    ...selectedReservations.map((item) => ({
      id: `reservation-${item.id}`,
      type: "Reserva",
      title: item.room
        ? `${item.room.building || "Bloque"} · ${item.room.code}`
        : "Espacio",
      subtitle: item.tournament?.name || "Competición",
      startsAt: item.startsAt,
      endsAt: item.endsAt,
      status: item.status,
    })),
    ...selectedMatches.map((item) => ({
      id: `match-${item._id}`,
      type: "Partida",
      title: `${item.sideA?.name || "Por determinar"} vs ${item.sideB?.name || "Por determinar"}`,
      subtitle: item.round || item.phase || "Ronda",
      startsAt: item.startsAt,
      endsAt: null,
      status: item.status,
    })),
  ].sort((a, b) => new Date(a.startsAt || 0) - new Date(b.startsAt || 0));
  return (
    <div className="judge-page">
      <div className="judge-page-heading">
        <div>
          <span className="judge-eyebrow">ORGANIZACIÓN</span>
          <h1>Agenda</h1>
          <p>Vista cronológica de tus reservas y partidas asignadas.</p>
        </div>
        <select
          className="judge-select"
          value={gameId}
          onChange={(event) => setGameId(event.target.value)}
        >
          <option value="">Todos mis videojuegos</option>
          {[
            ...new Map(
              safeArray(competitions)
                .filter((item) => item.game)
                .map((item) => [item.game.id, item.game]),
            ).values(),
          ].map((game) => (
            <option value={game.id} key={game.id}>
              {game.name}
            </option>
          ))}
        </select>
      </div>
      <section className="judge-section">
        {state.error ? (
          <EmptyState title="No se pudo cargar la agenda" text={state.error} />
        ) : state.loading ? (
          <div className="judge-loading">Cargando agenda…</div>
        ) : entries.length ? (
          <div className="judge-agenda-list">
            {entries.map((entry) => (
              <article className="judge-agenda-entry" key={entry.id}>
                <span className="judge-agenda-time">
                  {dateLabel(entry.startsAt)}
                </span>
                <div>
                  <small>{entry.type}</small>
                  <strong>{entry.title}</strong>
                  <p>{entry.subtitle}</p>
                </div>
                <span
                  className={`judge-status status-${String(entry.status || "").toLowerCase()}`}
                >
                  {label(statusLabels, entry.status)}
                </span>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Agenda sin eventos"
            text="Tus partidas y reservas aparecerán aquí cuando existan datos persistidos."
          />
        )}
      </section>
    </div>
  );
}

function LegacyProfilePage({
  user,
  api,
  token,
  notify,
  onUserUpdated,
  games,
  selectedGameId,
  onSelect,
}) {
  const [profile, setProfile] = useState(user);
  const [form, setForm] = useState({
    firstName: user.firstName || "",
    lastName: user.lastName || "",
    email: user.email || "",
  });
  const [password, setPassword] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [saving, setSaving] = useState(false);
  const [imageSaving, setImageSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  useEffect(() => {
    let active = true;
    api("/users/me", {}, token)
      .then((response) => {
        if (active) {
          setProfile(response.data.user);
          setForm({
            firstName: response.data.user.firstName || "",
            lastName: response.data.user.lastName || "",
            email: response.data.user.email || "",
          });
        }
      })
      .catch((error) => notify.error(error.message));
    return () => {
      active = false;
    };
  }, [api, token]);
  const updateLocal = (next) => {
    setProfile(next);
    onUserUpdated?.(next);
  };
  const saveProfile = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await api(
        "/users/me/profile",
        { method: "PATCH", body: JSON.stringify(form) },
        token,
      );
      updateLocal(response.data.user);
      notify.success("Perfil actualizado correctamente.");
    } catch (error) {
      notify.error(error.message);
    } finally {
      setSaving(false);
    }
  };
  const uploadProfile = async (_kind, dataUri) => {
    setImageSaving(true);
    try {
      const response = await api(
        "/users/me/profile-image",
        { method: "PATCH", body: JSON.stringify({ dataUri }) },
        token,
      );
      updateLocal(response.data.user);
      notify.success("Fotografía actualizada.");
    } catch (error) {
      notify.error(error.message);
      throw error;
    } finally {
      setImageSaving(false);
    }
  };
  const deleteProfileImage = async () => {
    if (!window.confirm("¿Restaurar el avatar con iniciales?")) return;
    try {
      const response = await api(
        "/users/me/profile-image",
        { method: "DELETE" },
        token,
      );
      updateLocal(response.data.user);
      notify.success(response.message);
    } catch (error) {
      notify.error(error.message);
    }
  };
  const savePassword = async (event) => {
    event.preventDefault();
    setPasswordSaving(true);
    try {
      const response = await api(
        "/users/me/password",
        { method: "POST", body: JSON.stringify(password) },
        token,
      );
      setPassword({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      notify.success(response.message);
    } catch (error) {
      notify.error(error.message);
    } finally {
      setPasswordSaving(false);
    }
  };
  return (
    <div className="judge-page">
      <div className="judge-page-heading">
        <div>
          <span className="judge-eyebrow">CUENTA</span>
          <h1>Configuración</h1>
          <p>Administra tu perfil, seguridad y preferencias del panel.</p>
        </div>
      </div>
      <section className="judge-editor">
        <div className="judge-section-heading">
          <div>
            <span className="judge-eyebrow">MI PERFIL</span>
            <h2>Datos de la cuenta</h2>
          </div>
        </div>
        <form onSubmit={saveProfile} className="judge-form-grid">
          <label>
            Nombres
            <input
              value={form.firstName}
              onChange={(event) =>
                setForm({ ...form, firstName: event.target.value })
              }
              required
            />
          </label>
          <label>
            Apellidos
            <input
              value={form.lastName}
              onChange={(event) =>
                setForm({ ...form, lastName: event.target.value })
              }
              required
            />
          </label>
          <label>
            Correo electrónico
            <input
              type="email"
              value={form.email}
              onChange={(event) =>
                setForm({ ...form, email: event.target.value })
              }
              required
            />
          </label>
          <div className="judge-account-facts">
            <span>
              Rol<strong>{profile.role}</strong>
            </span>
            <span>
              Registro
              <strong>
                {profile.createdAt
                  ? dateLabel(profile.createdAt)
                  : "No disponible"}
              </strong>
            </span>
          </div>
          <button
            type="submit"
            className="judge-primary-button"
            disabled={saving}
          >
            {saving ? "Guardando…" : "Guardar perfil"}
          </button>
        </form>
      </section>
      <section className="judge-editor">
        <div className="judge-section-heading">
          <div>
            <span className="judge-eyebrow">FOTOGRAFÍA</span>
            <h2>Avatar del juez</h2>
          </div>
        </div>
        <div className="judge-profile-media">
          <span className="judge-profile-avatar">
            {profile.profileImage?.url ? (
              <img src={profile.profileImage.url} alt="Fotografía de perfil" />
            ) : (
              initials(`${profile.firstName} ${profile.lastName}`)
            )}
          </span>
          <MediaField
            kind="profile"
            currentUrl={profile.profileImage?.url}
            onUpload={uploadProfile}
            notify={notify}
          />
          <button
            type="button"
            className="judge-link-button"
            onClick={deleteProfileImage}
            disabled={!profile.profileImage?.url || imageSaving}
          >
            Restaurar iniciales
          </button>
        </div>
      </section>
      <section className="judge-editor">
        <div className="judge-section-heading">
          <div>
            <span className="judge-eyebrow">SEGURIDAD</span>
            <h2>Cambiar contraseña</h2>
          </div>
        </div>
        <form onSubmit={savePassword} className="judge-form-grid">
          <label>
            Contraseña actual
            <input
              type="password"
              autoComplete="current-password"
              value={password.currentPassword}
              onChange={(event) =>
                setPassword({
                  ...password,
                  currentPassword: event.target.value,
                })
              }
              required
            />
          </label>
          <label>
            Nueva contraseña
            <input
              type="password"
              autoComplete="new-password"
              value={password.newPassword}
              onChange={(event) =>
                setPassword({ ...password, newPassword: event.target.value })
              }
              required
              minLength={10}
            />
          </label>
          <label>
            Confirmar contraseña
            <input
              type="password"
              autoComplete="new-password"
              value={password.confirmPassword}
              onChange={(event) =>
                setPassword({
                  ...password,
                  confirmPassword: event.target.value,
                })
              }
              required
            />
          </label>
          <button
            type="submit"
            className="judge-primary-button"
            disabled={passwordSaving}
          >
            {passwordSaving ? "Guardando…" : "Cambiar contraseña"}
          </button>
        </form>
      </section>
      <section className="judge-editor">
        <div className="judge-section-heading">
          <div>
            <span className="judge-eyebrow">PREFERENCIAS</span>
            <h2>Contexto predeterminado</h2>
          </div>
        </div>
        <label>
          Videojuego predeterminado
          <select
            className="judge-select"
            value={selectedGameId}
            onChange={(event) => {
              onSelect(event.target.value);
              localStorage.setItem(
                "gf_judge_selected_game",
                event.target.value,
              );
            }}
          >
            {games.map((item) => (
              <option key={item.game.id} value={item.game.id}>
                {item.game.name}
              </option>
            ))}
          </select>
        </label>
      </section>
    </div>
  );
}
function profileDateLabel(value) {
  return value ? new Date(value).toLocaleDateString("es-EC", { dateStyle: "medium" }) : "No disponible";
}

function PasswordField({ label: title, value, onChange, visible, onToggle, autoComplete }) {
  return (
    <label className="judge-password-field">
      <span>{title}</span>
      <span className="judge-password-input">
        <input type={visible ? "text" : "password"} value={value} onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete} required />
        <button type="button" onClick={onToggle} aria-label={visible ? `Ocultar ${title}` : `Mostrar ${title}`}>{visible ? "Ocultar" : "Mostrar"}</button>
      </span>
    </label>
  );
}

function ProfilePhotoEditor({ profile, onConfirm, onDelete, onCancel, saving }) {
  const [preview, setPreview] = useState(profile.profileImage?.url || "");
  const [dataUri, setDataUri] = useState("");
  const choose = (file) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      window.dispatchEvent(new CustomEvent("gf-profile-image-invalid"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => { setPreview(String(reader.result)); setDataUri(String(reader.result)); };
    reader.readAsDataURL(file);
  };
  const initialsValue = initials(`${profile.firstName || ""} ${profile.lastName || ""}`);
  return (
    <section className="judge-photo-editor">
      <div className="judge-settings-avatar is-large">{preview ? <img src={preview} alt="Vista previa de la fotografía de perfil" /> : initialsValue}</div>
      <div className="judge-photo-editor-copy">
        <strong>Fotografía de perfil</strong>
        <p>JPG, PNG o WebP. Tamaño máximo: 5 MB.</p>
        <div className="judge-photo-actions">
          <label className="judge-link-button">
            Seleccionar imagen
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => choose(event.target.files?.[0])} />
          </label>
          {dataUri && <button type="button" className="judge-primary-button" disabled={saving} onClick={() => onConfirm(dataUri)}>{saving ? "Guardando..." : "Confirmar"}</button>}
          <button type="button" className="judge-link-button" onClick={onCancel}>Cancelar</button>
          {profile.profileImage?.url && !dataUri && <button type="button" className="judge-danger-link" disabled={saving} onClick={onDelete}>Eliminar fotografía</button>}
        </div>
      </div>
    </section>
  );
}

function ProfilePage({ user, api, token, notify, onUserUpdated, games, selectedGameId, onSelect, onDirtyChange }) {
  const [profile, setProfile] = useState(user);
  const [form, setForm] = useState({ firstName: user.firstName || "", lastName: user.lastName || "", email: user.email || "" });
  const [password, setPassword] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [passwordVisible, setPasswordVisible] = useState({});
  const [tab, setTab] = useState("profile");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [imageSaving, setImageSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [photoEditorOpen, setPhotoEditorOpen] = useState(false);
  const profileDirty = form.firstName !== (profile.firstName || "") || form.lastName !== (profile.lastName || "") || form.email !== (profile.email || "");

  useEffect(() => {
    let active = true;
    setLoading(true);
    api("/users/me", {}, token).then((response) => {
      if (!active) return;
      const next = response.data.user;
      setProfile(next);
      setForm({ firstName: next.firstName || "", lastName: next.lastName || "", email: next.email || "" });
    }).catch((error) => notify.error(error.message)).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [api, token]);

  useEffect(() => {
    if (!profileDirty) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [profileDirty]);

  useEffect(() => {
    onDirtyChange?.(profileDirty);
    return () => onDirtyChange?.(false);
  }, [profileDirty, onDirtyChange]);

  const commitUser = (next) => {
    setProfile(next);
    setForm({ firstName: next.firstName || "", lastName: next.lastName || "", email: next.email || "" });
    onUserUpdated?.(next);
  };
  const updateProfile = async (event) => {
    event.preventDefault();
    if (!profileDirty || saving) return;
    setSaving(true);
    try {
      const response = await api("/users/me/profile", { method: "PATCH", body: JSON.stringify(form) }, token);
      commitUser(response.data.user);
      notify.success("Perfil actualizado correctamente.");
    } catch (error) { notify.error(error.message); } finally { setSaving(false); }
  };
  const cancelProfile = () => {
    if (profileDirty && !window.confirm("Tienes cambios sin guardar. ¿Deseas descartarlos?")) return;
    setForm({ firstName: profile.firstName || "", lastName: profile.lastName || "", email: profile.email || "" });
  };
  const confirmPhoto = async (dataUri) => {
    setImageSaving(true);
    try {
      const response = await api("/users/me/profile-image", { method: "PATCH", body: JSON.stringify({ dataUri }) }, token);
      commitUser(response.data.user);
      setPhotoEditorOpen(false);
      notify.success("Fotografía actualizada.");
    } catch (error) { notify.error(error.message); } finally { setImageSaving(false); }
  };
  const deletePhoto = async () => {
    if (!window.confirm("¿Eliminar la fotografía y restaurar las iniciales?")) return;
    setImageSaving(true);
    try {
      const response = await api("/users/me/profile-image", { method: "DELETE" }, token);
      commitUser(response.data.user);
      setPhotoEditorOpen(false);
      notify.success(response.message);
    } catch (error) { notify.error(error.message); } finally { setImageSaving(false); }
  };
  const savePassword = async (event) => {
    event.preventDefault();
    if (passwordSaving) return;
    setPasswordSaving(true);
    try {
      const response = await api("/users/me/password", { method: "POST", body: JSON.stringify(password) }, token);
      setPassword({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setPasswordVisible({});
      notify.success(response.message);
    } catch (error) { notify.error(error.message); } finally { setPasswordSaving(false); }
  };
  const setPasswordField = (key, value) => setPassword((current) => ({ ...current, [key]: value }));
  const fullName = `${profile.firstName || ""} ${profile.lastName || ""}`.trim() || profile.username || "Juez";
  const currentGame = games.find((item) => item.game.id === selectedGameId);
  const assignedGames = safeArray(games);
  const tabs = [["profile", "Mi perfil"], ["security", "Seguridad"], ["preferences", "Preferencias"]];

  useEffect(() => {
    const invalid = () => notify.error("Selecciona una imagen JPG, PNG o WebP de máximo 5 MB.");
    window.addEventListener("gf-profile-image-invalid", invalid);
    return () => window.removeEventListener("gf-profile-image-invalid", invalid);
  }, [notify]);

  if (loading) return <div className="judge-loading">Cargando configuración...</div>;
  return (
    <div className="judge-page judge-settings-page">
      <header className="judge-settings-header">
        <div className="judge-settings-identity">
          <span className="judge-settings-avatar">{profile.profileImage?.url ? <img src={profile.profileImage.url} alt="" /> : initialsValue(fullName)}</span>
          <div><span className="judge-eyebrow">CUENTA DEL JUEZ</span><h1>{fullName}</h1><div className="judge-settings-meta"><span>Juez</span><span>Registro: {profileDateLabel(profile.createdAt)}</span></div></div>
        </div>
        <button type="button" className="judge-link-button" onClick={() => setPhotoEditorOpen((value) => !value)}>{photoEditorOpen ? "Cerrar fotografía" : "Cambiar fotografía"}</button>
      </header>
      {photoEditorOpen && <ProfilePhotoEditor profile={profile} onConfirm={confirmPhoto} onDelete={deletePhoto} onCancel={() => setPhotoEditorOpen(false)} saving={imageSaving} />}
      <nav className="judge-settings-tabs" aria-label="Secciones de configuración">{tabs.map(([value, text]) => <button type="button" role="tab" aria-selected={tab === value} className={tab === value ? "active" : ""} onClick={() => setTab(value)} key={value}>{text}</button>)}</nav>
      {tab === "profile" && <section className="judge-settings-panel"><div className="judge-settings-panel-heading"><div><span className="judge-eyebrow">MI PERFIL</span><h2>Información personal</h2><p>Actualiza únicamente tus datos básicos de cuenta.</p></div></div><form onSubmit={updateProfile} className="judge-settings-form"><div className="judge-settings-form-grid"><label>Nombres<input value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} required /></label><label>Apellidos<input value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} required /></label><label className="is-wide">Correo electrónico<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label></div><div className="judge-settings-actions"><button type="button" className="judge-link-button" onClick={cancelProfile} disabled={!profileDirty || saving}>Cancelar</button><button type="submit" className="judge-primary-button" disabled={!profileDirty || saving}>{saving ? "Guardando..." : "Guardar cambios"}</button></div></form></section>}
      {tab === "security" && <section className="judge-settings-panel"><div className="judge-settings-panel-heading"><div><span className="judge-eyebrow">SEGURIDAD</span><h2>Cambiar contraseña</h2><p>La contraseña actual se valida en el servidor y revoca las sesiones activas después del cambio.</p></div></div><form onSubmit={savePassword} className="judge-settings-form"><div className="judge-password-grid"><PasswordField label="Contraseña actual" value={password.currentPassword} onChange={(value) => setPasswordField("currentPassword", value)} visible={passwordVisible.current} onToggle={() => setPasswordVisible((current) => ({ ...current, current: !current.current }))} autoComplete="current-password" /><PasswordField label="Nueva contraseña" value={password.newPassword} onChange={(value) => setPasswordField("newPassword", value)} visible={passwordVisible.new} onToggle={() => setPasswordVisible((current) => ({ ...current, new: !current.new }))} autoComplete="new-password" /><PasswordField label="Confirmar contraseña" value={password.confirmPassword} onChange={(value) => setPasswordField("confirmPassword", value)} visible={passwordVisible.confirm} onToggle={() => setPasswordVisible((current) => ({ ...current, confirm: !current.confirm }))} autoComplete="new-password" /></div><div className="judge-settings-actions"><button type="submit" className="judge-primary-button" disabled={passwordSaving || !password.currentPassword || !password.newPassword || !password.confirmPassword}>{passwordSaving ? "Actualizando..." : "Cambiar contraseña"}</button></div></form></section>}
      {tab === "preferences" && <section className="judge-settings-panel"><div className="judge-settings-panel-heading"><div><span className="judge-eyebrow">PREFERENCIAS</span><h2>Contexto y asignaciones</h2><p>Estas preferencias y asignaciones provienen del backend y son de solo lectura cuando corresponde.</p></div></div><div className="judge-settings-preference"><label>Videojuego predeterminado<select className="judge-select" value={selectedGameId} onChange={(event) => { onSelect(event.target.value); localStorage.setItem("gf_judge_selected_game", event.target.value); }}>{assignedGames.map((item) => <option key={item.game.id} value={item.game.id}>{item.game.name}</option>)}</select></label></div><div className="judge-assigned-summary"><div className="judge-settings-subheading"><div><span className="judge-eyebrow">ASIGNACIONES ACTIVAS</span><h3>Videojuegos y competiciones</h3></div><strong>{assignedGames.length}</strong></div>{assignedGames.length ? <div className="judge-assigned-list">{assignedGames.map((item) => <article key={item.game.id} className={item.game.id === selectedGameId ? "active" : ""}><span className="judge-game-cover">{item.game.cover ? <img src={item.game.cover} alt="" /> : initials(item.game.name)}</span><div><strong>{item.game.name}</strong><small>{safeArray(item.competitions).length} competición{safeArray(item.competitions).length === 1 ? "" : "es"} asignada{safeArray(item.competitions).length === 1 ? "" : "s"}</small></div></article>)}</div> : <EmptyState title="Sin asignaciones" text="No existen videojuegos asignados actualmente." />}{currentGame && <p className="judge-settings-note">Contexto seleccionado: {currentGame.game.name}</p>}</div></section>}
    </div>
  );
}

function initialsValue(value) {
  return initials(value);
}

export function JudgeLayout({
  user,
  onLogout,
  api,
  token,
  notify,
  onUserUpdated,
}) {
  const readRoute = () =>
    window.location.hash.replace(/^#judge\/?/, "").split("?")[0] || "home";
  const readCompetitionRoute = () => new URLSearchParams(window.location.hash.split("?")[1] || "").get("competitionId") || "";
  const [page, setPage] = useState(readRoute());
  const [routeCompetitionId, setRouteCompetitionId] = useState(readCompetitionRoute());
  const [dashboard, setDashboard] = useState(null);
  const [games, setGames] = useState([]);
  const [selectedGameId, setSelectedGameId] = useState("");
  const [gameEditingDirty, setGameEditingDirty] = useState(false);
  const [profileEditingDirty, setProfileEditingDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = (next, options = {}) => {
    if (next !== page && (gameEditingDirty || profileEditingDirty) && !window.confirm("Hay cambios sin guardar. ¿Deseas salir sin guardarlos?")) return;
    const competitionQuery = options.competitionId ? `?competitionId=${encodeURIComponent(options.competitionId)}` : "";
    window.history.pushState({}, "", `#judge/${next}${competitionQuery}`);
    setPage(next);
    setRouteCompetitionId(options.competitionId || "");
  };
  const selectGame = (nextGameId) => {
    if (nextGameId === selectedGameId) return;
    if ((gameEditingDirty || profileEditingDirty) && !window.confirm("Hay cambios sin guardar. ¿Deseas cambiar de videojuego?")) return;
    setSelectedGameId(nextGameId);
  };
  useEffect(() => {
    const onRoute = () => { setPage(readRoute()); setRouteCompetitionId(readCompetitionRoute()); };
    window.addEventListener("hashchange", onRoute);
    window.addEventListener("popstate", onRoute);
    return () => {
      window.removeEventListener("hashchange", onRoute);
      window.removeEventListener("popstate", onRoute);
    };
  }, []);
  useEffect(() => {
    let current = true;
    setLoading(true);
    Promise.all([
      api("/judge/dashboard", {}, token),
      api("/judge/games", {}, token),
    ])
      .then(([dashboardResponse, gamesResponse]) => {
        if (!current) return;
        const nextGames = gamesResponse.data || [];
        const preferred = localStorage.getItem("gf_judge_selected_game");
        setDashboard(dashboardResponse.data);
        setGames(nextGames);
        setSelectedGameId((old) =>
          nextGames.some((item) => item.game.id === old)
            ? old
            : nextGames.some((item) => item.game.id === preferred)
              ? preferred
              : nextGames[0]?.game?.id || "",
        );
        setError("");
      })
      .catch((exception) => {
        if (current) setError(exception.message);
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [api, token]);
  useEffect(() => {
    if (!selectedGameId) return undefined;
    let current = true;
    api(`/judge/dashboard?gameId=${encodeURIComponent(selectedGameId)}`, {}, token)
      .then((response) => { if (current) setDashboard(response.data); })
      .catch((exception) => { if (current) setError(exception.message); });
    return () => { current = false; };
  }, [api, token, selectedGameId]);
  const updateGame = (nextGame) =>
    setGames((current) =>
      current.map((item) =>
        item.game.id === nextGame.id ? { ...item, game: nextGame } : item,
      ),
    );
  const pageContent = useMemo(() => {
    if (loading)
      return <div className="judge-loading">Cargando panel del juez…</div>;
    if (error)
      return <EmptyState title="No se pudo cargar el panel" text={error} />;
    if (page === "home")
      return (
        <Overview
          data={dashboard}
          onNavigate={navigate}
          onSelect={selectGame}
        />
      );
    if (page === "games")
      return (
        <PremiumGameEditor
          games={games}
          selectedGameId={selectedGameId}
          api={api}
          token={token}
          notify={notify}
          onUpdated={updateGame}
          onDirtyChange={setGameEditingDirty}
        />
      );
    if (page === "participants")
      return (
        <ParticipantsPage
          api={api}
          token={token}
          selectedGameId={selectedGameId}
          selectedGame={games.find((item) => item.game.id === selectedGameId)}
          notify={notify}
        />
      );
    if (page === "competitions")
      return (
        <CompetitionsPage
          rows={dashboard?.competitions || []}
          selectedGameId={selectedGameId}
          selectedGame={games.find((item) => item.game.id === selectedGameId)}
          api={api}
          token={token}
          notify={notify}
        />
      );
    if (page === "organize")
      return (
        <VisualOrganizerPage
          competitions={dashboard?.competitions || []}
          selectedGameId={selectedGameId}
          initialCompetitionId={routeCompetitionId}
          api={api}
          token={token}
          notify={notify}
        />
      );
    if (page === "matches") return <MatchesPage api={api} token={token} notify={notify} />;
    if (page === "spaces")
      return (
        <SpacesPage
          api={api}
          token={token}
          notify={notify}
          competitions={dashboard?.competitions || []}
        />
      );
    if (page === "agenda")
      return (
        <AgendaPage
          api={api}
          token={token}
          competitions={dashboard?.competitions || []}
        />
      );
    if (page === "results") return <ResultsPage api={api} token={token} />;
    return (
      <ProfilePage
        user={user}
        api={api}
        token={token}
        notify={notify}
        games={games}
        selectedGameId={selectedGameId}
        onSelect={selectGame}
        onUserUpdated={onUserUpdated}
        onDirtyChange={setProfileEditingDirty}
      />
    );
  }, [
    api,
    dashboard,
    error,
    games,
    loading,
    notify,
    page,
    selectedGameId,
    gameEditingDirty,
    token,
    user,
    selectGame,
  ]);
  const navGroups = [
    [
      "GENERAL",
      [
        ["home", "Resumen"],
        ["games", "Mi juego"],
      ],
    ],
    [
      "COMPETICIÓN",
      [
        ["participants", "Participantes"],
        ["competitions", "Competiciones"],
        ["matches", "Partidas"],
        ["results", "Resultados"],
      ],
    ],
    [
      "ORGANIZACIÓN",
      [
        ["organize", "Organizar competición"],
        ["spaces", "Espacios y aulas"],
        ["agenda", "Agenda"],
      ],
    ],
    ["CUENTA", [["settings", "Configuración"]]],
  ];
  useEffect(() => {
    if (selectedGameId)
      localStorage.setItem("gf_judge_selected_game", selectedGameId);
  }, [selectedGameId]);
  return (
    <div className="judge-shell">
      <aside className="judge-sidebar">
        <div className="judge-brand">
          <b>G</b>
          <span>
            <strong>GAMERFEST</strong>
            <small>PANEL DEL JUEZ</small>
          </span>
        </div>
        <JudgeGameSelector
          games={games}
          selectedGameId={selectedGameId}
          onSelect={selectGame}
        />
        <nav>
          {navGroups.map(([group, items]) => (
            <React.Fragment key={group}>
              <small className="judge-nav-group">{group}</small>
              {items.map(([key, text]) => (
                <button
                  type="button"
                  className={page === key ? "active" : ""}
                  onClick={() => navigate(key)}
                  key={key}
                >
                  <span>{text}</span>
                </button>
              ))}
            </React.Fragment>
          ))}
        </nav>
        <div className="judge-sidebar-user">
          <span className="judge-avatar">
            {user.profileImage?.url ? (
              <img src={user.profileImage.url} alt="" />
            ) : (
              initials(`${user.firstName || ""} ${user.lastName || ""}`)
            )}
          </span>
          <span>
            <strong>{user.firstName || user.username}</strong>
            <small>Juez</small>
          </span>
        </div>
      </aside>
      <main className="judge-main">
        <header className="judge-topbar">
          <div>
            <span className="judge-breadcrumb">GamerFest / Juez</span>
            <strong>
              {label(
                {
                  home: "Resumen",
                  games: "Mi juego",
                  participants: "Participantes",
                  competitions: "Competiciones",
                  matches: "Partidas",
                  results: "Resultados",
                  settings: "Configuración",
                },
                page,
              )}
            </strong>
          </div>
          <button type="button" onClick={onLogout}>
            Salir
          </button>
        </header>
        <div className="judge-content">{pageContent}</div>
      </main>
    </div>
  );
}
