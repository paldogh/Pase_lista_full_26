import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../api";

const TIPOS = [
  { id: "general", titulo: "General", detalle: "Toda la comunidad escolar" },
  { id: "grupo", titulo: "Por grupo", detalle: "Seguimiento de un grupo" },
];

const MOVIMIENTOS = [
  { value: "", label: "Todos los movimientos" },
  { value: "ENTRADA", label: "Solo entradas" },
  { value: "SALIDA", label: "Solo salidas" },
];

const ESTADOS = [
  { value: "", label: "Todos los estados" },
  { value: "PRESENTE", label: "Presente" },
  { value: "RETARDO", label: "Retardo" },
  { value: "FALTA", label: "Falta" },
  { value: "JUSTIFICADA", label: "Justificada" },
];

const styles = `
.reportes-pro { --wine:#64132f; --wine2:#4d1026; color:#172235; }
.reportes-pro * { box-sizing:border-box; }
.reportes-pro .rp-card { background:#fff; border:1px solid #e7eaf0; border-radius:17px; box-shadow:0 5px 22px rgba(25,35,55,.035); }
.reportes-pro .rp-input { width:100%; min-height:42px; border:1px solid #dfe4eb; border-radius:10px; background:#fff; padding:9px 12px; color:#243247; font-size:13px; outline:none; }
.reportes-pro .rp-input:focus { border-color:#9d7182; box-shadow:0 0 0 3px rgba(100,19,47,.09); }
.reportes-pro .rp-label { display:block; margin-bottom:7px; color:#697586; font-size:10px; font-weight:750; letter-spacing:.12em; text-transform:uppercase; }
.reportes-pro .rp-btn { display:inline-flex; min-height:40px; align-items:center; justify-content:center; gap:8px; border:1px solid #e0e5ec; border-radius:10px; background:#fff; padding:0 15px; color:#475467; font-size:12px; font-weight:650; }
.reportes-pro .rp-btn:hover { border-color:#c9aab7; color:var(--wine); }
.reportes-pro .rp-btn:disabled { opacity:.55; cursor:not-allowed; }
.reportes-pro .rp-btn-primary { border-color:var(--wine); background:var(--wine); color:#fff; }
.reportes-pro .rp-btn-primary:hover { background:var(--wine2); color:#fff; }
.reportes-pro .rp-tab { min-height:42px; border-radius:10px; padding:0 15px; color:#667085; font-size:12px; font-weight:650; }
.reportes-pro .rp-tab.active { background:var(--wine); color:#fff; }
.reportes-pro .rp-kpi { padding:17px 18px; min-height:112px; }
.reportes-pro .rp-kpi-num { margin-top:13px; font-size:29px; line-height:1; font-weight:700; letter-spacing:-.055em; font-variant-numeric:tabular-nums; }
.reportes-pro .rp-eyebrow { color:#9a7c88; font-size:10px; font-weight:750; letter-spacing:.15em; text-transform:uppercase; }
.reportes-pro .rp-pill { display:inline-flex; align-items:center; gap:6px; border-radius:999px; padding:5px 9px; font-size:10px; font-weight:700; white-space:nowrap; }
.reportes-pro .rp-pill.entry { background:#e9f8f1; color:#08764e; }
.reportes-pro .rp-pill.exit { background:#eaf3ff; color:#1759a6; }
.reportes-pro .rp-pill.pending { background:#fff5e8; color:#9a651b; }
.reportes-pro .rp-pill.neutral { background:#f1f4f8; color:#607086; }
.reportes-pro .rp-table-wrap { overflow:auto; }
.reportes-pro table { width:100%; min-width:780px; border-collapse:separate; border-spacing:0; }
.reportes-pro th { position:sticky; top:0; z-index:1; background:#f8f9fb; padding:12px 15px; color:#7b8492; text-align:left; font-size:9px; font-weight:800; letter-spacing:.13em; text-transform:uppercase; }
.reportes-pro td { border-top:1px solid #edf0f4; padding:13px 15px; color:#475467; font-size:12px; vertical-align:middle; }
.reportes-pro tbody tr:hover { background:#fcfafb; }
.reportes-pro .rp-empty { padding:48px 20px; text-align:center; color:#8792a2; }
.reportes-pro .rp-no-print {}
.reportes-pro .rp-print-only { display:none; }
@media(max-width:700px) { .reportes-pro .rp-mobile-stack { flex-direction:column; align-items:stretch; } .reportes-pro .rp-kpi { min-height:96px; } .reportes-pro .rp-kpi-num { font-size:25px; } }
@media print {
 @page { size:A4 landscape; margin:12mm; }
 body { background:#fff !important; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
 body * { visibility:hidden !important; }
 .reportes-pro, .reportes-pro * { visibility:visible !important; }
 .reportes-pro { position:absolute !important; left:0 !important; top:0 !important; width:100% !important; max-width:none !important; color:#172235 !important; }
 .reportes-pro .rp-no-print { display:none !important; }
 .reportes-pro .rp-card { box-shadow:none !important; break-inside:avoid; border-color:#dfe4eb !important; }
 .reportes-pro .rp-table-wrap { overflow:visible !important; }
 .reportes-pro table { width:100% !important; min-width:0 !important; font-size:9px !important; }
 .reportes-pro th,.reportes-pro td { padding:7px 8px !important; font-size:9px !important; }
 .reportes-pro th { position:static !important; }
 .reportes-pro .rp-print-only { display:block !important; }
 .reportes-pro .rp-kpi { min-height:0 !important; padding:12px !important; }
 .reportes-pro .rp-kpi-num { font-size:22px !important; }
}
`;

