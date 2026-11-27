import React, { useEffect, useState } from "react";

const labels = {
  DRAFT: "Pendiente de configuración",
  READY: "Lista para comenzar",
  OPEN: "En preparación",
  IN_PROGRESS: "En competición",
  FINISHED: "Finalizada",
  CANCELLED: "Cancelada",
  INDIVIDUAL: "Individual",
  TEAM: "Grupal",
  SINGLE_ELIMINATION: "Eliminación directa",
  GROUPS: "Fase de grupos",
  POINTS_TABLE: "Tabla de puntos",
  ROUND_ROBIN: "Todos contra todos",
  DUEL: "Duelo",
  TEAM_VS_TEAM: "Equipo contra equipo",
  AGGREGATE_SCORE: "Marcador acumulado",
  GAME_WINS: "Partidas ganadas",
  ROUND_WINS: "Rondas ganadas",
  MAP_WINS: "Mapas ganados",
  DIRECT_RESULT: "Resultado directo",
  TARGET_SCORE: "Puntuación objetivo",
  BATTLE_ROYALE_POINTS: "Puntuación Battle Royale",
  MAP: "Mapa",
  ROUND: "Ronda",
  GAME: "Partida",
  POINT: "Punto",
};
const labelOf = (value) => labels[value] || value || "No definido";
const clone = (value) => JSON.parse(JSON.stringify(value));
const dateInput = (value) =>
  value ? new Date(value).toISOString().slice(0, 16) : "";
const numberValue = (value) => (value === "" ? null : Number(value));

function PropertyGrid({ items }) {
  return (
    <div className="property-grid">
      {items.map(([name, value]) => (
        <div className="property-item" key={name}>
          <small>{name}</small>
          <strong>
            {value === null || value === undefined || value === ""
              ? "—"
              : value}
          </strong>
        </div>
      ))}
    </div>
  );
}
function EditableSection({
  title,
  description,
  editing,
  onEdit,
  onCancel,
  children,
}) {
  return (
    <section className={`resource-section ${editing ? "is-editing" : ""}`}>
      <div className="resource-section-header">
        <div>
          <h4>{title}</h4>
          {description && <p>{description}</p>}
        </div>
        {editing ? (
          <button className="button-quiet" type="button" onClick={onCancel}>
            Cancelar
          </button>
        ) : (
          <button className="edit-link" type="button" onClick={onEdit}>
            Editar
          </button>
        )}
      </div>
      {children}
    </section>
  );
}
function Readiness({ form }) {
  const configOk = Boolean(
    form.tournamentFormat &&
    form.scoringEngine &&
    form.competitiveConfig?.defaultMatchConfig?.unit,
  );
  const rules = (form.rules || "").split("\n").filter((item) => item.trim());
  const checks = [
    {
      name: "Configuración válida",
      text: configOk
        ? "Formato y motor definidos."
        : "Falta definir formato o motor.",
      value: configOk,
    },
    {
      name: "Reglamento confirmado",
      text: rules.length
        ? `${rules.length} regla(s) registradas.`
        : "No hay reglas registradas.",
      value: rules.length > 0,
    },
    {
      name: "Participantes sincronizados",
      text: "La API aún no expone esta validación.",
      value: null,
    },
    {
      name: "Jueces asignados",
      text: "La API de asignaciones aún no está conectada.",
      value: null,
    },
    {
      name: "Asistencia confirmada",
      text: "Validación todavía no disponible.",
      value: null,
    },
    {
      name: "Enfrentamientos preparados",
      text: "No existen datos oficiales preparados.",
      value: null,
    },
  ];
  const complete = checks.filter((item) => item.value === true).length;
  return (
    <section className="readiness-panel">
      <div className="resource-section-header">
        <div>
          <h4>Centro de preparación</h4>
          <p>Solo se consideran requisitos comprobables.</p>
        </div>
        <strong className="readiness-count">
          {complete}/{checks.length}
        </strong>
      </div>
      <div className="readiness-list">
        {checks.map((item) => (
          <div className="readiness-row" key={item.name}>
            <span
              className={`readiness-icon ${item.value === true ? "ok" : item.value === null ? "unknown" : "pending"}`}
            >
              {item.value === true ? "✓" : item.value === null ? "—" : "!"}
            </span>
            <div>
              <strong>{item.name}</strong>
              <small>{item.text}</small>
            </div>
          </div>
        ))}
      </div>
      <div className="readiness-progress">
        <span
          style={{ width: `${Math.round((complete / checks.length) * 100)}%` }}
        />
      </div>
    </section>
  );
}
function UnsavedBar({ dirty, onDiscard, onRestore, onSave }) {
  if (!dirty) return null;
  return (
    <div className="workspace-savebar visible">
      <span>Tienes cambios sin guardar.</span>
      <div>
        <button type="button" className="button-quiet" onClick={onDiscard}>
          Descartar
        </button>
        <button type="button" className="button-quiet" onClick={onRestore}>
          Restaurar plantilla
        </button>
        <button type="button" className="button-primary" onClick={onSave}>
          Guardar cambios
        </button>
      </div>
    </div>
  );
}

