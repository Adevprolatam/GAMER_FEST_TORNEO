import React, { useEffect, useMemo, useRef, useState } from "react";

const formatOptions = [
  ["SINGLE_ELIMINATION", "Eliminación directa", "Un cuadro de cruces; quien pierde queda eliminado."],
  ["DOUBLE_ELIMINATION", "Doble eliminación", "Cuadro superior e inferior antes de la gran final."],
  ["ROUND_ROBIN", "Todos contra todos", "Cada competidor se enfrenta a los demás."],
  ["GROUPS", "Fase de grupos", "Grupos equilibrados con clasificación por grupo."],
  ["GROUPS_AND_BRACKET", "Grupos y eliminatoria", "Los clasificados de grupos pasan a un cuadro."],
  ["BATTLE_ROYALE", "Battle Royale", "Lobbies con posiciones, eliminaciones y puntos."],
  ["POINTS_TABLE", "Puntuación acumulada", "Varias partidas suman puntos para la clasificación."],
  ["CUSTOM", "Personalizado", "Constructor de fases; requiere capacidades adicionales."],
];

const scoringOptions = [
  ["DIRECT_RESULT", "Resultado directo"],
  ["GAME_WINS", "Victorias de partidas"],
  ["MAP_WINS", "Victorias de mapas"],
  ["ROUND_WINS", "Victorias de rondas"],
  ["AGGREGATE_SCORE", "Marcador acumulado"],
  ["TARGET_SCORE", "Objetivo de puntuación"],
  ["WIN_DRAW_LOSS", "Victoria, empate y derrota"],
  ["BATTLE_ROYALE_POINTS", "Posición + eliminaciones"],
  ["CUMULATIVE_POINTS", "Puntuación acumulada avanzada"],
];

const tieBreakerOptions = [
  ["POINTS", "Puntos", "Clasificación acumulada de la fase."],
  ["WINS", "Victorias", "Cantidad de partidas o series ganadas."],
  ["HEAD_TO_HEAD", "Enfrentamiento directo", "Resultado entre los competidores empatados."],
  ["DIFFERENCE", "Diferencia de marcador", "Marcador a favor menos marcador en contra."],
  ["MAP_DIFFERENCE", "Diferencia de mapas", "Mapas ganados menos mapas perdidos."],
  ["SCORES_FOR", "Marcador a favor", "Total de puntos anotados a favor."],
  ["POSITION_POINTS", "Puntos por posición", "Puntos obtenidos por posición en la partida."],
];

const tieBreakerModes = {
  DIRECT_RESULT: ["POINTS", "WINS", "HEAD_TO_HEAD"],
  GAME_WINS: ["POINTS", "WINS", "DIFFERENCE", "SCORES_FOR", "HEAD_TO_HEAD"],
  ROUND_WINS: ["POINTS", "WINS", "DIFFERENCE", "SCORES_FOR", "HEAD_TO_HEAD"],
  MAP_WINS: ["POINTS", "WINS", "MAP_DIFFERENCE", "DIFFERENCE", "SCORES_FOR", "HEAD_TO_HEAD"],
  AGGREGATE_SCORE: ["POINTS", "DIFFERENCE", "SCORES_FOR", "HEAD_TO_HEAD"],
  CUMULATIVE_POINTS: ["POINTS", "WINS", "DIFFERENCE", "SCORES_FOR", "POSITION_POINTS", "HEAD_TO_HEAD"],
  BATTLE_ROYALE_POINTS: ["POINTS", "POSITION_POINTS", "SCORES_FOR", "HEAD_TO_HEAD"],
  POSITION_POINTS: ["POINTS", "POSITION_POINTS", "SCORES_FOR", "HEAD_TO_HEAD"],
};
let wizardFieldBridge = null;

const formatHelp = {
  SINGLE_ELIMINATION: "Ideal para un cuadro rápido. Cada cruce elimina a un competidor.",
  DOUBLE_ELIMINATION: "Permite una derrota antes de quedar fuera, si el motor conserva ambos cuadros.",
  ROUND_ROBIN: "Genera jornadas entre todos los competidores y clasifica por resultados.",
  GROUPS: "Divide la selección en grupos; cada grupo necesita capacidad y clasificados definidos.",
  GROUPS_AND_BRACKET: "Conecta la clasificación de grupos con una fase eliminatoria posterior.",
  BATTLE_ROYALE: "Una partida contiene varios competidores y el resultado se registra por posición.",
  POINTS_TABLE: "La posición final se obtiene acumulando resultados de varias partidas.",
  CUSTOM: "Disponible solo cuando el backend declare un constructor personalizado ejecutable.",
};

const formatPhaseKind = {
  SINGLE_ELIMINATION: "BRACKET",
  DOUBLE_ELIMINATION: "DOUBLE_ELIMINATION",
  ROUND_ROBIN: "ROUND_ROBIN",
  GROUPS: "GROUPS",
  GROUPS_AND_BRACKET: "GROUPS",
  BATTLE_ROYALE: "LOBBY",
  POINTS_TABLE: "POINTS_TABLE",
};

const numberValue = (value, fallback = null) => value === "" || value === null || value === undefined ? fallback : Number(value);
const formatDate = (value) => value ? new Date(value).toLocaleString("es-EC", { dateStyle: "medium", timeStyle: "short" }) : "No disponible";
const externalUnitLabel = (unit) => unit === "PLAYER" ? "jugadores" : unit === "COMPETITOR" ? "competidores" : "unidad no confirmada";
const modeLabel = (value) => value === "TEAM" ? "Equipos" : "Individual";

function placementRulesFromMap(value) {
  if (!value || typeof value !== "object") return [];
  return Object.entries(value)
    .map(([position, points]) => ({ position: Number(position), points: Number(points) }))
    .filter((rule) => Number.isInteger(rule.position) && rule.position >= 1 && Number.isFinite(rule.points) && rule.points >= 0)
    .sort((a, b) => a.position - b.position)
    .reduce((rules, rule) => {
      const previous = rules[rules.length - 1];
      if (previous && previous.end + 1 === rule.position && previous.points === rule.points) previous.end = rule.position;
      else rules.push({ start: rule.position, end: rule.position, points: rule.points });
      return rules;
    }, []);
}

function placementRulesToMap(rules) {
  const result = {};
  (Array.isArray(rules) ? rules : []).forEach((rule) => {
    const start = Number(rule.start);
    const end = Number(rule.end);
    const points = Number(rule.points);
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start || !Number.isFinite(points) || points < 0) return;
    for (let position = start; position <= end; position += 1) result[String(position)] = points;
  });
  return Object.keys(result).length ? result : null;
}

function placementRulesValidation(rules, maxPosition = null) {
  const errors = [];
  const occupied = new Set();
  (Array.isArray(rules) ? rules : []).forEach((rule, index) => {
    const start = Number(rule.start);
    const end = Number(rule.end);
    const points = Number(rule.points);
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start) errors.push(`Regla ${index + 1}: el rango no es válido.`);
    if (!Number.isFinite(points) || points < 0) errors.push(`Regla ${index + 1}: los puntos deben ser cero o más.`);
    if (maxPosition && end > maxPosition) errors.push(`Regla ${index + 1}: supera el máximo de posiciones del lobby (${maxPosition}).`);
    if (Number.isInteger(start) && Number.isInteger(end) && start >= 1 && end >= start) {
      for (let position = start; position <= end; position += 1) {
        if (occupied.has(position)) errors.push(`La posición ${position} está cubierta por más de una regla.`);
        occupied.add(position);
      }
    }
  });
  return [...new Set(errors)];
}

function parsePlacementImport(value) {
  return String(value || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
    const parts = line.includes(":") ? line.split(":") : line.split(/[;,\t]/).map((part) => part.trim());
    if (parts.length === 2) return { start: Number(parts[0]), end: Number(parts[0]), points: Number(parts[1]) };
    return { start: Number(parts[0]), end: Number(parts[1]), points: Number(parts[2]) };
  }).filter((rule) => Number.isFinite(rule.start) && Number.isFinite(rule.end) && Number.isFinite(rule.points));
}