const unwrap = (response) => {
  const body = response?.data ?? response;
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.data)) return body.data;
  if (Array.isArray(body?.grupos)) return body.grupos;
  return [];
};

const getAlumno = (item) => item?.alumno || item || {};
const getNombre = (a) =>
  [a.nombre, a.apellidoPaterno, a.apellidoMaterno].filter(Boolean).join(" ") || "Alumno sin nombre";
const getGrupo = (item) => {
  const a = getAlumno(item);
  const g = a.Grupo || a.grupo || item.grupo;
  return typeof g === "object" ? (g?.nombre || g?.id || "—") : (g || a.grupoId || "—");
};
const getFechaISO = (item) => {
  if (item?.fechaLocal) return String(item.fechaLocal).slice(0, 10);
  const raw = item?.fechaHora || item?.fecha || item?.createdAt;
  if (!raw) return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(d);
  const get = (t) => parts.find((p) => p.type === t)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
};
const formatDate = (value) => {
  if (!value) return "—";
  const [y, m, d] = String(value).slice(0, 10).split("-");
  return new Date(Number(y), Number(m) - 1, Number(d), 12).toLocaleDateString("es-MX", {
    day: "2-digit", month: "short", year: "numeric",
  });
};
const formatTime = (value) => value
  ? new Date(value).toLocaleTimeString("es-MX", {
      timeZone: "America/Mexico_City", hour: "2-digit", minute: "2-digit", hour12: true,
    })
  : "—";
const safeText = (value) => String(value ?? "").replace(/[\r\n]+/g, " ").trim();

function agruparJornadas(registros) {
  const map = new Map();
  registros.forEach((r) => {
    const a = getAlumno(r);
    const matricula = a.matricula || r.matricula || a.id || r.alumnoId || "sin-matricula";
    const fecha = getFechaISO(r) || "sin-fecha";
    const key = `${matricula}_${fecha}`;
    if (!map.has(key)) {
      map.set(key, {
        key, matricula, nombre: getNombre(a), grupo: getGrupo(r), fecha,
        entrada: null, salida: null, estados: new Set(), totalMovimientos: 0,
      });
    }
    const j = map.get(key);
    j.totalMovimientos += 1;
    if (r.estado) j.estados.add(String(r.estado).toUpperCase());
    const tipo = String(r.tipoRegistro || "").toUpperCase();
    if (tipo === "ENTRADA" && (!j.entrada || new Date(r.fechaHora) < new Date(j.entrada))) j.entrada = r.fechaHora;
    if (tipo === "SALIDA" && (!j.salida || new Date(r.fechaHora) > new Date(j.salida))) j.salida = r.fechaHora;
  });
  return [...map.values()].sort((a, b) => b.fecha.localeCompare(a.fecha) || a.nombre.localeCompare(b.nombre, "es"));
}

