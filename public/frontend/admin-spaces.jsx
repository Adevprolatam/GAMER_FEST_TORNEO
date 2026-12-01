import React, { useEffect, useState } from "react";

const emptyRoom = {
  buildingId: "",
  code: "",
  name: "",
  capacity: "",
  type: "",
  operationalStatus: "ENABLED",
};

export function AdminSpacesPage({ api, token, user, onLogout }) {
  const [buildings, setBuildings] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [room, setRoom] = useState(emptyRoom);
  const [building, setBuilding] = useState({
    name: "",
    code: "",
    location: "",
    operationalStatus: "ENABLED",
  });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const load = async () => {
    try {
      const [buildingResponse, roomResponse] = await Promise.all([
        api("/spaces/buildings", {}, token),
        api("/spaces/rooms", {}, token),
      ]);
      setBuildings(buildingResponse.data || []);
      setRooms(roomResponse.data || []);
      setError("");
    } catch (exception) {
      setError(exception.message);
    }
  };
  useEffect(() => {
    load();
  }, []);
  const createBuilding = async (event) => {
    event.preventDefault();
    try {
      await api(
        "/spaces/buildings",
        { method: "POST", body: JSON.stringify(building) },
        token,
      );
      setBuilding({
        name: "",
        code: "",
        location: "",
        operationalStatus: "ENABLED",
      });
      setMessage("Bloque creado correctamente.");
      await load();
    } catch (exception) {
      setError(exception.message);
    }
  };
  const saveRoom = async (event) => {
    event.preventDefault();
    try {
      await api(
        "/spaces/rooms",
        {
          method: "POST",
          body: JSON.stringify({
            ...room,
            capacity: room.capacity ? Number(room.capacity) : null,
          }),
        },
        token,
      );
      setRoom(emptyRoom);
      setMessage("Aula creada correctamente.");
      await load();
    } catch (exception) {
      setError(exception.message);
    }
  };
  const changeRoomStatus = async (item, operationalStatus) => {
    try {
      await api(
        `/spaces/rooms/${item.id || item._id}`,
        { method: "PATCH", body: JSON.stringify({ operationalStatus }) },
        token,
      );
      setMessage("Estado del aula actualizado.");
      await load();
    } catch (exception) {
      setError(exception.message);
    }
  };
  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <b>G</b>
          <span>
            <strong>GAMERFEST</strong>
            <small>CONTROL CENTER</small>
          </span>
        </div>
        <nav>
          <button
            onClick={() => {
              window.location.hash = "#dashboard/home";
            }}
          >
            ⌂<span>Resumen</span>
          </button>
          <button className="active">
            ▦<span>Espacios y aulas</span>
          </button>
          <button
            onClick={() => {
              window.location.hash = "#dashboard/competitions";
            }}
          >
            ◈<span>Competiciones</span>
          </button>
        </nav>
        <div className="admin-sidebar-footer">
          {user.firstName || user.username}
          <small>Administrador</small>
        </div>
      </aside>
      <main className="admin-main">
        <header className="admin-topbar">
          <div className="breadcrumb">
            GamerFest <span>/</span> Espacios y aulas
          </div>
          <div className="topbar-actions">
            <button onClick={onLogout}>Salir</button>
          </div>
        </header>
        <div className="admin-content-area">
          <section className="admin-page spaces-admin-page">
            <div className="page-header">
              <div>
                <span className="eyebrow">ORGANIZACIÓN</span>
                <h3>Espacios y aulas</h3>
                <p>
                  Administra el catálogo real de bloques y aulas sin eliminar
                  historial.
                </p>
              </div>
            </div>
            {message && <div className="notice">{message}</div>}
            {error && <div className="notice warning">{error}</div>}
            <div className="spaces-admin-grid">
              <form className="card admin-form" onSubmit={createBuilding}>
                <h3>Nuevo bloque</h3>
                <label>
                  Nombre
                  <input
                    required
                    value={building.name}
                    onChange={(event) =>
                      setBuilding({ ...building, name: event.target.value })
                    }
                  />
                </label>
                <label>
                  Código
                  <input
                    required
                    value={building.code}
                    onChange={(event) =>
                      setBuilding({ ...building, code: event.target.value })
                    }
                  />
                </label>
                <label>
                  Ubicación
                  <input
                    value={building.location}
                    onChange={(event) =>
                      setBuilding({ ...building, location: event.target.value })
                    }
                    placeholder="Pendiente de configurar"
                  />
                </label>
                <button className="button-primary">Crear bloque</button>
              </form>
              <form className="card admin-form" onSubmit={saveRoom}>
                <h3>Nueva aula</h3>
                <label>
                  Bloque
                  <select
                    required
                    value={room.buildingId}
                    onChange={(event) =>
                      setRoom({ ...room, buildingId: event.target.value })
                    }
                  >
                    <option value="">Seleccionar bloque</option>
                    {buildings.map((item) => (
                      <option value={item._id} key={item._id}>
                        {item.code} · {item.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Código
                  <input
                    required
                    value={room.code}
                    onChange={(event) =>
                      setRoom({ ...room, code: event.target.value })
                    }
                    placeholder="A401"
                  />
                </label>
                <label>
                  Capacidad
                  <input
                    type="number"
                    min="1"
                    value={room.capacity}
                    onChange={(event) =>
                      setRoom({ ...room, capacity: event.target.value })
                    }
                    placeholder="Pendiente"
                  />
                </label>
                <label>
                  Tipo
                  <input
                    value={room.type}
                    onChange={(event) =>
                      setRoom({ ...room, type: event.target.value })
                    }
                    placeholder="Aula, laboratorio…"
                  />
                </label>
                <button className="button-primary">Crear aula</button>
              </form>
            </div>
            <section className="card spaces-admin-list">
              <h3>Aulas registradas</h3>
              {rooms.length ? (
                <div className="spaces-admin-table">
                  {rooms.map((item) => (
                    <div className="spaces-admin-row" key={item.id || item._id}>
                      <span>
                        <strong>{item.code}</strong>
                        <small>
                          {item.building?.code ||
                            item.buildingId?.code ||
                            "Bloque pendiente"}{" "}
                          · {item.type || "Tipo pendiente"} ·{" "}
                          {item.capacity || "Capacidad pendiente"}
                        </small>
                      </span>
                      <span
                        className={`status status-${String(item.operationalStatus).toLowerCase()}`}
                      >
                        {item.operationalStatus}
                      </span>
                      <select
                        value={item.operationalStatus}
                        onChange={(event) =>
                          changeRoomStatus(item, event.target.value)
                        }
                      >
                        <option value="ENABLED">Habilitada</option>
                        <option value="DISABLED">Deshabilitada</option>
                        <option value="MAINTENANCE">Mantenimiento</option>
                      </select>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-inline">
                  No hay aulas registradas. Ejecuta el seed idempotente o crea
                  una desde este módulo.
                </div>
              )}
            </section>
          </section>
        </div>
      </main>
    </div>
  );
}