function PlacementRulesEditor({ rules, onChange, maxPosition, error }) {
  const [importText, setImportText] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [page, setPage] = useState(1);
  const inputRef = useRef(null);
  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil((rules || []).length / pageSize));
  const pageOffset = (page - 1) * pageSize;
  const pageRules = (rules || []).slice(pageOffset, pageOffset + pageSize);
  useEffect(() => { setPage((current) => Math.min(current, totalPages)); }, [totalPages]);
  const covered = new Set();
  (rules || []).forEach((rule) => {
    const start = Number(rule.start);
    const end = Number(rule.end);
    if (Number.isInteger(start) && Number.isInteger(end) && start >= 1 && end >= start) for (let position = start; position <= end; position += 1) covered.add(position);
  });
  const coverageIncomplete = Boolean(maxPosition && covered.size < maxPosition);
  const validation = [...placementRulesValidation(rules, maxPosition), ...(coverageIncomplete ? [`Cobertura incompleta: faltan ${maxPosition - covered.size} posiciones.`] : [])];
  const updateRule = (index, key, value) => onChange(rules.map((rule, current) => current === pageOffset + index ? { ...rule, [key]: value } : rule));
  const addRule = () => onChange([...(rules || []), { start: "", end: "", points: "" }]);
  const removeRule = (index) => onChange(rules.filter((_, current) => current !== pageOffset + index));
  const importRules = (value) => { const parsed = parsePlacementImport(value); if (parsed.length) onChange(parsed); };
  const handleFile = (event) => { const file = event.target.files?.[0]; if (!file) return; const reader = new FileReader(); reader.onload = () => importRules(reader.result); reader.readAsText(file); event.target.value = ""; };
  return <div className="placement-rules-editor"><div className="placement-rules-toolbar"><div><strong>Reglas de posición</strong><small>Los rangos se convierten a posiciones individuales antes de enviarse al backend.</small></div><div className="placement-rules-actions"><button type="button" className="judge-link-button" onClick={addRule}>+ Agregar regla</button><button type="button" className="judge-link-button" onClick={() => setImportOpen((value) => !value)}>Importar tabla</button></div></div>{importOpen && <div className="placement-rules-import"><textarea value={importText} onChange={(event) => setImportText(event.target.value)} placeholder="Pega desde Excel o CSV: inicio, fin, puntos\n1,1,60\n2,5,30" /><div><button type="button" className="judge-link-button" onClick={() => { importRules(importText); setImportText(""); setImportOpen(false); setPage(1); }}>Aplicar tabla</button><button type="button" className="judge-link-button" onClick={() => inputRef.current?.click()}>Elegir CSV</button><input ref={inputRef} type="file" accept=".csv,text/csv" onChange={handleFile} hidden /></div></div>}<div className="placement-rules-table-wrap"><table className="placement-rules-table"><thead><tr><th>Desde</th><th>Hasta</th><th>Puntos</th><th>Acciones</th></tr></thead><tbody>{pageRules.map((rule, index) => <tr key={`placement-rule-${pageOffset + index}`}><td><input type="number" min="1" value={rule.start} onChange={(event) => updateRule(index, "start", event.target.value)} aria-label={`Inicio regla ${pageOffset + index + 1}`} /></td><td><input type="number" min="1" value={rule.end} onChange={(event) => updateRule(index, "end", event.target.value)} aria-label={`Fin regla ${pageOffset + index + 1}`} /></td><td><input type="number" min="0" step="any" value={rule.points} onChange={(event) => updateRule(index, "points", event.target.value)} aria-label={`Puntos regla ${pageOffset + index + 1}`} /></td><td><button type="button" className="judge-link-button placement-rule-remove" onClick={() => removeRule(index)}>Eliminar</button></td></tr>)}</tbody></table>{!(rules || []).length && <p className="placement-rules-empty">No hay reglas configuradas.</p>}</div>{totalPages > 1 && <nav className="placement-rules-pagination" aria-label="Paginación de reglas"><button type="button" className="judge-link-button" disabled={page === 1} onClick={() => setPage((current) => current - 1)}>Anterior</button><span>Página {page} de {totalPages}</span><button type="button" className="judge-link-button" disabled={page === totalPages} onClick={() => setPage((current) => current + 1)}>Siguiente</button></nav>}<div className="placement-rules-coverage"><span><strong>{covered.size}</strong>{maxPosition ? ` de ${maxPosition}` : ""} posiciones cubiertas</span><span>{validation.length ? `${validation.length} validación${validation.length === 1 ? "" : "es"} pendiente${validation.length === 1 ? "" : "s"}` : "Tabla válida"}</span></div>{(validation.length > 0 || error) && <ul className="placement-rules-errors">{[...validation, ...(error ? [error] : [])].filter((value, index, values) => values.indexOf(value) === index).map((item) => <li key={item}>{item}</li>)}</ul>}</div>;
}

function ScoringStepLayout({ form, update, errors }) {
  const placementMode = ["BATTLE_ROYALE_POINTS", "POSITION_POINTS", "CUMULATIVE_POINTS"].includes(form.scoringMode);
  const maxPosition = form.format === "BATTLE_ROYALE" && Number(form.lobbySize) > 0 ? Number(form.lobbySize) : null;
  const primary = ["BATTLE_ROYALE_POINTS", "POSITION_POINTS", "CUMULATIVE_POINTS"].includes(form.scoringMode) ? "Puntos acumulados" : form.scoringMode === "GAME_WINS" ? "Victorias de partidas" : form.scoringMode === "MAP_WINS" ? "Victorias de mapas" : form.scoringMode === "ROUND_WINS" ? "Victorias de rondas" : form.scoringMode === "TARGET_SCORE" ? "Objetivo de puntuación" : "Resultado del encuentro";
  return <div className="scoring-layout"><div className="scoring-layout-heading"><div><span className="judge-eyebrow">PASO 4</span><h3>Puntuación y reglamento</h3><p>Define cómo se evalúa cada resultado y cómo se resuelven los desempates.</p></div><label><FieldLabel help={{ title: "Sistema de puntuación", text: "Indica cómo se convierte el resultado de una partida en clasificación." }}>Motor de puntuación</FieldLabel><select value={form.scoringMode} onChange={(event) => update("scoringMode", event.target.value)}>{scoringOptions.filter(([key]) => form.format === "BATTLE_ROYALE" ? key === "BATTLE_ROYALE_POINTS" : form.format === "POINTS_TABLE" ? ["CUMULATIVE_POINTS", "POSITION_POINTS", "BATTLE_ROYALE_POINTS", "AGGREGATE_SCORE"].includes(key) : !["BATTLE_ROYALE_POINTS", "POSITION_POINTS"].includes(key)).map(([key, name]) => <option value={key} key={key}>{name}</option>)}</select></label><label><FieldLabel help={{ title: "Victorias necesarias", text: "Se calcula automáticamente a partir de BO1, BO3 o BO5." }}>Victorias necesarias</FieldLabel><input value={form.seriesFormat === "BO5" ? 3 : form.seriesFormat === "BO3" ? 2 : 1} disabled /></label></div><div className="scoring-layout-main">{placementMode && <PlacementRulesEditor rules={form.placementRules} onChange={(value) => update("placementRules", value)} maxPosition={maxPosition} error={errors?.placementRules} />}{form.format === "BATTLE_ROYALE" && <label><span className="competition-field-label">Puntos por eliminación</span><input type="number" min="0" value={form.pointsPerElimination ?? ""} onChange={(event) => update("pointsPerElimination", event.target.value)} /><small className="judge-help">Déjalo vacío si el reglamento aún no lo define.</small></label>}{["WIN_DRAW_LOSS", "CUMULATIVE_POINTS"].includes(form.scoringMode) && <div className="scoring-points-grid"><label><FieldLabel>Puntos por victoria</FieldLabel><input type="number" value={form.pointsWin} onChange={(event) => update("pointsWin", event.target.value)} /></label><label><FieldLabel>Puntos por empate</FieldLabel><input type="number" value={form.pointsDraw} onChange={(event) => update("pointsDraw", event.target.value)} /></label><label><FieldLabel>Puntos por derrota</FieldLabel><input type="number" value={form.pointsLoss} onChange={(event) => update("pointsLoss", event.target.value)} /></label></div>}{form.scoringMode === "TARGET_SCORE" && <label><FieldLabel help={{ title: "Objetivo de puntuación", text: "La partida termina al alcanzar o superar este valor." }}>Objetivo de puntuación</FieldLabel><input type="number" min="1" value={form.targetScore ?? ""} onChange={(event) => update("targetScore", event.target.value)} aria-invalid={Boolean(errors.targetScore)} />{errors.targetScore && <small className="competition-field-error">{errors.targetScore}</small>}</label>}</div><aside className="scoring-layout-secondary"><div className="scoring-primary"><small>Criterio principal</small><strong>{primary}</strong><span>Se calcula con el sistema seleccionado.</span></div><TiebreakerEditor value={form.tieBreakers} scoringMode={form.scoringMode} onChange={(value) => update("tieBreakers", value)} error={errors?.tieBreakers} /></aside><details className="competition-rules-details scoring-layout-rules"><summary>Reglamento adicional</summary><textarea rows="5" value={form.rules} onChange={(event) => update("rules", event.target.value)} placeholder="Reglas descriptivas confirmadas por la organización" /><small className="judge-help">El texto es descriptivo; solo las reglas implementadas por el motor modifican la puntuación o el estado.</small></details></div>;
}