function descargarCSV(jornadas) {
  const headers = ["Fecha", "Matricula", "Alumno", "Grupo", "Hora de entrada", "Hora de salida", "Estado de jornada"];
  const rows = jornadas.map((j) => [
    j.fecha, j.matricula, j.nombre, j.grupo,
    j.entrada ? formatTime(j.entrada) : "Sin entrada",
    j.salida ? formatTime(j.salida) : "Pendiente",
    j.entrada && j.salida ? "Jornada con entrada y salida" : j.entrada ? "Entrada registrada; salida pendiente" : j.salida ? "Salida sin entrada encontrada" : "Sin movimientos identificados",
  ]);
  const csv = [headers, ...rows].map((row) =>
    row.map((v) => `"${safeText(v).replace(/"/g, '""')}"`).join(",")
  ).join("\r\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `reporte_entradas_salidas_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function Reportes() {
  const [tipo, setTipo] = useState("general");
  const [grupos, setGrupos] = useState([]);
  const [filtros, setFiltros] = useState({
    grupoId: "", estado: "", tipoRegistro: "", fechaInicio: "", fechaFin: "",
  });
  const [registros, setRegistros] = useState([]);
  const [consultado, setConsultado] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [cargandoCatalogos, setCargandoCatalogos] = useState(true);
  const [error, setError] = useState("");

  const exportarPDF = () => window.print();

  const cargarCatalogos = useCallback(async () => {
    setCargandoCatalogos(true);
    try {
      const resultado = await api.get("/grupos");
      setGrupos(unwrap(resultado));
    } catch (err) {
      console.error("No fue posible cargar grupos:", err);
      setGrupos([]);
    } finally {
      setCargandoCatalogos(false);
    }
  }, []);

  useEffect(() => { cargarCatalogos(); }, [cargarCatalogos]);

  const consultar = async (sobrescribir = {}) => {
    const f = { ...filtros, ...sobrescribir };
    if (f.fechaInicio && f.fechaFin && f.fechaInicio > f.fechaFin) {
      setError("La fecha inicial no puede ser posterior a la fecha final.");
      return;
    }
    if (tipo === "grupo" && !f.grupoId) {
      setError("Selecciona un grupo para generar el reporte por grupo.");
      return;
    }
    setCargando(true);
    setError("");
    try {
      const params = Object.fromEntries(
        Object.entries(f).filter(([, v]) => v !== "" && v !== null && v !== undefined)
      );
      const response = await api.get(`/reportes/${tipo}`, { params });
      const body = response.data;
      if (body?.success === false || body?.ok === false) {
        throw new Error(body.message || body.mensaje || "No fue posible consultar el reporte.");
      }
      setRegistros(unwrap(response));
      setConsultado(true);
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.mensaje || err.message || "Error al consultar.");
      setRegistros([]);
      setConsultado(true);
    } finally {
      setCargando(false);
    }
  };

  const limpiar = () => {
    const vacios = { grupoId: "", estado: "", tipoRegistro: "", fechaInicio: "", fechaFin: "" };
    setFiltros(vacios);
    setRegistros([]);
    setConsultado(false);
    setError("");
  };

  const jornadas = useMemo(() => agruparJornadas(registros), [registros]);
  const resumen = useMemo(() => {
    const entradas = registros.filter((r) => String(r.tipoRegistro).toUpperCase() === "ENTRADA").length;
    const salidas = registros.filter((r) => String(r.tipoRegistro).toUpperCase() === "SALIDA").length;
    const conEntrada = jornadas.filter((j) => j.entrada).length;
    const conSalida = jornadas.filter((j) => j.salida).length;
    const pendientes = filtros.tipoRegistro ? 0 : jornadas.filter((j) => j.entrada && !j.salida).length;
    const faltas = registros.filter((r) => String(r.estado).toUpperCase() === "FALTA").length;
    const retardos = registros.filter((r) => String(r.estado).toUpperCase() === "RETARDO").length;
    return { entradas, salidas, conEntrada, conSalida, pendientes, faltas, retardos };
  }, [registros, jornadas]);

  const jornadasFiltradas = jornadas;

  const aplicarRapido = (dias) => {
    const fin = new Date();
    const inicio = new Date();
    inicio.setDate(fin.getDate() - dias + 1);
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const next = { ...filtros, fechaInicio: iso(inicio), fechaFin: iso(fin) };
    setFiltros(next);
    consultar(next);
  };

  return (
    <div className="reportes-pro w-full space-y-6">
      <style>{styles}</style>

      <header className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end">
        <div>
          <div className="mb-2 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            <span className="text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">CECyTE Hidalgo · Control escolar</span>
          </div>
          <h1 className="text-3xl font-semibold tracking-[-.045em] text-slate-900">Reporte de entradas y salidas</h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">
            Consulta la jornada de cada estudiante y detecta entradas sin salida registrada.
          </p>
        </div>
        <div className="rp-no-print flex flex-wrap gap-2">
          <button className="rp-btn" onClick={cargarCatalogos} disabled={cargandoCatalogos}>↻ Actualizar grupos</button>
          <button className="rp-btn" onClick={() => descargarCSV(jornadasFiltradas)} disabled={!consultado || !jornadasFiltradas.length}>↓ Exportar CSV</button>
          <button className="rp-btn rp-btn-primary" onClick={exportarPDF} disabled={!consultado || cargando}>⇩ Guardar PDF</button>
        </div>
      </header>

      <section className="rp-card rp-no-print p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="rp-eyebrow">Tipo de consulta</p>
            <h2 className="mt-1 text-base font-semibold text-slate-900">Filtros del reporte</h2>
          </div>
          <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
            {TIPOS.map((t) => (
              <button key={t.id} onClick={() => { setTipo(t.id); setRegistros([]); setConsultado(false); setError(""); }}
                className={`rp-tab ${tipo === t.id ? "active" : ""}`}>{t.titulo}</button>
            ))}
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-400">{TIPOS.find((t) => t.id === tipo)?.detalle}</p>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <div>
            <label className="rp-label" htmlFor="rp-grupo">Grupo</label>
            <select id="rp-grupo" className="rp-input" value={filtros.grupoId}
              onChange={(e) => setFiltros((p) => ({ ...p, grupoId: e.target.value }))}>
              <option value="">Todos los grupos</option>
              {grupos.map((g) => <option key={g.id} value={g.id}>{g.nombre || g.id}</option>)}
            </select>
          </div>
          <div>
            <label className="rp-label" htmlFor="rp-movimiento">Movimiento</label>
            <select id="rp-movimiento" className="rp-input" value={filtros.tipoRegistro}
              onChange={(e) => setFiltros((p) => ({ ...p, tipoRegistro: e.target.value }))}>
              {MOVIMIENTOS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </div>
          <div>
            <label className="rp-label" htmlFor="rp-estado">Estado</label>
            <select id="rp-estado" className="rp-input" value={filtros.estado}
              onChange={(e) => setFiltros((p) => ({ ...p, estado: e.target.value }))}>
              {ESTADOS.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
            </select>
          </div>
          <div>
            <label className="rp-label" htmlFor="rp-inicio">Fecha inicial</label>
            <input id="rp-inicio" className="rp-input" type="date" value={filtros.fechaInicio}
              onChange={(e) => setFiltros((p) => ({ ...p, fechaInicio: e.target.value }))} />
          </div>
          <div>
            <label className="rp-label" htmlFor="rp-fin">Fecha final</label>
            <input id="rp-fin" className="rp-input" type="date" value={filtros.fechaFin}
              onChange={(e) => setFiltros((p) => ({ ...p, fechaFin: e.target.value }))} />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap gap-2">
            <button className="rp-btn" onClick={() => aplicarRapido(7)}>Últimos 7 días</button>
            <button className="rp-btn" onClick={() => aplicarRapido(30)}>Últimos 30 días</button>
            <button className="rp-btn" onClick={() => aplicarRapido(90)}>Últimos 90 días</button>
          </div>
          <div className="flex gap-2">
            <button className="rp-btn" onClick={limpiar}>Limpiar</button>
            <button className="rp-btn rp-btn-primary" onClick={() => consultar()} disabled={cargando}>
              {cargando ? "Consultando…" : "Generar reporte →"}
            </button>
          </div>
        </div>
        {cargandoCatalogos && <p className="mt-3 text-xs text-slate-400">Cargando grupos…</p>}
        {!cargandoCatalogos && !grupos.length && <p className="mt-3 text-xs text-amber-700">No se encontraron grupos; puedes consultar el reporte general.</p>}
      </section>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      {cargando && <div className="rp-card rp-empty">Consultando registros de asistencia…</div>}

      {consultado && !cargando && (
        <>
          <section className="rp-print-only hidden mb-4 border-b border-slate-200 pb-3">
            <p className="text-[10px] font-bold uppercase tracking-[.16em] text-slate-500">CECyTE Hidalgo · Control escolar</p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">Informe de entradas y salidas de estudiantes</h2>
            <p className="mt-1 text-xs text-slate-600">
              Consulta: {TIPOS.find((t) => t.id === tipo)?.titulo} · Grupo: {grupos.find((g) => g.id === filtros.grupoId)?.nombre || "Todos"} ·
              Periodo: {filtros.fechaInicio || "Sin inicio"} a {filtros.fechaFin || "Sin fin"}
            </p>
            <p className="mt-1 text-[10px] text-slate-500">Generado: {new Date().toLocaleString("es-MX")}</p>
          </section>

          <section className="grid grid-cols-2 gap-3 xl:grid-cols-5">
            <article className="rp-card rp-kpi">
              <p className="rp-eyebrow">Jornadas alumno/día</p>
              <div className="rp-kpi-num">{jornadas.length}</div>
              <p className="mt-2 text-xs text-slate-400">Filas agrupadas por estudiante y fecha</p>
            </article>
            <article className="rp-card rp-kpi">
              <p className="rp-eyebrow">Entradas</p>
              <div className="rp-kpi-num text-emerald-700">{resumen.entradas}</div>
              <p className="mt-2 text-xs text-slate-400">Movimientos de entrada</p>
            </article>
            <article className="rp-card rp-kpi">
              <p className="rp-eyebrow">Salidas</p>
              <div className="rp-kpi-num text-sky-700">{resumen.salidas}</div>
              <p className="mt-2 text-xs text-slate-400">Movimientos de salida</p>
            </article>
            <article className="rp-card rp-kpi">
              <p className="rp-eyebrow">Jornadas completas</p>
              <div className="rp-kpi-num">{filtros.tipoRegistro ? "—" : jornadas.filter((j) => j.entrada && j.salida).length}</div>
              <p className="mt-2 text-xs text-slate-400">Entrada y salida identificadas</p>
            </article>
            <article className="rp-card rp-kpi">
              <p className="rp-eyebrow">Salida pendiente</p>
              <div className="rp-kpi-num text-amber-700">{filtros.tipoRegistro ? "—" : resumen.pendientes}</div>
              <p className="mt-2 text-xs text-slate-400">Entrada sin salida encontrada</p>
            </article>
          </section>

          <section className="rp-card overflow-hidden">
            <div className="flex flex-col justify-between gap-2 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
              <div>
                <p className="rp-eyebrow">Control de acceso escolar</p>
                <h2 className="mt-1 text-lg font-semibold text-slate-900">Jornada por alumno</h2>
                <p className="mt-1 text-xs text-slate-400">Una fila por alumno y día, con hora de entrada y hora de salida.</p>
                {filtros.tipoRegistro && <p className="mt-2 text-xs font-medium text-amber-700">Tienes activo un filtro de movimiento; los horarios del movimiento no seleccionado no se muestran y no se evalúan salidas pendientes.</p>}
              </div>
              <span className="w-fit rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">{jornadas.length} jornadas</span>
            </div>

            {jornadas.length ? (
              <div className="rp-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Fecha</th><th>Alumno</th><th>Matrícula</th><th>Grupo</th>
                      <th>Entrada</th><th>Salida</th><th>Situación</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jornadas.map((j) => {
                      const estado = filtros.tipoRegistro
                        ? "Vista filtrada por movimiento"
                        : j.entrada && j.salida
                          ? "Jornada completa"
                          : j.entrada
                            ? "Salida pendiente"
                            : j.salida
                              ? "Sin entrada"
                              : "Sin movimientos";
                      return (
                        <tr key={j.key}>
                          <td className="whitespace-nowrap">{formatDate(j.fecha)}</td>
                          <td className="font-semibold text-slate-800">{j.nombre}</td>
                          <td className="font-mono">{j.matricula}</td>
                          <td>{j.grupo}</td>
                          <td>
                            {j.entrada
                              ? <span className="rp-pill entry">● {formatTime(j.entrada)}</span>
                              : <span className="text-slate-400">Sin entrada</span>}
                          </td>
                          <td>
                            {j.salida
                              ? <span className="rp-pill exit">● {formatTime(j.salida)}</span>
                              : <span className="rp-pill pending">Pendiente</span>}
                          </td>
                          <td>
                            <span className={`rp-pill ${j.entrada && j.salida ? "entry" : "pending"}`}>{estado}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : <div className="rp-empty">No hay movimientos de entrada o salida para los filtros seleccionados.</div>}
          </section>

          <section className="rp-card overflow-hidden">
            <div className="border-b border-slate-100 p-5">
              <p className="rp-eyebrow">Detalle de movimientos</p>
              <h2 className="mt-1 text-lg font-semibold text-slate-900">Registro individual de cada movimiento</h2>
              <p className="mt-1 text-xs text-slate-400">Permite verificar cada entrada y salida con su fecha y hora original.</p>
            </div>
            {registros.length ? (
              <div className="rp-table-wrap">
                <table>
                  <thead><tr><th>Fecha</th><th>Hora</th><th>Alumno</th><th>Matrícula</th><th>Movimiento</th><th>Estado</th></tr></thead>
                  <tbody>
                    {registros.map((r, i) => {
                      const a = getAlumno(r);
                      const tipoMovimiento = String(r.tipoRegistro || "").toUpperCase();
                      return (
                        <tr key={r.id || `${a.matricula || i}-${i}`}>
                          <td>{formatDate(getFechaISO(r))}</td>
                          <td className="font-semibold tabular-nums">{formatTime(r.fechaHora)}</td>
                          <td className="font-medium text-slate-800">{getNombre(a)}</td>
                          <td className="font-mono">{a.matricula || r.matricula || "—"}</td>
                          <td>
                            {tipoMovimiento === "ENTRADA"
                              ? <span className="rp-pill entry">ENTRADA</span>
                              : tipoMovimiento === "SALIDA"
                                ? <span className="rp-pill exit">SALIDA</span>
                                : <span className="rp-pill neutral">No especificado</span>}
                          </td>
                          <td>{r.estado || "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : <div className="rp-empty">No hay movimientos para mostrar.</div>}
          </section>

          <p className="text-[11px] leading-5 text-slate-400">
            Nota para dirección: “Salida pendiente” significa que existe una entrada en los registros consultados y no se encontró una salida para ese mismo alumno y fecha. No equivale por sí sola a una falta o incidencia disciplinaria.
          </p>
        </>
      )}

      {!consultado && !cargando && (
        <section className="rp-card grid gap-4 p-6 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <p className="rp-eyebrow">Informe ejecutivo</p>
            <h2 className="mt-1 text-lg font-semibold text-slate-900">Supervisa la jornada escolar</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Selecciona un periodo, grupo o tipo de movimiento. El reporte agrupará los registros por alumno y fecha para que dirección identifique fácilmente quién registró entrada, quién registró salida y qué jornadas tienen salida pendiente.
            </p>
          </div>
          <div className="rounded-xl bg-[#f6eef1] px-5 py-4 text-sm text-[#64132f]">
            <div className="font-semibold">Flujo recomendado</div>
            <div className="mt-1 text-xs leading-5 text-[#865c6c]">Filtrar periodo → revisar entradas y salidas → identificar pendientes → exportar informe</div>
          </div>
        </section>
      )}

      <footer className="pb-2 text-[11px] text-slate-400">
        CECyTE Hidalgo · Control de entradas y salidas · Los movimientos se muestran conforme a los registros almacenados.
      </footer>
    </div>
  );
}
