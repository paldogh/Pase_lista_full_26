
import api from "../api";
import { useState, useEffect, useMemo } from "react";
import RegistrarAsistencia from "./RegistrarAsistencia";

// ======================================================
// CONFIGURACIÓN
// ======================================================

const ZONA_HORARIA = "America/Mexico_City";

const COLORES_AVATAR = [
    "bg-indigo-100 text-indigo-700 border-indigo-200",
    "bg-sky-100 text-sky-700 border-sky-200",
    "bg-teal-100 text-teal-700 border-teal-200",
    "bg-amber-100 text-amber-700 border-amber-200",
    "bg-rose-100 text-rose-700 border-rose-200",
    "bg-violet-100 text-violet-700 border-violet-200",
];

// ======================================================
// FUNCIONES AUXILIARES
// ======================================================

function obtenerIniciales(nombre, apellido) {
    return (
        (nombre?.charAt(0) || "") +
        (apellido?.charAt(0) || "")
    ).toUpperCase() || "?";
}

function obtenerFechaRegistro(registro) {
    if (registro.fechaLocal) {
        return String(registro.fechaLocal).slice(0, 10);
    }

    if (!registro.fechaHora) return "Sin fecha";

    const partes = new Intl.DateTimeFormat("en-CA", {
        timeZone: ZONA_HORARIA,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(new Date(registro.fechaHora));

    const get = (tipo) =>
        partes.find((p) => p.type === tipo)?.value;

    return `${get("year")}-${get("month")}-${get("day")}`;
}

function formatearHora(fechaHora) {
    if (!fechaHora) return "—";

    return new Date(fechaHora).toLocaleTimeString("es-MX", {
        timeZone: ZONA_HORARIA,
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
    });
}

function formatearFecha(fecha) {
    if (!fecha || fecha === "Sin fecha") return fecha || "—";

    const [year, month, day] = fecha.split("-");

    return new Date(
        Number(year),
        Number(month) - 1,
        Number(day),
        12
    ).toLocaleDateString("es-MX", {
        day: "2-digit",
        month: "long",
        year: "numeric",
    });
}

// ======================================================
// AGRUPAR ENTRADA Y SALIDA POR ALUMNO Y FECHA
// ======================================================

function agruparJornadas(registros, alumnoInfo = null) {
    const grupos = new Map();

    registros.forEach((registro) => {
        const alumno = registro.alumno || alumnoInfo;

        const fecha = obtenerFechaRegistro(registro);

        const identificador =
            alumno?.id ||
            alumno?.matricula ||
            alumno?.nombre ||
            "sin-alumno";

        const clave = `${identificador}_${fecha}`;

        if (!grupos.has(clave)) {
            grupos.set(clave, {
                clave,
                alumno,
                fecha,
                entrada: null,
                salida: null,
                registros: [],
            });
        }

        const jornada = grupos.get(clave);

        jornada.registros.push(registro);

        const tipo = String(
            registro.tipoRegistro || ""
        ).toUpperCase();

        if (tipo === "ENTRADA") {
            if (
                !jornada.entrada ||
                new Date(registro.fechaHora) <
                new Date(jornada.entrada.fechaHora)
            ) {
                jornada.entrada = registro;
            }
        }

        if (tipo === "SALIDA") {
            if (
                !jornada.salida ||
                new Date(registro.fechaHora) >
                new Date(jornada.salida.fechaHora)
            ) {
                jornada.salida = registro;
            }
        }
    });

    return Array.from(grupos.values()).sort((a, b) => {
        const fechaComparacion = b.fecha.localeCompare(a.fecha);

        if (fechaComparacion !== 0) return fechaComparacion;

        const horaA = a.entrada?.fechaHora || "";
        const horaB = b.entrada?.fechaHora || "";

        return horaB.localeCompare(horaA);
    });
}

// ======================================================
// COMPONENTE PRINCIPAL
// ======================================================

function Asistencia() {
    const [vista, setVista] = useState("consultar");
    const [modo, setModo] = useState("todos");

    const [matricula, setMatricula] = useState("");
    const [fecha, setFecha] = useState("");

    const [asistencias, setAsistencias] = useState([]);
    const [alumnoInfo, setAlumnoInfo] = useState(null);

    const [cargando, setCargando] = useState(false);
    const [mensaje, setMensaje] = useState("");

    // ==================================================
    // CONSULTAR TODAS LAS ASISTENCIAS
    // ==================================================

    const buscarTodos = async () => {
        setCargando(true);
        setMensaje("");
        setAlumnoInfo(null);

        try {
            const respuesta = await api.get("/asistencias");

            const datos = respuesta.data.data || [];

            setAsistencias(datos);

            if (datos.length === 0) {
                setMensaje("No hay asistencias registradas todavía.");
            }
        } catch (error) {
            console.error("Error al consultar:", error);

            setAsistencias([]);
            setMensaje("Error al consultar las asistencias.");
        } finally {
            setCargando(false);
        }
    };

    // ==================================================
    // CONSULTAR POR MATRÍCULA
    // ==================================================

    const buscarPorMatricula = async () => {
        if (!matricula.trim()) {
            setMensaje("Escribe una matrícula para buscar.");
            return;
        }

        setCargando(true);
        setMensaje("");

        try {
            const respuesta = await api.get(
                `/asistencias/alumno/${encodeURIComponent(matricula.trim())}`
            );

            setAsistencias(respuesta.data.data || []);
            setAlumnoInfo(respuesta.data.alumno || null);

            if (!respuesta.data.data?.length) {
                setMensaje("El alumno no tiene registros de asistencia.");
            }
        } catch (error) {
            console.error("Error por matrícula:", error);

            setAsistencias([]);
            setAlumnoInfo(null);

            setMensaje(
                error.response?.data?.message ||
                "Error al consultar las asistencias."
            );
        } finally {
            setCargando(false);
        }
    };

    // ==================================================
    // CONSULTAR POR FECHA
    // ==================================================

    const buscarPorFecha = async () => {
        if (!fecha) {
            setMensaje("Selecciona una fecha para buscar.");
            return;
        }

        setCargando(true);
        setMensaje("");
        setAlumnoInfo(null);

        try {
            const respuesta = await api.get(
                `/asistencias/fecha/${fecha}`
            );

            setAsistencias(respuesta.data.data || []);

            if (!respuesta.data.data?.length) {
                setMensaje("No hay registros para esta fecha.");
            }
        } catch (error) {
            console.error("Error por fecha:", error);

            setAsistencias([]);

            setMensaje(
                error.response?.data?.message ||
                "Error al consultar las asistencias."
            );
        } finally {
            setCargando(false);
        }
    };

    // ==================================================
    // EJECUTAR BÚSQUEDA
    // ==================================================

    const manejarBuscar = () => {
        if (modo === "todos") buscarTodos();
        if (modo === "matricula") buscarPorMatricula();
        if (modo === "fecha") buscarPorFecha();
    };

    const cambiarModo = (nuevoModo) => {
        setModo(nuevoModo);
        setAsistencias([]);
        setAlumnoInfo(null);
        setMensaje("");
    };

    useEffect(() => {
        if (modo === "todos" && vista === "consultar") {
            buscarTodos();
        }
    }, [modo, vista]);

    // ==================================================
    // AGRUPACIÓN AUTOMÁTICA
    // ==================================================

    const jornadas = useMemo(
        () => agruparJornadas(asistencias, alumnoInfo),
        [asistencias, alumnoInfo]
    );

    // ==================================================
    // INDICADORES
    // ==================================================

    const totalRegistros = asistencias.length;

    const totalJornadas = jornadas.length;

    const totalEntradas = jornadas.filter(
        (j) => j.entrada
    ).length;

    const totalSalidas = jornadas.filter(
        (j) => j.salida
    ).length;

    const jornadasPendientes = jornadas.filter(
        (j) => j.entrada && !j.salida
    ).length;

    const porcentajeSalidas = totalJornadas
        ? Math.round((totalSalidas / totalJornadas) * 100)
        : 0;

    const fechaConsulta =
        modo === "fecha" && fecha
            ? formatearFecha(fecha)
            : "Historial general";

    // ==================================================
    // RENDERIZADO
    // ==================================================

    return (
        <div className="w-full max-w-[1500px] mx-auto px-3 sm:px-5 lg:px-8 py-5 sm:py-8 space-y-6">

            {/* ENCABEZADO */}

            <header className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-5 sm:p-7 text-white shadow-lg">

                <div className="absolute -right-10 -top-16 h-56 w-56 rounded-full bg-rose-900/30 blur-3xl" />

                <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">

                    <div>
                        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-rose-200">
                            <span className="h-2 w-2 rounded-full bg-emerald-400" />
                            Gestión académica · Control escolar
                        </div>

                        <h1 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight">
                            Control de asistencias
                        </h1>

                        <p className="mt-2 text-sm text-slate-300">
                            Seguimiento de entradas y salidas de estudiantes.
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3">

                        {vista === "consultar" && (
                            <button
                                onClick={() => setVista("registrar")}
                                className="rounded-xl bg-rose-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-rose-600"
                            >
                                + Registrar asistencia
                            </button>
                        )}

                        <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                            <p className="text-[10px] uppercase tracking-wider text-slate-400">
                                Vista actual
                            </p>

                            <p className="mt-1 text-sm font-semibold">
                                {vista === "consultar"
                                    ? "Historial de jornadas"
                                    : "Captura de asistencia"}
                            </p>
                        </div>

                    </div>
                </div>
            </header>

            {/* VISTA DE REGISTRO */}

            {vista === "registrar" ? (

                <RegistrarAsistencia
                    alVolver={() => setVista("consultar")}
                    onAsistenciaCreada={() => {
                        if (modo === "todos") buscarTodos();
                    }}
                />

            ) : (

                <>

                    {/* FILTROS */}

                    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">

                        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">

                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                    Consultar información
                                </p>

                                <h2 className="mt-1 text-lg font-bold text-slate-900">
                                    Buscar jornadas escolares
                                </h2>

                                <p className="mt-1 text-sm text-slate-500">
                                    Consulta las entradas y salidas por alumno.
                                </p>
                            </div>

                            <div className="flex flex-wrap gap-2">

                                {[
                                    { id: "todos", label: "Todos" },
                                    { id: "fecha", label: "Por fecha" },
                                    { id: "matricula", label: "Por matrícula" },
                                ].map((opcion) => (

                                    <button
                                        key={opcion.id}
                                        onClick={() => cambiarModo(opcion.id)}
                                        className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                                            modo === opcion.id
                                                ? "border-slate-900 bg-slate-900 text-white"
                                                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                        }`}
                                    >
                                        {opcion.label}
                                    </button>

                                ))}

                            </div>
                        </div>

                        {modo !== "todos" && (

                            <div className="mt-5 flex flex-col sm:flex-row gap-3 border-t border-slate-100 pt-5">

                                {modo === "matricula" ? (

                                    <div className="w-full sm:max-w-md">
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                                            Matrícula del alumno
                                        </label>

                                        <input
                                            type="text"
                                            value={matricula}
                                            onChange={(e) => setMatricula(e.target.value)}
                                            onKeyDown={(e) =>
                                                e.key === "Enter" && manejarBuscar()
                                            }
                                            placeholder="Escribe la matrícula"
                                            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none focus:border-rose-500 focus:bg-white"
                                        />
                                    </div>

                                ) : (

                                    <div className="w-full sm:max-w-xs">
                                        <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                                            Fecha de consulta
                                        </label>

                                        <input
                                            type="date"
                                            value={fecha}
                                            onChange={(e) => setFecha(e.target.value)}
                                            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none focus:border-rose-500"
                                        />
                                    </div>

                                )}

                                <button
                                    onClick={manejarBuscar}
                                    disabled={cargando}
                                    className="h-11 self-end rounded-xl bg-rose-700 px-6 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
                                >
                                    {cargando ? "Consultando..." : "Buscar"}
                                </button>

                            </div>
                        )}

                    </section>

                    {/* RESUMEN DE ALUMNO */}

                    {alumnoInfo && (

                        <section className="flex items-center gap-4 rounded-2xl border border-rose-100 bg-rose-50/60 p-4">

                            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-800 text-sm font-bold text-white">
                                {obtenerIniciales(
                                    alumnoInfo.nombre,
                                    alumnoInfo.apellidoPaterno
                                )}
                            </div>

                            <div className="min-w-0">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700">
                                    Alumno consultado
                                </p>

                                <p className="font-bold text-slate-900">
                                    {alumnoInfo.nombre}{" "}
                                    {alumnoInfo.apellidoPaterno}{" "}
                                    {alumnoInfo.apellidoMaterno || ""}
                                </p>

                                <p className="text-xs text-slate-500">
                                    Matrícula: {alumnoInfo.matricula}
                                </p>
                            </div>

                        </section>
                    )}

                    {/* INDICADORES */}

                    {!cargando && jornadas.length > 0 && (

                        <section className="space-y-3">

                            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-1">

                                <div>
                                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                        Resumen operativo
                                    </p>

                                    <h2 className="text-lg font-bold text-slate-900">
                                        Estado de las jornadas
                                    </h2>
                                </div>

                                <p className="text-xs text-slate-500">
                                    {fechaConsulta}
                                </p>

                            </div>

                            <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">

                                {/* JORNADAS */}

                                <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">

                                    <p className="text-xs font-semibold text-slate-500">
                                        Jornadas
                                    </p>

                                    <p className="mt-3 text-3xl font-bold text-slate-900 tabular-nums">
                                        {totalJornadas}
                                    </p>

                                    <p className="mt-1 text-xs text-slate-400">
                                        Alumno y día
                                    </p>

                                </div>

                                {/* ENTRADAS */}

                                <div className="rounded-2xl border border-emerald-100 bg-white p-4 sm:p-5 shadow-sm">

                                    <p className="text-xs font-semibold text-slate-500">
                                        Entradas
                                    </p>

                                    <p className="mt-3 text-3xl font-bold text-emerald-700 tabular-nums">
                                        {totalEntradas}
                                    </p>

                                    <p className="mt-1 text-xs text-slate-400">
                                        Entradas registradas
                                    </p>

                                </div>

                                {/* SALIDAS */}

                                <div className="rounded-2xl border border-sky-100 bg-white p-4 sm:p-5 shadow-sm">

                                    <p className="text-xs font-semibold text-slate-500">
                                        Salidas
                                    </p>

                                    <p className="mt-3 text-3xl font-bold text-sky-700 tabular-nums">
                                        {totalSalidas}
                                    </p>

                                    <p className="mt-1 text-xs text-slate-400">
                                        Salidas registradas
                                    </p>

                                </div>

                                {/* PENDIENTES */}

                                <div className="rounded-2xl border border-amber-100 bg-white p-4 sm:p-5 shadow-sm">

                                    <p className="text-xs font-semibold text-slate-500">
                                        Salidas pendientes
                                    </p>

                                    <p className="mt-3 text-3xl font-bold text-amber-600 tabular-nums">
                                        {jornadasPendientes}
                                    </p>

                                    <p className="mt-1 text-xs text-slate-400">
                                        Tienen entrada sin salida
                                    </p>

                                </div>

                            </div>

                        </section>
                    )}

                    {/* CARGANDO */}

                    {cargando && (

                        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white py-16 shadow-sm">

                            <span className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-rose-700" />

                            <p className="text-sm font-medium text-slate-500">
                                Consultando registros...
                            </p>

                        </div>
                    )}

                    {/* MENSAJES */}

                    {!cargando && mensaje && (

                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center">

                            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-xl text-slate-500">
                                —
                            </div>

                            <p className="mt-3 text-sm font-semibold text-slate-700">
                                {mensaje}
                            </p>

                            <p className="mt-1 text-xs text-slate-400">
                                Ajusta los filtros o vuelve a intentar.
                            </p>

                        </div>
                    )}

                    {/* TABLA DE JORNADAS */}

                    {!cargando && jornadas.length > 0 && (

                        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

                            <div className="flex flex-col gap-2 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">

                                <div>
                                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                        Detalle operativo
                                    </p>

                                    <h2 className="mt-1 text-base font-bold text-slate-900">
                                        Historial de entradas y salidas
                                    </h2>

                                    <p className="mt-1 text-xs text-slate-500">
                                        Cada alumno aparece una vez por jornada.
                                    </p>
                                </div>

                                <span className="w-fit rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
                                    {jornadas.length} jornadas
                                </span>

                            </div>

                            {/* TABLA ESCRITORIO */}

                            <div className="hidden overflow-x-auto md:block">

                                <table className="w-full min-w-[760px] border-collapse text-sm">

                                    <thead>
                                        <tr className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">

                                            <th className="px-5 py-4 text-left">
                                                Alumno
                                            </th>

                                            <th className="px-5 py-4 text-left">
                                                Matrícula
                                            </th>

                                            <th className="px-5 py-4 text-center">
                                                Entrada
                                            </th>

                                            <th className="px-5 py-4 text-center">
                                                Salida
                                            </th>

                                            <th className="px-5 py-4 text-left">
                                                Fecha
                                            </th>

                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-100">

                                        {jornadas.map((jornada, i) => {

                                            const alumno = jornada.alumno;

                                            return (

                                                <tr
                                                    key={jornada.clave}
                                                    className="transition hover:bg-slate-50/80"
                                                >

                                                    {/* ALUMNO */}

                                                    <td className="px-5 py-4">

                                                        <div className="flex items-center gap-3">

                                                            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-xs font-bold ${COLORES_AVATAR[i % COLORES_AVATAR.length]}`}>
                                                                {obtenerIniciales(
                                                                    alumno?.nombre,
                                                                    alumno?.apellidoPaterno
                                                                )}
                                                            </div>

                                                            <div className="min-w-0">

                                                                <p className="font-semibold text-slate-800">
                                                                    {alumno
                                                                        ? `${alumno.nombre} ${alumno.apellidoPaterno || ""} ${alumno.apellidoMaterno || ""}`
                                                                        : "Alumno no disponible"}
                                                                </p>

                                                            </div>

                                                        </div>

                                                    </td>

                                                    {/* MATRÍCULA */}

                                                    <td className="px-5 py-4 font-mono text-xs text-slate-500">
                                                        {alumno?.matricula || "—"}
                                                    </td>

                                                    {/* ENTRADA */}

                                                    <td className="px-5 py-4 text-center">

                                                        {jornada.entrada ? (

                                                            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">

                                                                <span className="h-2 w-2 rounded-full bg-emerald-500" />

                                                                {formatearHora(
                                                                    jornada.entrada.fechaHora
                                                                )}

                                                            </span>

                                                        ) : (

                                                            <span className="text-xs text-slate-400">
                                                                Sin entrada
                                                            </span>

                                                        )}

                                                    </td>

                                                    {/* SALIDA */}

                                                    <td className="px-5 py-4 text-center">

                                                        {jornada.salida ? (

                                                            <span className="inline-flex items-center gap-2 rounded-full border border-sky-100 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-700">

                                                                <span className="h-2 w-2 rounded-full bg-sky-500" />

                                                                {formatearHora(
                                                                    jornada.salida.fechaHora
                                                                )}

                                                            </span>

                                                        ) : (

                                                            <span className="inline-flex items-center gap-2 rounded-full border border-amber-100 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">

                                                                <span className="h-2 w-2 rounded-full bg-amber-500" />

                                                                Pendiente

                                                            </span>

                                                        )}

                                                    </td>

                                                    {/* FECHA */}

                                                    <td className="px-5 py-4 whitespace-nowrap text-xs text-slate-500">
                                                        {formatearFecha(jornada.fecha)}
                                                    </td>

                                                </tr>

                                            );

                                        })}

                                    </tbody>

                                </table>

                            </div>

                            {/* TARJETAS PARA MÓVIL */}

                            <div className="divide-y divide-slate-100 md:hidden">

                                {jornadas.map((jornada, i) => {

                                    const alumno = jornada.alumno;

                                    return (

                                        <article
                                            key={jornada.clave}
                                            className="p-4"
                                        >

                                            {/* DATOS DEL ALUMNO */}

                                            <div className="flex items-center gap-3">

                                                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-xs font-bold ${COLORES_AVATAR[i % COLORES_AVATAR.length]}`}>
                                                    {obtenerIniciales(
                                                        alumno?.nombre,
                                                        alumno?.apellidoPaterno
                                                    )}
                                                </div>

                                                <div className="min-w-0">

                                                    <p className="text-sm font-bold text-slate-800">
                                                        {alumno
                                                            ? `${alumno.nombre} ${alumno.apellidoPaterno || ""} ${alumno.apellidoMaterno || ""}`
                                                            : "Alumno no disponible"}
                                                    </p>

                                                    <p className="mt-0.5 font-mono text-xs text-slate-400">
                                                        Matrícula: {alumno?.matricula || "—"}
                                                    </p>

                                                </div>

                                            </div>

                                            {/* ENTRADA Y SALIDA */}

                                            <div className="mt-4 grid grid-cols-2 gap-3">

                                                <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3">

                                                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">

                                                        <span className="h-2 w-2 rounded-full bg-emerald-500" />

                                                        Entrada

                                                    </div>

                                                    <p className="mt-2 text-base font-bold text-emerald-800">
                                                        {jornada.entrada
                                                            ? formatearHora(jornada.entrada.fechaHora)
                                                            : "—"}
                                                    </p>

                                                </div>

                                                <div className={`rounded-xl border p-3 ${
                                                    jornada.salida
                                                        ? "border-sky-100 bg-sky-50/70"
                                                        : "border-amber-100 bg-amber-50/70"
                                                }`}>

                                                    <div className={`flex items-center gap-1.5 text-xs font-semibold ${
                                                        jornada.salida
                                                            ? "text-sky-700"
                                                            : "text-amber-700"
                                                    }`}>

                                                        <span className={`h-2 w-2 rounded-full ${
                                                            jornada.salida
                                                                ? "bg-sky-500"
                                                                : "bg-amber-500"
                                                        }`} />

                                                        Salida

                                                    </div>

                                                    <p className={`mt-2 text-base font-bold ${
                                                        jornada.salida
                                                            ? "text-sky-800"
                                                            : "text-amber-700"
                                                    }`}>
                                                        {jornada.salida
                                                            ? formatearHora(jornada.salida.fechaHora)
                                                            : "Pendiente"}
                                                    </p>

                                                </div>

                                            </div>

                                            {/* FECHA */}

                                            <p className="mt-3 text-xs text-slate-400">
                                                Fecha: {formatearFecha(jornada.fecha)}
                                            </p>

                                        </article>

                                    );

                                })}

                            </div>

                        </section>

                    )}

                    {/* NOTA INFORMATIVA */}

                    <p className="px-1 text-[11px] leading-5 text-slate-400">
                        Cada fila representa una jornada de un alumno.
                        Las salidas pendientes indican que existe una
                        entrada registrada, pero todavía no se encuentra
                        una salida correspondiente.
                    </p>

                </>

            )}

        </div>
    );
}

export default Asistencia;