function BattleRoyaleWizardAux({ step, form, update, registrations, eligibleRegistrations, effectiveExternal, errors }) {
  if (step !== 3 && step !== 4) return null;
  const numericRegistrations = registrations !== null && registrations !== undefined && Number.isFinite(Number(registrations)) ? Number(registrations) : null;
  const numericEligible = eligibleRegistrations !== null && eligibleRegistrations !== undefined && Number.isFinite(Number(eligibleRegistrations)) ? Number(eligibleRegistrations) : null;
  const rawParticipants = numericEligible ?? numericRegistrations;
  const capacityLimit = Number.isFinite(Number(effectiveExternal)) && Number(effectiveExternal) > 0 ? Number(effectiveExternal) : null;
  const estimatedParticipants = rawParticipants === null ? null : capacityLimit === null ? rawParticipants : Math.min(rawParticipants, capacityLimit);
  const estimatedLobbies = estimatedParticipants !== null && Number(form.lobbySize) ? Math.ceil(estimatedParticipants / Number(form.lobbySize)) : null;
  if (step === 3) return form.format === "BATTLE_ROYALE" ? <section className="battle-royale-aux competition-wizard-section"><div className="competition-section-heading"><div><span className="judge-eyebrow">CONFIGURACIÓN BR</span><h4>Distribución y resumen</h4><p>Son estimaciones; la generación final usa participantes elegibles reales.</p></div></div>{estimatedLobbies > 1 && <label><span className="competition-field-label">Distribución de participantes</span><select value={form.distribution || "BALANCED"} onChange={(event) => update("distribution", event.target.value)}><option value="BALANCED">Automática equilibrada</option><option value="RANDOM">Aleatoria</option><option value="REPRODUCIBLE_DRAW">Sorteo reproducible</option><option value="MANUAL">Manual en Tournament Studio</option></select></label>}<div className="competition-capacity-summary battle-royale-summary"><div><small>Cupo máximo</small><strong>{effectiveExternal ?? "No informado"}</strong><span>Origen: videojuego o límite configurado</span></div><div><small>Inscritos</small><strong>{numericRegistrations ?? "No disponible"}</strong><span>Inscripciones recibidas</span></div><div><small>Elegibles previstos</small><strong>{numericEligible ?? "No disponible"}</strong><span>Estimación para la vista previa</span></div><div><small>Lobbies estimados</small><strong>{estimatedLobbies ?? "Pendiente"}</strong></div><div><small>Encuentros totales</small><strong>{estimatedLobbies !== null && form.scoredMatches ? estimatedLobbies * Number(form.scoredMatches) : "Pendiente"}</strong><span>{form.scoredMatches || "—"} partidas puntuables por competidor</span></div></div></section> : null;
  if (step !== 4) return null;
  return <ScoringStepLayout form={form} update={update} errors={errors} />;
}

function StructurePreview({ step, format, participants, lobbySize, scoredMatches, groupCount, groupCapacity }) {
  if (step !== 3) return null;
  if (participants === null || participants === undefined) return <section className="structure-preview"><div className="structure-preview-heading"><div><span className="judge-eyebrow">VISTA PREVIA</span><h4>Preparando estructura</h4></div></div><div className="structure-preview-skeleton"><i /><i /><i /></div></section>;
  const count = Math.max(0, Number(participants) || 0);
  if (!count) return <section className="structure-preview"><div className="structure-preview-heading"><div><span className="judge-eyebrow">VISTA PREVIA</span><h4>Sin participantes elegibles todavía</h4><p>La estructura se estimará cuando existan participantes elegibles.</p></div></div></section>;
  const lobbyCapacity = Number(lobbySize);
  const scoredCount = Number(scoredMatches);
  const groupsCount = Number(groupCount);
  const previewValid = format === "BATTLE_ROYALE" ? Number.isInteger(lobbyCapacity) && lobbyCapacity >= 3 && Number.isInteger(scoredCount) && scoredCount >= 1 : format.includes("GROUPS") ? Number.isInteger(groupsCount) && groupsCount >= 1 && Number(groupCapacity) >= 2 : format === "ROUND_ROBIN" ? count >= 2 : count >= 2;
  if (!previewValid) return <section className="structure-preview"><div className="structure-preview-heading"><div><span className="judge-eyebrow">VISTA PREVIA</span><h4>Completa la configuración</h4><p>No se generará una vista previa hasta que los campos requeridos sean válidos.</p></div></div></section>;
  const title = format === "BATTLE_ROYALE" ? "Lobbies y partidas puntuables" : format === "ROUND_ROBIN" ? "Jornadas y enfrentamientos" : format.includes("GROUPS") ? "Grupos e integrantes previstos" : format === "SINGLE_ELIMINATION" || format === "DOUBLE_ELIMINATION" ? "Bracket estimado" : "Partidas previstas";
  const groups = Math.max(1, Number(groupCount) || 1);
  const capacity = format === "BATTLE_ROYALE" ? lobbyCapacity : Math.max(3, Number(lobbySize) || 1);
  const lobbyCount = Math.max(1, Math.ceil(count / capacity));
  const cards = format === "BATTLE_ROYALE" ? Array.from({ length: scoredCount }, (_, index) => <article className="structure-preview-card" key={`match-${index}`}><span className="structure-preview-icon">P{index + 1}</span><div><strong>Partida {index + 1}</strong><small>{count} participantes previstos · {lobbyCount} lobby{lobbyCount === 1 ? "" : "s"}</small><small>Clasificación acumulada</small></div></article>) : format.includes("GROUPS") ? Array.from({ length: groups }, (_, index) => <article className="structure-preview-card" key={`group-${index}`}><span className="structure-preview-icon">G{index + 1}</span><div><strong>Grupo {index + 1}</strong><small>{Math.min(Number(groupCapacity) || Math.ceil(count / groups), Math.ceil(count / groups))} integrantes previstos</small><small>Clasificación por grupo</small></div></article>) : format === "ROUND_ROBIN" ? Array.from({ length: Math.max(1, count - 1) }, (_, index) => <article className="structure-preview-card" key={`round-${index}`}><span className="structure-preview-icon">J{index + 1}</span><div><strong>Jornada {index + 1}</strong><small>{Math.ceil(count / 2)} enfrentamientos previstos</small><small>Todos contra todos</small></div></article>) : <article className="structure-preview-card structure-preview-bracket-card"><span className="structure-preview-icon">{format === "DOUBLE_ELIMINATION" ? "⇄" : "↘"}</span><div><strong>{format === "DOUBLE_ELIMINATION" ? "Cuadro superior e inferior" : "Eliminación directa"}</strong><small>{Math.max(1, Math.ceil(Math.log2(count)))} rondas estimadas · {count} participantes</small><small>{format === "DOUBLE_ELIMINATION" ? "Doble oportunidad antes de la final" : "Cruces eliminatorios"}</small></div></article>;
  return <section className={`structure-preview structure-preview-${format.toLowerCase()}`}><div className="structure-preview-heading"><div><span className="judge-eyebrow">VISTA PREVIA ESTIMADA</span><h4>{title}</h4><p>Se actualizará con participantes reales y elegibles al generar la estructura.</p></div><span className="structure-preview-count"><strong>{count}</strong><small>elegibles previstos</small></span></div><div className="structure-preview-grid">{cards}</div></section>;
}

function FieldHelp({ title, text, example, consequence }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => { if (ref.current && !ref.current.contains(event.target)) setOpen(false); };
    const escape = (event) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", escape); };
  }, [open]);
  return <span className="competition-field-help" ref={ref}>
    <button type="button" aria-label={`Ayuda: ${title}`} aria-expanded={open} onClick={() => setOpen((value) => !value)}>?</button>
    {open && <span className="competition-help-popover" role="status"><strong>{title}</strong><span>{text}</span>{example && <small><b>Ejemplo:</b> {example}</small>}{consequence && <small><b>Impacto:</b> {consequence}</small>}</span>}
  </span>;
}