export function CompetitionWorkspace({ api, token, id, onBack }) {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [original, setOriginal] = useState("");
  const [tab, setTab] = useState("summary");
  const [editing, setEditing] = useState("");
  const [backup, setBackup] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const config = form?.competitiveConfig || {};
  const participant = config.participantConfig || {};
  const team = config.teamConfig || {};
  const match = config.defaultMatchConfig || {};
  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api(`/tournaments/${id}`, {}, token)
      .then(async (response) => {
        const tournament = response.data;
        let external = null;
        let roster = [];
        const slug = tournament.gameId?.slug;
        if (slug) {
          try {
            const gameResponse = await api(
              `/public/games/${encodeURIComponent(slug)}`,
            );
            external = gameResponse.data;
          } catch {
            external = null;
          }
          try {
            if (tournament.modality === "TEAM") {
              const teamsResponse = await api(
                `/public/games/${encodeURIComponent(slug)}/teams`,
              );
              roster = teamsResponse.data || [];
            } else {
              const participantsResponse = await api(
                `/public/games/${encodeURIComponent(slug)}/participants?page=1&limit=100`,
              );
              roster = participantsResponse.data || [];
            }
          } catch {
            roster = [];
          }
        }
        const value = clone(tournament);
        setData({ ...tournament, external, roster });
        setForm(value);
        setOriginal(JSON.stringify(value));
      })
      .catch((error) => setMessage(error.message))
      .finally(() => setLoading(false));
  }, [api, id, token]);
  const dirty = Boolean(form && original !== JSON.stringify(form));
  const external = data?.external;
  const roster = data?.roster || [];
  const registered =
    form?.modality === "TEAM"
      ? (external?.enrollment?.team ?? roster.length)
      : (external?.enrollment?.individual ?? roster.length);
  const externalCapacity = external?.registration?.maxParticipants ?? null;
  const capacity =
    externalCapacity ??
    form?.maxParticipants ??
    config.participantConfig?.maxEntries ??
    null;
  const setTop = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  const setConfig = (section, key, value) =>
    setForm((current) => ({
      ...current,
      competitiveConfig:
        section === "punctualityMinutes"
          ? { ...(current.competitiveConfig || {}), [section]: value }
          : {
              ...(current.competitiveConfig || {}),
              [section]: {
                ...(current.competitiveConfig?.[section] || {}),
                [key]: value,
              },
            },
    }));
  const beginEdit = (section) => {
    setBackup(clone(form));
    setEditing(section);
  };
  const cancelEdit = () => {
    if (backup) setForm(backup);
    setBackup(null);
    setEditing("");
  };
  const save = async () => {
    try {
      const response = await api(
        `/tournaments/${id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            name: form.name,
            maxParticipants: externalCapacity ?? form.maxParticipants ?? null,
            registrationStartsAt: form.registrationStartsAt || undefined,
            registrationEndsAt: form.registrationEndsAt || undefined,
            startsAt: form.startsAt || undefined,
            tournamentFormat: form.tournamentFormat,
            scoringEngine: form.scoringEngine,
            competitiveConfig: form.competitiveConfig,
            rules: form.rules || "",
          }),
        },
        token,
      );
      const value = clone(response.data);
      setData((current) => ({ ...current, ...response.data }));
      setForm(value);
      setOriginal(JSON.stringify(value));
      setBackup(null);
      setEditing("");
      setMessage("Cambios guardados correctamente.");
    } catch (error) {
      setMessage(error.message);
    }
  };
  const discard = () => {
    if (original) setForm(JSON.parse(original));
    setBackup(null);
    setEditing("");
    setMessage("Cambios descartados.");
  };
  const restore = async () => {
    if (
      !form?.templateId ||
      !window.confirm(
        "¿Restaurar la plantilla original? Se perderán los cambios no guardados.",
      )
    )
      return;
    try {
      const response = await api(
        `/tournament-templates/${form.templateId}`,
        {},
        token,
      );
      const template = response.data;
      setForm((current) => ({
        ...current,
        tournamentFormat: template.tournamentFormat,
        scoringEngine: template.scoringEngine,
        maxParticipants:
          template.participantConfig?.maxEntries ??
          template.participantConfig?.exactEntries ??
          null,
        competitiveConfig: {
          defaultMatchConfig: template.defaultMatchConfig,
          phaseOverrides: template.phaseOverrides,
          participantConfig: template.participantConfig,
          teamConfig: template.teamConfig,
          scoringConfig: template.scoringConfig,
          evidenceConfig: template.evidenceConfig,
          pendingDecisions: template.pendingDecisions,
        },
        rules: template.rules?.join("\n") || "",
      }));
      setMessage("Plantilla restaurada en el formulario. Guarda para aplicar.");
    } catch (error) {
      setMessage(error.message);
    }
  };
  useEffect(() => {
    const leave = (event) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [dirty]);
  const changeTab = (next) => {
    if (
      dirty &&
      !window.confirm("Hay cambios sin guardar. ¿Deseas cambiar de pestaña?")
    )
      return;
    setTab(next);
  };
  if (loading || !form)
    return (
      <div className="competition-workspace-loading">Cargando competición…</div>
    );
  const rules = (form.rules || "")
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
  const series = ["MAP_WINS", "ROUND_WINS", "GAME_WINS"].includes(
    form.scoringEngine,
  );
  const countLabel =
    form.modality === "TEAM" ? "Equipos inscritos" : "Participantes inscritos";
  const capacityText = capacity === null ? "—" : `${registered}/${capacity}`;
  return (
    <div className="competition-workspace">
      <div className="resource-header">
        <button
          className="back-link"
          onClick={() => {
            if (
              !dirty ||
              window.confirm("Hay cambios sin guardar. ¿Deseas volver?")
            )
              onBack();
          }}
        >
          ← Competiciones
        </button>
        <div className="resource-header-main">
          {data?.gameId?.content?.cover?.url ? (
            <img src={data.gameId.content.cover.url} alt="" />
          ) : (
            <span className="resource-cover-fallback">
              {(data?.gameId?.source?.name || "GF").slice(0, 2).toUpperCase()}
            </span>
          )}
          <div>
            <span className="eyebrow">COMPETICIÓN</span>
            <h3>{form.name}</h3>
            <p>
              {data?.gameId?.source?.name || "GamerFest"} ·{" "}
              {labelOf(form.modality)} · {labelOf(form.tournamentFormat)} ·
              Plantilla v{form.templateVersion || "—"}
            </p>
          </div>
        </div>
        <span className={`status status-${String(form.status).toLowerCase()}`}>
          {labelOf(form.status)}
        </span>
      </div>
      <div className="operational-indicators">
        <div>
          <small>{countLabel}</small>
          <strong>{capacityText}</strong>
          {form.modality === "TEAM" && (
            <span>
              {capacity === null
                ? "Cupo de equipos no definido"
                : "cupo de equipos"}
            </span>
          )}
        </div>
        <div>
          <small>Confirmados</small>
          <strong>{registered}</strong>
          <span>Pagos y estados habilitados</span>
        </div>
        <div>
          <small>Límite del juego</small>
          <strong>{external?.registration?.maxParticipants ?? "—"}</strong>
          <span>participantes según MariaDB</span>
        </div>
        <div>
          <small>Jueces asignados</small>
          <strong>—</strong>
          <span>No disponible</span>
        </div>
        <div>
          <small>Enfrentamientos</small>
          <strong>—</strong>
          <span>No preparados</span>
        </div>
      </div>
      <div className="workspace-tabs">
        <button
          className={tab === "summary" ? "active" : ""}
          onClick={() => changeTab("summary")}
        >
          Resumen
        </button>
        <button
          className={tab === "general" ? "active" : ""}
          onClick={() => changeTab("general")}
        >
          Configuración general
        </button>
        <button
          className={tab === "format" ? "active" : ""}
          onClick={() => changeTab("format")}
        >
          Formato y puntuación
        </button>
        <button
          className={tab === "rules" ? "active" : ""}
          onClick={() => changeTab("rules")}
        >
          Reglamento
        </button>
        <button
          className={tab === "roster" ? "active" : ""}
          onClick={() => changeTab("roster")}
        >
          {form.modality === "TEAM" ? "Equipos" : "Participantes"}{" "}
          <span className="tab-count">{registered}</span>
        </button>
        <button className="disabled">Jueces</button>
        <button className="disabled">Enfrentamientos</button>
        <button className="disabled">Clasificación</button>
      </div>
      {message && <div className="notice manager-message">{message}</div>}
      {tab === "summary" && (
        <div className="workspace-summary-grid">
          <div>
            <section className="resource-section">
              <div className="resource-section-header">
                <div>
                  <h4>Resumen operativo</h4>
                  <p>Información disponible para esta competición.</p>
                </div>
              </div>
              <PropertyGrid
                items={[
                  ["Estado", labelOf(form.status)],
                  ["Modalidad", labelOf(form.modality)],
                  ["Formato", labelOf(form.tournamentFormat)],
                  ["Motor de puntuación", labelOf(form.scoringEngine)],
                  [countLabel, capacityText],
                  ["Jueces asignados", "—"],
                ]}
              />
            </section>
            <section className="resource-section">
              <div className="resource-section-header">
                <div>
                  <h4>Configuración de partida</h4>
                  <p>Valores heredados de la plantilla.</p>
                </div>
              </div>
              <PropertyGrid
                items={[
                  ["Unidad", labelOf(match.unit)],
                  ["Mejor de", match.bestOf ? `BO${match.bestOf}` : "—"],
                  ["Victorias necesarias", match.winsRequired ?? "—"],
                  [
                    "Tolerancia",
                    config.punctualityMinutes !== null &&
                    config.punctualityMinutes !== undefined
                      ? `${config.punctualityMinutes} minutos`
                      : "—",
                  ],
                ]}
              />
            </section>
          </div>
          <div>
            <Readiness form={form} />
            <section className="resource-section">
              <div className="resource-section-header">
                <div>
                  <h4>Próximos enfrentamientos</h4>
                  <p>No hay datos oficiales disponibles.</p>
                </div>
              </div>
              <div className="empty-inline">
                Los enfrentamientos aparecerán cuando el backend los genere.
              </div>
            </section>
          </div>
        </div>
      )}
      {tab === "roster" && (
        <section className="resource-section roster-admin-section">
          <div className="resource-section-header">
            <div>
              <h4>
                {form.modality === "TEAM"
                  ? "Equipos inscritos"
                  : "Participantes inscritos"}
              </h4>
              <p>
                Datos obtenidos de las inscripciones verificadas en MariaDB.
              </p>
            </div>
            <strong>{capacityText}</strong>
          </div>
          {form.modality === "TEAM" ? (
            <div className="admin-roster-grid">
              {roster.map((item) => (
                <details className="admin-team-card" key={item.name}>
                  <summary>
                    <span>
                      <strong>{item.name}</strong>
                      <small>{item.totalMembers ?? "—"} integrantes</small>
                    </span>
                    <span>
                      {item.eligible ? "Habilitado" : "No habilitado"}
                    </span>
                  </summary>
                  <div>
                    <p>
                      <b>Capitán:</b> {item.captain || "No identificado"}
                    </p>
                    {(item.members || []).map((member) => (
                      <span key={member}>{member}</span>
                    ))}
                  </div>
                </details>
              ))}
              {!roster.length && (
                <div className="empty-inline">
                  No hay equipos habilitados para publicar.
                </div>
              )}
            </div>
          ) : (
            <div className="admin-participant-list">
              {roster.map((item) => (
                <div key={item.name}>
                  <span>{item.name}</span>
                  <small>Habilitado</small>
                </div>
              ))}
              {!roster.length && (
                <div className="empty-inline">
                  No hay participantes habilitados.
                </div>
              )}
            </div>
          )}
        </section>
      )}
      {tab === "general" && (
        <div className="workspace-tab-content">
          <EditableSection
            title="Información general"
            description="Identificación de la instancia competitiva."
            editing={editing === "general"}
            onEdit={() => beginEdit("general")}
            onCancel={cancelEdit}
          >
            {editing === "general" ? (
              <div className="editor-grid">
                <label>
                  Nombre de la competición
                  <input
                    value={form.name || ""}
                    onChange={(event) => setTop("name", event.target.value)}
                  />
                </label>
                <label>
                  Modalidad
                  <input value={labelOf(form.modality)} disabled />
                  <small>Proviene del catálogo externo.</small>
                </label>
              </div>
            ) : (
              <PropertyGrid
                items={[
                  ["Nombre", form.name],
                  ["Modalidad", labelOf(form.modality)],
                  ["Estado", labelOf(form.status)],
                ]}
              />
            )}
          </EditableSection>
          <EditableSection
            title="Límites de participación"
            description="Diferencia cupos del torneo y composición de equipos."
            editing={editing === "participants"}
            onEdit={() => beginEdit("participants")}
            onCancel={cancelEdit}
          >
            {editing === "participants" ? (
              <div className="editor-grid">
                <label>
                  Cupo máximo
                  <input
                    type="number"
                    min="1"
                    value={externalCapacity ?? form.maxParticipants ?? ""}
                    disabled={externalCapacity !== null}
                    onChange={(event) =>
                      setTop("maxParticipants", numberValue(event.target.value))
                    }
                  />
                  {externalCapacity !== null && (
                    <small className="field-help">
                      Límite calculado desde las inscripciones de MariaDB.
                    </small>
                  )}
                </label>
                <label>
                  Mínimo de competidores
                  <input
                    type="number"
                    min="1"
                    value={participant.minEntries ?? ""}
                    onChange={(event) =>
                      setConfig(
                        "participantConfig",
                        "minEntries",
                        numberValue(event.target.value),
                      )
                    }
                  />
                </label>
                {form.modality === "TEAM" && (
                  <>
                    <label>
                      Titulares por equipo
                      <input
                        type="number"
                        min="1"
                        value={team.playersPerTeam ?? ""}
                        onChange={(event) =>
                          setConfig(
                            "teamConfig",
                            "playersPerTeam",
                            numberValue(event.target.value),
                          )
                        }
                      />
                    </label>
                    <label>
                      Suplentes
                      <input
                        type="number"
                        min="0"
                        value={team.maxSubstitutes ?? ""}
                        onChange={(event) =>
                          setConfig(
                            "teamConfig",
                            "maxSubstitutes",
                            numberValue(event.target.value),
                          )
                        }
                        placeholder="No especificado"
                      />
                    </label>
                    <label>
                      Mínimo para iniciar
                      <input
                        type="number"
                        min="1"
                        value={team.minimumPlayersToStart ?? ""}
                        onChange={(event) =>
                          setConfig(
                            "teamConfig",
                            "minimumPlayersToStart",
                            numberValue(event.target.value),
                          )
                        }
                      />
                    </label>
                  </>
                )}
              </div>
            ) : (
              <PropertyGrid
                items={[
                  ["Cupo máximo", capacityText],
                  ["Mínimo de competidores", participant.minEntries ?? "—"],
                  ...(form.modality === "TEAM"
                    ? [
                        ["Titulares por equipo", team.playersPerTeam ?? "—"],
                        ["Suplentes", team.maxSubstitutes ?? "No especificado"],
                        [
                          "Mínimo para iniciar",
                          team.minimumPlayersToStart ?? "—",
                        ],
                      ]
                    : []),
                ]}
              />
            )}
          </EditableSection>
          <EditableSection
            title="Puntualidad y fechas"
            description="Fechas y tolerancias guardadas en la competición."
            editing={editing === "dates"}
            onEdit={() => beginEdit("dates")}
            onCancel={cancelEdit}
          >
            {editing === "dates" ? (
              <div className="editor-grid">
                <label>
                  Tolerancia
                  <input
                    type="number"
                    min="0"
                    value={config.punctualityMinutes ?? ""}
                    onChange={(event) =>
                      setConfig(
                        "punctualityMinutes",
                        "",
                        numberValue(event.target.value),
                      )
                    }
                  />
                </label>
                <label>
                  Inicio de inscripciones
                  <input
                    type="datetime-local"
                    value={dateInput(form.registrationStartsAt)}
                    onChange={(event) =>
                      setTop("registrationStartsAt", event.target.value)
                    }
                  />
                </label>
                <label>
                  Fin de inscripciones
                  <input
                    type="datetime-local"
                    value={dateInput(form.registrationEndsAt)}
                    onChange={(event) =>
                      setTop("registrationEndsAt", event.target.value)
                    }
                  />
                </label>
                <label>
                  Inicio de competición
                  <input
                    type="datetime-local"
                    value={dateInput(form.startsAt)}
                    onChange={(event) => setTop("startsAt", event.target.value)}
                  />
                </label>
              </div>
            ) : (
              <PropertyGrid
                items={[
                  [
                    "Tolerancia",
                    config.punctualityMinutes !== null &&
                    config.punctualityMinutes !== undefined
                      ? `${config.punctualityMinutes} minutos`
                      : "No especificada",
                  ],
                  [
                    "Inicio de inscripciones",
                    form.registrationStartsAt
                      ? new Date(form.registrationStartsAt).toLocaleString()
                      : "—",
                  ],
                  [
                    "Fin de inscripciones",
                    form.registrationEndsAt
                      ? new Date(form.registrationEndsAt).toLocaleString()
                      : "—",
                  ],
                  [
                    "Inicio de competición",
                    form.startsAt
                      ? new Date(form.startsAt).toLocaleString()
                      : "—",
                  ],
                ]}
              />
            )}
          </EditableSection>
        </div>
      )}
      {tab === "format" && (
        <div className="workspace-tab-content">
          <EditableSection
            title="Formato y puntuación"
            description="Configuración competitiva de la instancia."
            editing={editing === "format"}
            onEdit={() => beginEdit("format")}
            onCancel={cancelEdit}
          >
            {editing === "format" ? (
              <div className="editor-grid">
                <label>
                  Tipo de competición
                  <input value={labelOf(form.competitionType)} disabled />
                </label>
                <label>
                  Formato
                  <select
                    value={form.tournamentFormat || ""}
                    onChange={(event) =>
                      setTop("tournamentFormat", event.target.value)
                    }
                  >
                    <option value="SINGLE_ELIMINATION">
                      Eliminación directa
                    </option>
                    <option value="GROUPS">Fase de grupos</option>
                    <option value="POINTS_TABLE">Tabla de puntos</option>
                    <option value="ROUND_ROBIN">Todos contra todos</option>
                  </select>
                </label>
                <label>
                  Motor
                  <select
                    value={form.scoringEngine || ""}
                    onChange={(event) =>
                      setTop("scoringEngine", event.target.value)
                    }
                  >
                    <option value="AGGREGATE_SCORE">Marcador acumulado</option>
                    <option value="GAME_WINS">Partidas ganadas</option>
                    <option value="ROUND_WINS">Rondas ganadas</option>
                    <option value="MAP_WINS">Mapas ganados</option>
                    <option value="DIRECT_RESULT">Resultado directo</option>
                    <option value="TARGET_SCORE">Puntuación objetivo</option>
                    <option value="BATTLE_ROYALE_POINTS">
                      Puntuación Battle Royale
                    </option>
                  </select>
                </label>
              </div>
            ) : (
              <PropertyGrid
                items={[
                  ["Tipo de competición", labelOf(form.competitionType)],
                  ["Formato", labelOf(form.tournamentFormat)],
                  ["Motor", labelOf(form.scoringEngine)],
                  ["Unidad", labelOf(match.unit)],
                ]}
              />
            )}
            <h5>Partida general</h5>
            {editing === "format" && series ? (
              <div className="best-of-grid">
                {[1, 3, 5].map((value) => (
                  <button
                    type="button"
                    className={match.bestOf === value ? "selected" : ""}
                    onClick={() => {
                      setConfig("defaultMatchConfig", "bestOf", value);
                      setConfig(
                        "defaultMatchConfig",
                        "winsRequired",
                        Math.ceil(value / 2),
                      );
                    }}
                    key={value}
                  >
                    <strong>BO{value}</strong>
                    <span>
                      {value === 1 ? "Partida única" : `Mejor de ${value}`}
                    </span>
                    <small>{Math.ceil(value / 2)} victoria(s)</small>
                  </button>
                ))}
              </div>
            ) : (
              <PropertyGrid
                items={[
                  ["Mejor de", match.bestOf ? `BO${match.bestOf}` : "—"],
                  ["Victorias necesarias", match.winsRequired ?? "—"],
                  ["Desempate", match.tieBreaker || "—"],
                ]}
              />
            )}
            <h5>Configuración por fases</h5>
            {(config.phaseOverrides || []).length ? (
              <div className="phase-list">
                {config.phaseOverrides.map((phase, index) => (
                  <label key={phase.phase || index}>
                    {labelOf(phase.phase)}
                    {editing === "format" ? (
                      <select
                        value={phase.config?.bestOf || 1}
                        onChange={(event) => {
                          const phases = [...config.phaseOverrides];
                          const bestOf = Number(event.target.value);
                          phases[index] = {
                            ...phase,
                            config: {
                              ...(phase.config || {}),
                              bestOf,
                              winsRequired: Math.ceil(bestOf / 2),
                            },
                          };
                          setForm({
                            ...form,
                            competitiveConfig: {
                              ...config,
                              phaseOverrides: phases,
                            },
                          });
                        }}
                      >
                        <option value="1">BO1</option>
                        <option value="3">BO3</option>
                        <option value="5">BO5</option>
                      </select>
                    ) : (
                      <strong>BO{phase.config?.bestOf || "—"}</strong>
                    )}
                  </label>
                ))}
              </div>
            ) : (
              <div className="inline-empty">
                Todas las fases usan la configuración general.
              </div>
            )}
          </EditableSection>
        </div>
      )}
      {tab === "rules" && (
        <div className="workspace-tab-content">
          <EditableSection
            title="Reglamento"
            description="Reglas de la competición separadas de la plantilla base."
            editing={editing === "rules"}
            onEdit={() => beginEdit("rules")}
            onCancel={cancelEdit}
          >
            {editing === "rules" ? (
              <textarea
                className="rules-editor"
                value={form.rules || ""}
                onChange={(event) => setTop("rules", event.target.value)}
                placeholder="Una regla por línea"
              />
            ) : (
              <div className="rules-structured">
                {rules.length ? (
                  rules.map((rule, index) => (
                    <details open={index === 0} key={`${rule}-${index}`}>
                      <summary>Regla {index + 1}</summary>
                      <p>{rule}</p>
                    </details>
                  ))
                ) : (
                  <div className="empty-inline">No hay reglas registradas.</div>
                )}
                <details>
                  <summary>Configuración de partida</summary>
                  <p>
                    {match.bestOf
                      ? `BO${match.bestOf} · ${match.winsRequired || Math.ceil(match.bestOf / 2)} victoria(s) · ${labelOf(match.unit)}`
                      : `Unidad: ${labelOf(match.unit)}`}
                  </p>
                </details>
                <details>
                  <summary>Decisiones pendientes</summary>
                  {(config.pendingDecisions || []).length ? (
                    config.pendingDecisions.map((item) => (
                      <p key={item} className="pending-item">
                        ⚠ {item}
                      </p>
                    ))
                  ) : (
                    <p className="ready-note">
                      ✓ No hay decisiones pendientes registradas.
                    </p>
                  )}
                </details>
              </div>
            )}
          </EditableSection>
        </div>
      )}
      <UnsavedBar
        dirty={dirty}
        onDiscard={discard}
        onRestore={restore}
        onSave={save}
      />
    </div>
  );
}