function FieldLabel({ children, help }) {
  const derived = wizardFieldBridge;
  const derivedValue = children === "Victorias necesarias" ? (derived?.winsRequired || 1) : children === "Modalidad" && derived?.modalityLocked ? modeLabel(derived.modality) : children === "Competidores por partida" && derived?.fixedCompetitors ? "2" : null;
  const displayChildren = children === "Motor de puntuación" ? "Sistema de puntuación" : children;
  return <span className="competition-field-label">{displayChildren}{help && <FieldHelp {...help} />}{derivedValue !== null && <span className="competition-derived-value">{derivedValue}</span>}</span>;
}

function TiebreakerEditor({ value, scoringMode, onChange, error }) {
  const selected = Array.isArray(value) ? value : [];
  const allowed = tieBreakerModes[scoringMode] || tieBreakerModes.DIRECT_RESULT;
  const options = tieBreakerOptions.filter(([key]) => allowed.includes(key));
  const move = (index, direction) => {
    const next = [...selected];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  const remove = (index) => onChange(selected.filter((_, current) => current !== index));
  const add = (event) => {
    const key = event.target.value;
    if (key && !selected.includes(key)) onChange([...selected, key]);
    event.target.value = "";
  };
  return <div className="competition-tiebreaker-editor"><div className="competition-tiebreaker-heading"><FieldLabel help={{ title: "Criterios de desempate", text: "Se aplican en el orden mostrado cuando dos competidores tienen el mismo resultado. El motor solo ofrece criterios que puede calcular.", example: "Puntos → Victorias → Enfrentamiento directo" }}>Desempates</FieldLabel><small>Primero se aplica el criterio superior.</small></div><ol className="competition-tiebreaker-list" aria-label="Orden de criterios de desempate">{selected.map((key, index) => { const option = tieBreakerOptions.find(([item]) => item === key); return <li key={`${key}-${index}`} draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", String(index))} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const from = Number(event.dataTransfer.getData("text/plain")); if (!Number.isInteger(from) || from === index) return; const next = [...selected]; const [moved] = next.splice(from, 1); next.splice(index, 0, moved); onChange(next); }}><span className="competition-tiebreaker-rank">{index + 1}</span><span className="competition-tiebreaker-name"><strong>{option?.[1] || key}</strong><small>{option?.[2] || "Criterio heredado; se conserva como identificador técnico."}</small></span><button type="button" aria-label={`Subir ${option?.[1] || key}`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button><button type="button" aria-label={`Bajar ${option?.[1] || key}`} disabled={index === selected.length - 1} onClick={() => move(index, 1)}>↓</button><button type="button" aria-label={`Quitar ${option?.[1] || key}`} onClick={() => remove(index)}>×</button></li>; })}</ol><select className="competition-tiebreaker-add" defaultValue="" onChange={add} aria-label="Agregar criterio de desempate"><option value="">Agregar criterio…</option>{options.filter(([key]) => !selected.includes(key)).map(([key, name]) => <option value={key} key={key}>{name}</option>)}</select>{error && <small className="competition-field-error">{error}</small>}<small className="judge-help">Arrastra un criterio o usa los botones para cambiar el orden. El payload guarda únicamente los identificadores técnicos.</small></div>;
}

function initialForm(game, competition) {
  const config = competition?.competitiveConfiguration || {};
  const participant = config.participant || {};
  const team = config.team || {};
  const defaults = config.defaults || {};
  const match = defaults.match || {};
  const scoring = defaults.scoring || {};
  const classification = defaults.classification || {};
  const phase = config.phases?.[0] || {};
  const supported = Array.isArray(game?.modality) ? game.modality : [];
  const modality = competition?.modality || (supported.length === 1 ? supported[0] : "INDIVIDUAL");
  const format = competition?.tournamentFormat || config.format?.kind || "SINGLE_ELIMINATION";
  const external = competition?.capacity ? { value: competition.capacity.externalLimit ?? null, unit: competition.capacity.externalUnit || "UNKNOWN", syncedAt: competition.capacity.externalSyncedAt || null, effectiveLimit: competition.capacity.effectiveLimit ?? null } : game?.externalCapacity || {};
  const customCapacityLimit = competition?.capacity?.customLimit ?? (competition?.capacity ? null : competition?.maxParticipants ?? null);
  return {
    name: competition?.name || "",
    description: competition?.description || "",
    modality,
    capacityPolicy: competition?.capacity?.policy || (competition?.maxParticipants !== null && competition?.maxParticipants !== undefined ? "CUSTOM_LIMIT" : "INHERIT_EXTERNAL"),
    customCapacityLimit,
    minEntries: participant.minEntries ?? null,
    format,
    legs: config.format?.legs || 1,
    competitorsPerMatch: match.competitorsPerMatch || (format === "BATTLE_ROYALE" ? phase.lobbySize || 10 : 2),
    seriesFormat: match.seriesFormat || (format === "BATTLE_ROYALE" ? "POINTS_WINDOW" : "BO1"),
    roundsScorable: match.roundsScorable ?? null,
    scoringMode: competition?.scoringEngine || scoring.mode || (format === "BATTLE_ROYALE" ? "BATTLE_ROYALE_POINTS" : "DIRECT_RESULT"),
    allowDraw: scoring.allowDraw === true,
    pointsWin: scoring.points?.win ?? 3,
    pointsDraw: scoring.points?.draw ?? 1,
    pointsLoss: scoring.points?.loss ?? 0,
    targetScore: scoring.targetScore ?? null,
    placementRules: placementRulesFromMap(scoring.pointsByPlacement),
    pointsPerElimination: scoring.pointsPerElimination ?? null,
    groupCount: phase.groupCount ?? null,
    groupCapacity: phase.groupCapacity ?? null,
    qualifiedPerGroup: phase.qualifiedPerGroup ?? classification.qualifiedPerGroup ?? null,
    lobbySize: phase.lobbySize ?? match.competitorsPerMatch ?? null,
    scoredMatches: phase.scoredMatches ?? null,
    distribution: format === "SINGLE_ELIMINATION" ? "RANDOM" : phase.distribution || "BALANCED",
    teamPlayers: team.playersPerTeam ?? null,
    teamSubstitutes: team.maxSubstitutes ?? 0,
    teamMinimum: team.minimumPlayersToStart ?? null,
    tieBreakers: Array.isArray(classification.tieBreakers) && classification.tieBreakers.length ? classification.tieBreakers : ["POINTS"],
    rules: competition?.rules || "",
    eventMode: competition?.eventMode || "PRESENCIAL",
    logistics: competition?.logistics || {},
    external,
  };
}

function configFromForm(form) {
  const phaseKind = formatPhaseKind[form.format] || "BRACKET";
  const isBattleRoyale = form.format === "BATTLE_ROYALE";
  const series = isBattleRoyale ? "POINTS_WINDOW" : form.seriesFormat || "BO1";
  const winsRequired = series === "BO5" ? 3 : series === "BO3" ? 2 : 1;
  const match = {
    competitorsPerMatch: Number(form.format === "BATTLE_ROYALE" ? form.lobbySize : form.competitorsPerMatch) || 2,
    seriesFormat: series,
    winsRequired,
    scoringUnit: form.scoringMode === "MAP_WINS" ? "MAP" : form.scoringMode === "ROUND_WINS" ? "ROUND" : form.format === "BATTLE_ROYALE" ? "SESSION" : "GAME",
    roundsScorable: numberValue(form.roundsScorable),
    durationMinutes: null,
  };
  const scoring = {
    mode: form.scoringMode,
    points: ["WIN_DRAW_LOSS", "CUMULATIVE_POINTS"].includes(form.scoringMode) ? { win: Number(form.pointsWin), draw: Number(form.pointsDraw), loss: Number(form.pointsLoss) } : null,
    allowDraw: Boolean(form.allowDraw),
    targetScore: form.scoringMode === "TARGET_SCORE" ? numberValue(form.targetScore) : null,
    pointsByPlacement: ["BATTLE_ROYALE_POINTS", "POSITION_POINTS", "CUMULATIVE_POINTS"].includes(form.scoringMode) ? placementRulesToMap(form.placementRules) : null,
    pointsPerElimination: form.scoringMode === "BATTLE_ROYALE_POINTS" ? numberValue(form.pointsPerElimination) : null,
    metrics: [],
  };
  const classification = {
    tieBreakers: Array.isArray(form.tieBreakers) ? form.tieBreakers : [],
    qualifiers: null,
    qualifiedPerGroup: form.format.includes("GROUPS") ? numberValue(form.qualifiedPerGroup) : null,
    positionPoints: null,
  };
  const phases = [{
    id: "main",
    kind: phaseKind,
    order: 1,
    match,
    scoring,
    classification,
    groupCount: form.format.includes("GROUPS") ? numberValue(form.groupCount) : null,
    groupCapacity: form.format.includes("GROUPS") ? numberValue(form.groupCapacity) : null,
    qualifiedPerGroup: form.format.includes("GROUPS") ? numberValue(form.qualifiedPerGroup) : null,
    lobbySize: form.format === "BATTLE_ROYALE" ? numberValue(form.lobbySize) : null,
    scoredMatches: form.format === "BATTLE_ROYALE" || form.format === "POINTS_TABLE" ? numberValue(form.scoredMatches) : null,
    bracket: form.format === "DOUBLE_ELIMINATION" ? "UPPER_LOWER" : "SINGLE",
    distribution: form.format === "SINGLE_ELIMINATION" ? "RANDOM" : form.distribution || "BALANCED",
    rounds: [],
  }];
  if (form.format === "GROUPS_AND_BRACKET") phases.push({ id: "bracket", kind: "BRACKET", order: 2, source: { type: "GROUP_POSITION", phaseId: "main", count: numberValue(form.qualifiedPerGroup) || 1 } });
  return {
    schemaVersion: 1,
    participant: { kind: form.modality, capacityUnit: "COMPETITOR", minEntries: numberValue(form.minEntries), maxEntries: form.external.effectiveLimit ?? form.external.value ?? null },
    team: form.modality === "TEAM" ? { playersPerTeam: Number(form.teamPlayers), maxSubstitutes: Number(form.teamSubstitutes), minimumPlayersToStart: Number(form.teamMinimum) } : null,
    format: { kind: form.format, legs: form.legs === 2 ? 2 : 1 },
    defaults: { match, scoring, classification },
    phases,
  };
}

function errorsFor(form, game, capabilities) {
  const errors = {};
  if (form.name.trim().length < 3) errors.name = "Escribe un nombre de al menos 3 caracteres.";
  const supported = Array.isArray(game?.modality) ? game.modality : [];
  if (!supported.includes(form.modality)) errors.modality = "Esta modalidad no está habilitada para el videojuego.";
  if (form.capacityPolicy === "CUSTOM_LIMIT" && (!Number.isInteger(Number(form.customCapacityLimit)) || Number(form.customCapacityLimit) < 1)) errors.customCapacityLimit = "Define un límite personalizado mayor que cero.";
  const capability = capabilities.find((item) => item.key === form.format);
  if (!capability || capability.status !== "ENABLED" || capability.domains?.generation !== true) errors.format = "El backend no declara este formato como ejecutable.";
  if (form.modality === "TEAM") {
    if (!Number.isInteger(Number(form.teamPlayers)) || Number(form.teamPlayers) < 1) errors.teamPlayers = "Indica los jugadores titulares por equipo.";
    if (!Number.isInteger(Number(form.teamSubstitutes)) || Number(form.teamSubstitutes) < 0) errors.teamSubstitutes = "Los suplentes deben ser cero o más.";
    if (!Number.isInteger(Number(form.teamMinimum)) || Number(form.teamMinimum) < 1 || Number(form.teamMinimum) > Number(form.teamPlayers)) errors.teamMinimum = "Debe estar entre 1 y los titulares por equipo.";
  }
  if (form.format.includes("GROUPS")) {
    if (!Number.isInteger(Number(form.groupCount)) || Number(form.groupCount) < 1) errors.groupCount = "Indica cuántos grupos existirán.";
    if (!Number.isInteger(Number(form.groupCapacity)) || Number(form.groupCapacity) < 2) errors.groupCapacity = "Cada grupo necesita capacidad para al menos 2 competidores.";
    if (!Number.isInteger(Number(form.qualifiedPerGroup)) || Number(form.qualifiedPerGroup) < 1) errors.qualifiedPerGroup = "Indica cuántos clasifican por grupo.";
  }
  if (form.format === "BATTLE_ROYALE") {
    if (!Number.isInteger(Number(form.lobbySize)) || Number(form.lobbySize) < 3) errors.lobbySize = "Un lobby necesita al menos 3 competidores.";
    if (!Number.isInteger(Number(form.scoredMatches)) || Number(form.scoredMatches) < 1) errors.scoredMatches = "Indica cuántas partidas puntuarán.";
    if (!placementRulesToMap(form.placementRules)) errors.placementRules = "Configura al menos una regla de posición.";
    else if (placementRulesValidation(form.placementRules, Number(form.lobbySize)).length) errors.placementRules = "Corrige los rangos superpuestos o fuera del lobby.";
  }
  if (["BATTLE_ROYALE_POINTS", "POSITION_POINTS"].includes(form.scoringMode) && !placementRulesToMap(form.placementRules)) errors.placementRules = "Este motor necesita reglas de posición.";
  if (Array.isArray(form.tieBreakers) && new Set(form.tieBreakers.map((value) => String(value).trim().toUpperCase())).size !== form.tieBreakers.length) errors.tieBreakers = "No repitas criterios de desempate.";
  if (form.scoringMode === "TARGET_SCORE" && (!Number.isInteger(Number(form.targetScore)) || Number(form.targetScore) < 1)) errors.targetScore = "Define un objetivo de puntuación mayor que cero.";
  if (["BO3", "BO5"].includes(form.seriesFormat) && Number(form.seriesFormat === "BO3" ? 2 : 3) !== Number(form.winsRequired || (form.seriesFormat === "BO3" ? 2 : 3))) errors.seriesFormat = "El formato de serie calcula automáticamente las victorias necesarias.";
  return errors;
}

export function CompetitionWizard({ gameId, game, api, token, notify, onCreated, competition, onClose }) {
  const [open, setOpen] = useState(Boolean(competition));
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [capabilities, setCapabilities] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionId, setSuggestionId] = useState("");
  const [registrations, setRegistrations] = useState(null);
  const [eligibleRegistrations, setEligibleRegistrations] = useState(null);
  const [gameSnapshot, setGameSnapshot] = useState(game);
  const [errors, setErrors] = useState({});
  const [form, setForm] = useState(() => initialForm(game, competition));
  const currentGame = gameSnapshot || game || {};
  const supportedModalities = Array.isArray(currentGame.modality) ? currentGame.modality : [];
  const modalityLocked = supportedModalities.length === 1;
  const availableFormats = useMemo(() => formatOptions.map(([key, name, description]) => ({ key, name, description, capability: capabilities.find((item) => item.key === key) })), [capabilities]);
  const external = currentGame.externalCapacity || form.external || {};
  const effectiveExternal = form.capacityPolicy === "CUSTOM_LIMIT" ? Number(form.customCapacityLimit) || null : external.value ?? null;
  const rawPreviewParticipants = eligibleRegistrations ?? (registrations !== null && Number.isFinite(Number(registrations)) ? Number(registrations) : null);
  const previewParticipants = rawPreviewParticipants === null ? null : effectiveExternal !== null && Number(effectiveExternal) > 0 ? Math.min(Number(rawPreviewParticipants), Number(effectiveExternal)) : Number(rawPreviewParticipants);

  wizardFieldBridge = { winsRequired: form.seriesFormat === "BO5" ? 3 : form.seriesFormat === "BO3" ? 2 : 1, modality: form.modality, modalityLocked, fixedCompetitors: ["SINGLE_ELIMINATION", "DOUBLE_ELIMINATION", "ROUND_ROBIN", "GROUPS", "GROUPS_AND_BRACKET"].includes(form.format) };
  useEffect(() => { setGameSnapshot(game); }, [game]);
  useEffect(() => { if (competition) setOpen(true); }, [competition?.id]);
  useEffect(() => { if (!open || !gameId) return undefined; let active = true; setRegistrations("Cargando…"); setEligibleRegistrations(null); const modality = form.modality ? `&modality=${encodeURIComponent(form.modality)}` : ""; Promise.all([api("/judge/competitive-capabilities", {}, token), api(`/judge/games/${gameId}/participants?page=1&limit=1${modality}`, {}, token).catch(() => null), api(`/judge/games/${gameId}/templates`, {}, token).catch(() => null)]).then(([caps, participantResponse, templateResponse]) => { if (!active) return; setCapabilities(Array.isArray(caps.data) ? caps.data : []); setRegistrations(participantResponse?.pagination?.total ?? null); setEligibleRegistrations(participantResponse?.stats?.eligible ?? null); setSuggestions(Array.isArray(templateResponse?.data) ? templateResponse.data : []); }).catch(() => { if (active) { setCapabilities([]); setRegistrations(null); setEligibleRegistrations(null); setSuggestions([]); } }); return () => { active = false; }; }, [api, gameId, open, token, form.modality]);
  useEffect(() => { if (!open) return; const next = initialForm(currentGame, competition); setForm(next); setSuggestionId(""); setErrors({}); setStep(1); }, [open, competition?.id]);
  useEffect(() => { if (modalityLocked && supportedModalities[0] !== form.modality) setForm((current) => ({ ...current, modality: supportedModalities[0], teamPlayers: supportedModalities[0] === "TEAM" ? current.teamPlayers : null, teamSubstitutes: supportedModalities[0] === "TEAM" ? current.teamSubstitutes : 0, teamMinimum: supportedModalities[0] === "TEAM" ? current.teamMinimum : null })); }, [form.modality, modalityLocked, supportedModalities]);
  useEffect(() => { if (form.format !== "BATTLE_ROYALE" || form.scoringMode === "BATTLE_ROYALE_POINTS") return; setForm((current) => ({ ...current, scoringMode: "BATTLE_ROYALE_POINTS" })); }, [form.format, form.scoringMode]);
  useEffect(() => { document.body.classList.toggle("battle-royale-mode", form.format === "BATTLE_ROYALE"); return () => document.body.classList.remove("battle-royale-mode"); }, [form.format]);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const updateLogistics = (key, value) => setForm((current) => ({ ...current, logistics: { ...(current.logistics || {}), [key]: value } }));
  const close = () => { if (saving) return; setOpen(false); setStep(1); setErrors({}); onClose?.(); };
  const openNew = () => { setForm(initialForm(currentGame, null)); setStep(1); setErrors({}); setOpen(true); };
  const applySuggestion = (value) => { setSuggestionId(value); const template = suggestions.find((item) => String(item._id) === String(value)); if (!template) return; const match = template.defaultMatchConfig || {}; const scoringTemplate = template.scoringConfig || {}; const suggestedRules = placementRulesFromMap(scoringTemplate.placementPoints || scoringTemplate.pointsByPlacement); const bestOf = Number(match.bestOf); setForm((current) => ({ ...current, modality: template.modality || current.modality, capacityPolicy: template.participantConfig?.maxEntries ? "CUSTOM_LIMIT" : "INHERIT_EXTERNAL", customCapacityLimit: template.participantConfig?.maxEntries ?? null, format: template.tournamentFormat || current.format, scoringMode: template.scoringEngine || current.scoringMode, seriesFormat: bestOf === 5 ? "BO5" : bestOf === 3 ? "BO3" : "BO1", targetScore: match.targetScore ?? current.targetScore, placementRules: suggestedRules.length ? suggestedRules : current.placementRules, pointsPerElimination: scoringTemplate.pointsPerElimination ?? current.pointsPerElimination, teamPlayers: template.teamConfig?.playersPerTeam ?? current.teamPlayers, teamSubstitutes: template.teamConfig?.maxSubstitutes ?? current.teamSubstitutes ?? 0, teamMinimum: template.teamConfig?.minimumPlayersToStart ?? current.teamMinimum, rules: Array.isArray(template.rules) ? template.rules.join("\n") : current.rules })); };
  const refreshCapacity = async () => { setRefreshing(true); try { const response = await api(`/judge/games/${gameId}/refresh-capacity`, { method: "POST" }, token); setGameSnapshot(response.data?.game || currentGame); update("external", response.data?.game?.externalCapacity || {}); notify.success(response.message || "Cupo externo actualizado."); } catch (error) { notify.error(error.message); } finally { setRefreshing(false); } };
  const next = (event) => { event?.preventDefault?.(); const nextErrors = errorsFor(form, currentGame, capabilities); const stepFields = step === 1 ? ["name"] : step === 2 ? ["modality", "customCapacityLimit", "teamPlayers", "teamSubstitutes", "teamMinimum"] : step === 3 ? ["format", "groupCount", "groupCapacity", "qualifiedPerGroup", "lobbySize", "scoredMatches"] : step === 4 ? ["placementRules", "targetScore", "tieBreakers"] : []; const visibleErrors = Object.fromEntries(Object.entries(nextErrors).filter(([key]) => stepFields.includes(key))); setErrors(visibleErrors); if (Object.keys(visibleErrors).length) return; if (step < 5) setStep((value) => value + 1); };
  const save = async (event) => { event.preventDefault(); const nextErrors = errorsFor(form, currentGame, capabilities); setErrors(nextErrors); if (Object.keys(nextErrors).length) { const first = Object.keys(nextErrors).find((key) => ["name", "modality", "customCapacityLimit", "teamPlayers", "teamSubstitutes", "teamMinimum", "format", "groupCount", "groupCapacity", "qualifiedPerGroup", "lobbySize", "scoredMatches", "placementRules", "targetScore", "tieBreakers"].includes(key)); if (first) setStep(["name"].includes(first) ? 1 : ["modality", "customCapacityLimit", "teamPlayers", "teamSubstitutes", "teamMinimum"].includes(first) ? 2 : ["placementRules", "targetScore", "tieBreakers"].includes(first) ? 4 : 3); return; } setSaving(true); try { const payload = { name: form.name.trim(), description: form.description.trim() || null, eventMode: form.eventMode, logistics: form.logistics, modality: form.modality, competitionType: form.format === "BATTLE_ROYALE" ? "BATTLE_ROYALE" : form.modality === "TEAM" ? "TEAM_VS_TEAM" : form.format === "ROUND_ROBIN" ? "FREE_FOR_ALL" : "DUEL", tournamentFormat: form.format, scoringEngine: form.scoringMode, scoringSystem: form.format === "POINTS_TABLE" ? "POINTS" : form.format.includes("GROUPS") ? "GROUPS" : "SINGLE_ELIMINATION", capacityPolicy: form.capacityPolicy, customCapacityLimit: form.capacityPolicy === "CUSTOM_LIMIT" ? Number(form.customCapacityLimit) : null, maxParticipants: form.capacityPolicy === "CUSTOM_LIMIT" ? Number(form.customCapacityLimit) : null, rules: form.rules, competitiveConfiguration: configFromForm({ ...form, external: { ...external, effectiveLimit: effectiveExternal } }) }; const response = await api(competition ? `/judge/competitions/${competition.id}` : `/judge/games/${gameId}/competitions`, { method: competition ? "PATCH" : "POST", body: JSON.stringify(payload) }, token); notify.success(response.message || (competition ? "Competición actualizada." : "Competición creada.")); onCreated?.(response.data); close(); } catch (error) { notify.error(error.message); } finally { setSaving(false); } };
  if (!open) return <button type="button" className="judge-primary-button" onClick={openNew}>Nueva competición</button>;
  return <div className="judge-dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && close()}><form className="judge-competition-wizard" onSubmit={step < 5 ? next : save} role="dialog" aria-modal="true" aria-label={competition ? "Editar competición" : "Nueva competición"}>
    <header className="judge-competition-wizard-header"><div><span className="judge-eyebrow">{competition ? "EDITAR COMPETICIÓN" : "NUEVA COMPETICIÓN"}</span><h2>{form.name || "Configura el evento"}</h2><p>{currentGame.name || "Videojuego asignado"} · {modeLabel(form.modality)}{effectiveExternal !== null ? ` · ${effectiveExternal} competidores` : " · cupo pendiente"}</p></div><button type="button" className="judge-link-button" onClick={close}>Cerrar</button></header>
    <nav className="competition-wizard-steps" aria-label="Pasos de configuración">{["General", "Participación", "Estructura", "Puntuación", "Revisión"].map((label, index) => <button key={label} type="button" className={step === index + 1 ? "active" : step > index + 1 ? "done" : ""} disabled={index + 1 > step} onClick={() => index + 1 < step && setStep(index + 1)}>{index + 1}<span>{label}</span></button>)}</nav>
    <div className="judge-competition-wizard-body">
      <BattleRoyaleWizardAux step={step} form={form} update={update} registrations={registrations} eligibleRegistrations={eligibleRegistrations} effectiveExternal={effectiveExternal} errors={errors} />
      <StructurePreview step={step} format={form.format} participants={previewParticipants} lobbySize={form.lobbySize} scoredMatches={form.scoredMatches} groupCount={form.groupCount} groupCapacity={form.groupCapacity} />
      {step === 1 && <section className="competition-wizard-section"><div className="competition-section-heading"><div><span className="judge-eyebrow">PASO 1</span><h3>Información general</h3><p>Identifica la competición y el contexto del evento.</p></div></div><div className="competition-general-grid"><label><FieldLabel help={{ title: "Nombre de la competición", text: "Es el nombre visible para jueces y participantes.", example: "Fortnite clasificatorio 2026" }}>Nombre de la competición</FieldLabel><input autoFocus value={form.name} onChange={(event) => update("name", event.target.value)} aria-invalid={Boolean(errors.name)} />{errors.name && <small className="competition-field-error">{errors.name}</small>}</label><label><FieldLabel help={{ title: "Descripción", text: "Resume el alcance del evento; no cambia el motor competitivo." }}>Descripción opcional</FieldLabel><textarea rows="3" value={form.description} onChange={(event) => update("description", event.target.value)} /></label><label><FieldLabel>Modalidad del evento</FieldLabel><select value={form.eventMode} onChange={(event) => update("eventMode", event.target.value)}><option value="PRESENCIAL">Presencial</option><option value="VIRTUAL">Virtual</option><option value="HIBRIDA">Híbrida</option></select></label>{form.eventMode !== "PRESENCIAL" && <label><FieldLabel>Plataforma virtual</FieldLabel><input value={form.logistics?.platform || ""} onChange={(event) => updateLogistics("platform", event.target.value)} placeholder="Discord, Meet, Teams" /></label>}</div><div className="competition-location-note"><strong>El lugar físico se configura en Espacios y aulas.</strong><span>Así se evita duplicar sedes aquí y se conserva la disponibilidad real de las aulas al programar las partidas.</span></div><label><FieldLabel>Configuración sugerida</FieldLabel><select value={suggestionId} onChange={(event) => applySuggestion(event.target.value)}><option value="">Crear desde cero</option>{suggestions.map((item) => <option value={item._id} key={item._id}>{item.name} · v{item.version}</option>)}</select><small className="judge-help">La sugerencia es opcional y todos sus valores siguen siendo editables.</small></label></section>}
      {step === 2 && <section className="competition-wizard-section"><div className="competition-section-heading"><div><span className="judge-eyebrow">PASO 2</span><h3>Participación y cupos</h3><p>La modalidad y el cupo se muestran con su origen real.</p></div><button type="button" className="judge-link-button" onClick={refreshCapacity} disabled={refreshing}>{refreshing ? "Actualizando…" : "Actualizar desde MariaDB"}</button></div><div className="competition-capacity-summary"><div><small>Cupo externo</small><strong>{external.value === null || external.value === undefined ? "No informado" : `${external.value} ${externalUnitLabel(external.unit)}`}</strong><span>Fuente: MariaDB · sincronizado: {formatDate(external.syncedAt)}</span></div><div><small>Inscritos actuales</small><strong>{registrations === null ? "No disponible" : registrations}</strong><span>Consulta de solo lectura</span></div><div><small>Límite efectivo</small><strong>{effectiveExternal === null ? "Sin límite verificado" : effectiveExternal}</strong><span>{form.capacityPolicy === "CUSTOM_LIMIT" ? "Límite personalizado" : "Heredado del videojuego"}</span></div></div><div className="judge-form-grid"><label><FieldLabel help={{ title: "Modalidad", text: "Determina si la unidad seleccionada es un jugador o un equipo.", consequence: "No se mezclan jugadores y equipos en una misma competición." }}>Modalidad</FieldLabel><select value={form.modality} disabled={modalityLocked} onChange={(event) => update("modality", event.target.value)} aria-invalid={Boolean(errors.modality)}>{supportedModalities.map((item) => <option key={item} value={item}>{modeLabel(item)}</option>)}</select>{modalityLocked && <small className="judge-help">Determinada por el videojuego y bloqueada para evitar una combinación incompatible.</small>}{errors.modality && <small className="competition-field-error">{errors.modality}</small>}</label><label><FieldLabel help={{ title: "Cupo externo", text: "Es el valor de juegos.max_participantes leído desde MariaDB. Su unidad puede no estar confirmada para juegos grupales." }}>Origen del cupo</FieldLabel><input value={external.value === null || external.value === undefined ? "No informado" : `${external.value} ${externalUnitLabel(external.unit)}`} disabled /></label></div><div className="competition-capacity-policy"><label><FieldLabel help={{ title: "Límite personalizado", text: "Permite usar un máximo propio sin superar el cupo externo cuando existe.", example: "MariaDB informa 40 y la competición usa 16.", consequence: "No se eliminan participantes si el cupo externo disminuye." }}>Política de capacidad</FieldLabel><select value={form.capacityPolicy} onChange={(event) => update("capacityPolicy", event.target.value)}><option value="INHERIT_EXTERNAL">Heredar cupo externo</option><option value="CUSTOM_LIMIT">Límite personalizado</option></select></label>{form.capacityPolicy === "CUSTOM_LIMIT" && <label><FieldLabel>Límite de la competición</FieldLabel><input type="number" min="1" value={form.customCapacityLimit ?? ""} onChange={(event) => update("customCapacityLimit", event.target.value)} aria-invalid={Boolean(errors.customCapacityLimit)} />{errors.customCapacityLimit && <small className="competition-field-error">{errors.customCapacityLimit}</small>}</label>}</div>{external.value === null || external.value === undefined ? <div className="competition-warning">MariaDB no informa un cupo verificable. No se inventará un límite; puedes definir uno personalizado.</div> : null}{form.modality === "TEAM" && <div className="competition-team-config"><h4>Composición del equipo</h4><div className="judge-form-grid"><label><FieldLabel help={{ title: "Jugadores titulares por equipo", text: "Cantidad que inicia una partida por equipo.", example: "5 titulares" }}>Titulares por equipo</FieldLabel><input type="number" min="1" value={form.teamPlayers ?? ""} onChange={(event) => update("teamPlayers", event.target.value)} aria-invalid={Boolean(errors.teamPlayers)} />{errors.teamPlayers && <small className="competition-field-error">{errors.teamPlayers}</small>}</label><label><FieldLabel help={{ title: "Suplentes permitidos", text: "Máximo de integrantes de reserva; no son equipos por partida." }}>Suplentes permitidos</FieldLabel><input type="number" min="0" value={form.teamSubstitutes ?? 0} onChange={(event) => update("teamSubstitutes", event.target.value)} aria-invalid={Boolean(errors.teamSubstitutes)} />{errors.teamSubstitutes && <small className="competition-field-error">{errors.teamSubstitutes}</small>}</label><label><FieldLabel>Jugadores mínimos para iniciar</FieldLabel><input type="number" min="1" value={form.teamMinimum ?? ""} onChange={(event) => update("teamMinimum", event.target.value)} aria-invalid={Boolean(errors.teamMinimum)} />{errors.teamMinimum && <small className="competition-field-error">{errors.teamMinimum}</small>}</label></div>{form.teamPlayers && <p className="competition-inline-summary">{form.teamPlayers} titulares + {form.teamSubstitutes || 0} suplentes = máximo {(Number(form.teamPlayers) || 0) + (Number(form.teamSubstitutes) || 0)} integrantes por equipo.</p>}</div>}</section>}
      {step === 3 && <section className="competition-wizard-section"><div className="competition-section-heading"><div><span className="judge-eyebrow">PASO 3</span><h3>Estructura competitiva</h3><p>Elige una estructura que el backend pueda generar y publicar.</p></div></div><div className="competition-format-grid">{availableFormats.map((item) => { const disabled = !item.capability || item.capability.status !== "ENABLED" || item.capability.domains?.generation !== true; return <button type="button" key={item.key} className={`competition-format-card ${form.format === item.key ? "selected" : ""} ${disabled ? "disabled" : ""}`} disabled={disabled} onClick={() => update("format", item.key)}><span className="competition-format-icon">{item.key === "SINGLE_ELIMINATION" ? "↘" : item.key === "DOUBLE_ELIMINATION" ? "⇄" : item.key === "ROUND_ROBIN" ? "◌" : item.key.includes("GROUP") ? "▦" : item.key === "BATTLE_ROYALE" ? "✦" : "∑"}</span><strong>{item.name}</strong><small>{item.description}</small><FieldHelp title={item.name} text={formatHelp[item.key]} consequence={disabled ? "No está habilitado por el motor actual." : "Sus campos específicos aparecen debajo."} /></button>; })}</div>{errors.format && <small className="competition-field-error">{errors.format}</small>}<div className="judge-form-grid"><label><FieldLabel help={{ title: "Competidores por partida", text: "Cuántas unidades compiten simultáneamente; no es el tamaño de un equipo." }}>Competidores por partida</FieldLabel><input type="number" min="2" value={form.competitorsPerMatch} onChange={(event) => update("competitorsPerMatch", event.target.value)} disabled={form.format === "BATTLE_ROYALE"} /></label><label><FieldLabel help={{ title: "Formato de serie", text: "Define juegos, mapas o rondas necesarios para ganar la serie." }}>Formato de serie</FieldLabel><select value={form.seriesFormat} onChange={(event) => update("seriesFormat", event.target.value)}><option value="BO1">BO1 · una victoria</option><option value="BO3">BO3 · dos victorias</option><option value="BO5">BO5 · tres victorias</option></select></label></div>{form.format.includes("GROUPS") && <div className="judge-form-grid"><label><FieldLabel help={{ title: "Cantidad de grupos", text: "Número de grupos que se crearán." }}>Grupos</FieldLabel><input type="number" min="1" value={form.groupCount ?? ""} onChange={(event) => update("groupCount", event.target.value)} aria-invalid={Boolean(errors.groupCount)} />{errors.groupCount && <small className="competition-field-error">{errors.groupCount}</small>}</label><label><FieldLabel>Capacidad por grupo</FieldLabel><input type="number" min="2" value={form.groupCapacity ?? ""} onChange={(event) => update("groupCapacity", event.target.value)} aria-invalid={Boolean(errors.groupCapacity)} />{errors.groupCapacity && <small className="competition-field-error">{errors.groupCapacity}</small>}</label><label><FieldLabel help={{ title: "Clasificados", text: "Competidores que pasan de cada grupo a la siguiente fase." }}>Clasificados por grupo</FieldLabel><input type="number" min="1" value={form.qualifiedPerGroup ?? ""} onChange={(event) => update("qualifiedPerGroup", event.target.value)} aria-invalid={Boolean(errors.qualifiedPerGroup)} />{errors.qualifiedPerGroup && <small className="competition-field-error">{errors.qualifiedPerGroup}</small>}</label></div>}{form.format === "BATTLE_ROYALE" && <div className="judge-form-grid"><label><FieldLabel help={{ title: "Competidores por lobby", text: "Tamaño simultáneo del lobby; no representa jugadores por equipo." }}>Competidores por lobby</FieldLabel><input type="number" min="3" value={form.lobbySize ?? ""} onChange={(event) => update("lobbySize", event.target.value)} aria-invalid={Boolean(errors.lobbySize)} />{errors.lobbySize && <small className="competition-field-error">{errors.lobbySize}</small>}</label><label><FieldLabel>Partidas puntuables</FieldLabel><input type="number" min="1" value={form.scoredMatches ?? ""} onChange={(event) => update("scoredMatches", event.target.value)} aria-invalid={Boolean(errors.scoredMatches)} />{errors.scoredMatches && <small className="competition-field-error">{errors.scoredMatches}</small>}</label></div>}</section>}
      {step === 4 && <section className="competition-wizard-section"><div className="competition-section-heading"><div><span className="judge-eyebrow">PASO 4</span><h3>Puntuación y reglamento</h3><p>La estructura organiza partidas; este paso define cómo se evalúan.</p></div></div><div className="judge-form-grid"><label><FieldLabel help={{ title: "Sistema de puntuación", text: "Indica cómo se convierte el resultado de una partida en clasificación." }}>Motor de puntuación</FieldLabel><select value={form.scoringMode} onChange={(event) => update("scoringMode", event.target.value)}>{scoringOptions.filter(([key]) => form.format === "BATTLE_ROYALE" ? key === "BATTLE_ROYALE_POINTS" : form.format === "POINTS_TABLE" ? ["CUMULATIVE_POINTS", "POSITION_POINTS", "BATTLE_ROYALE_POINTS", "AGGREGATE_SCORE"].includes(key) : !["BATTLE_ROYALE_POINTS", "POSITION_POINTS"].includes(key)).map(([key, name]) => <option value={key} key={key}>{name}</option>)}</select></label><label><FieldLabel help={{ title: "Victorias necesarias", text: "Se calcula automáticamente: BO1=1, BO3=2, BO5=3." }}>Victorias necesarias</FieldLabel><input value={form.seriesFormat === "BO5" ? 3 : form.seriesFormat === "BO3" ? 2 : 1} disabled /></label></div>{["WIN_DRAW_LOSS", "CUMULATIVE_POINTS"].includes(form.scoringMode) && <div className="judge-form-grid"><label><FieldLabel>Puntos por victoria</FieldLabel><input type="number" value={form.pointsWin} onChange={(event) => update("pointsWin", event.target.value)} /></label><label><FieldLabel>Puntos por empate</FieldLabel><input type="number" value={form.pointsDraw} onChange={(event) => update("pointsDraw", event.target.value)} /></label><label><FieldLabel>Puntos por derrota</FieldLabel><input type="number" value={form.pointsLoss} onChange={(event) => update("pointsLoss", event.target.value)} /></label></div>}{form.scoringMode === "TARGET_SCORE" && <label><FieldLabel help={{ title: "Objetivo de puntuación", text: "La partida termina al alcanzar este objetivo; no es un formato BO." }}>Objetivo de puntuación</FieldLabel><input type="number" min="1" value={form.targetScore ?? ""} onChange={(event) => update("targetScore", event.target.value)} aria-invalid={Boolean(errors.targetScore)} />{errors.targetScore && <small className="competition-field-error">{errors.targetScore}</small>}</label>}{["BATTLE_ROYALE_POINTS", "POSITION_POINTS", "CUMULATIVE_POINTS"].includes(form.scoringMode) && <label className="legacy-placement-input"><FieldLabel>Puntos por posición</FieldLabel><input type="hidden" value="" readOnly />{errors.placementRules && <small className="competition-field-error">{errors.placementRules}</small>}</label>}{form.scoringMode === "BATTLE_ROYALE_POINTS" && <label className="legacy-elimination-input"><FieldLabel>Puntos por eliminación</FieldLabel><input type="hidden" value="" readOnly /></label>}<details className="competition-rules-details"><summary>Reglamento adicional</summary><textarea rows="5" value={form.rules} onChange={(event) => update("rules", event.target.value)} placeholder="Reglas descriptivas confirmadas por la organización" /><small className="judge-help">El texto es descriptivo; solo las reglas implementadas por el motor modifican la puntuación o el estado.</small></details></section>}
      {step === 5 && <section className="competition-wizard-section"><div className="competition-section-heading"><div><span className="judge-eyebrow">PASO 5</span><h3>Revisión</h3><p>Comprueba la configuración antes de guardar el borrador.</p></div></div><dl className="competition-review-grid"><div><dt>Competición</dt><dd>{form.name || "Pendiente"}</dd></div><div><dt>Videojuego</dt><dd>{currentGame.name || "Pendiente"}</dd></div><div><dt>Modalidad</dt><dd>{modeLabel(form.modality)}</dd></div><div><dt>Cupo</dt><dd>{effectiveExternal === null ? "Sin límite verificado" : `${effectiveExternal} ${externalUnitLabel(external.unit)}`}</dd></div><div><dt>Formato</dt><dd>{formatOptions.find(([key]) => key === form.format)?.[1] || form.format}</dd></div><div><dt>Puntuación</dt><dd>{scoringOptions.find(([key]) => key === form.scoringMode)?.[1] || form.scoringMode}</dd></div></dl><div className="competition-review-note"><strong>Se guardará como borrador.</strong><span>La generación, publicación y validación final siguen protegidas por el backend.</span></div></section>}
    </div><footer className="judge-competition-wizard-footer"><span className="competition-step-indicator">Paso {step} de 5</span><button type="button" className="judge-link-button" onClick={() => step > 1 ? setStep((value) => value - 1) : close()}>{step > 1 ? "Atrás" : "Cancelar"}</button><button type="submit" className="judge-primary-button" disabled={saving}>{saving ? "Guardando…" : step < 5 ? "Continuar" : competition ? "Guardar cambios" : "Crear borrador"}</button></footer>
  </form></div>;
}
