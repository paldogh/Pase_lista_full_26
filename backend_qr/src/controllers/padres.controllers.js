import prisma from "../config/prisma.js";
import jwt from "jsonwebtoken";

const ZONA_HORARIA = "America/Mexico_City";

function fechaHoyMexico() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function fechaDate(fecha) {
  return new Date(`${fecha}T00:00:00.000Z`);
}

function fechaValida(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function nombreCompleto(alumno) {
  return [alumno.nombre, alumno.apellidoPaterno, alumno.apellidoMaterno]
    .filter(Boolean)
    .join(" ");
}

function agruparPorDia(registros) {
  const dias = new Map();
  for (const registro of registros) {
    const fecha = new Date(registro.fechaLocal).toISOString().slice(0, 10);
    if (!dias.has(fecha)) {
      dias.set(fecha, {
        fecha,
        entrada: null,
        salida: null,
        estado: registro.estado,
        observaciones: registro.observaciones || null,
      });
    }
    const dia = dias.get(fecha);
    if (registro.tipoRegistro === "ENTRADA") dia.entrada = registro.fechaHora;
    if (registro.tipoRegistro === "SALIDA") dia.salida = registro.fechaHora;
    if (registro.estado === "FALTA" || registro.estado === "JUSTIFICADA" || registro.estado === "RETARDO") {
      dia.estado = registro.estado;
    }
    if (registro.observaciones) dia.observaciones = registro.observaciones;
  }
  return [...dias.values()].sort((a, b) => b.fecha.localeCompare(a.fecha));
}

// POST /api/padres/login
// Acceso provisional: matrícula como usuario y como contraseña.
export const loginPadre = async (req, res) => {
  try {
    const matricula = String(req.body?.matricula || req.body?.usuario || "").trim();
    const password = String(req.body?.password || "");

    if (!matricula || !password) {
      return res.status(400).json({ success: false, message: "Matrícula y contraseña son obligatorias." });
    }

    // Modalidad solicitada para la primera versión: contraseña = matrícula.
    if (password !== matricula) {
      return res.status(401).json({ success: false, message: "Matrícula o contraseña incorrectas." });
    }

    const alumno = await prisma.alumno.findUnique({
      where: { matricula },
      include: {
        Grupo: { select: { id: true, nombre: true, turno: true, cuatrimestre: true } },
        Tutor: { select: { id: true, nombre: true } },
      },
    });

    // Respuesta genérica para no revelar si una matrícula está registrada.
    if (!alumno || !alumno.activo || !alumno.tutorId || !alumno.Tutor) {
      return res.status(401).json({ success: false, message: "Matrícula o contraseña incorrectas, o cuenta sin tutor asociado." });
    }

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET no está configurado.");
      return res.status(500).json({ success: false, message: "La autenticación no está configurada en el servidor." });
    }

    const token = jwt.sign(
      {
        rol: "PADRE",
        alumnoId: alumno.id,
        tutorId: alumno.tutorId,
        matricula: alumno.matricula,
      },
      process.env.JWT_SECRET,
      { expiresIn: "8h", issuer: "pase-lista", audience: "portal-padres" }
    );

    return res.status(200).json({
      success: true,
      message: "Acceso correcto.",
      token,
      alumno: {
        id: alumno.id,
        matricula: alumno.matricula,
        nombre: nombreCompleto(alumno),
        grupo: alumno.Grupo,
        tutor: alumno.Tutor.nombre,
      },
    });
  } catch (error) {
    console.error("Error en login de padres:", error);
    return res.status(500).json({ success: false, message: "No fue posible iniciar sesión." });
  }
};

// GET /api/padres/perfil
export const obtenerPerfilPadre = async (req, res) => {
  try {
    const alumno = await prisma.alumno.findFirst({
      where: { id: req.padre.alumnoId, tutorId: req.padre.tutorId, activo: true },
      include: {
        Grupo: { select: { id: true, nombre: true, turno: true, cuatrimestre: true } },
        Tutor: { select: { nombre: true } },
      },
    });
    if (!alumno) return res.status(404).json({ success: false, message: "No se encontró el alumno asociado a esta sesión." });

    return res.json({
      success: true,
      alumno: {
        id: alumno.id,
        matricula: alumno.matricula,
        nombre: nombreCompleto(alumno),
        grupo: alumno.Grupo,
        tutor: alumno.Tutor?.nombre || null,
      },
    });
  } catch (error) {
    console.error("Error obteniendo perfil de padre:", error);
    return res.status(500).json({ success: false, message: "Error al consultar el perfil." });
  }
};

// GET /api/padres/resumen
export const obtenerResumenPadre = async (req, res) => {
  try {
    const hoy = fechaHoyMexico();
    const inicioMes = `${hoy.slice(0, 7)}-01`;
    const registros = await prisma.asistencia.findMany({
      where: {
        alumnoId: req.padre.alumnoId,
        fechaLocal: { gte: fechaDate(inicioMes), lte: fechaDate(hoy) },
      },
      select: { fechaLocal: true, fechaHora: true, tipoRegistro: true, estado: true },
      orderBy: { fechaHora: "asc" },
    });

    const dias = agruparPorDia(registros);
    const asistencias = dias.filter((d) => d.entrada && d.estado !== "FALTA" && d.estado !== "JUSTIFICADA").length;
    const faltas = dias.filter((d) => d.estado === "FALTA").length;
    const justificadas = dias.filter((d) => d.estado === "JUSTIFICADA").length;
    const retardos = dias.filter((d) => d.estado === "RETARDO").length;
    const totalConEstado = asistencias + faltas + justificadas;
    const porcentaje = totalConEstado ? Math.round((asistencias / totalConEstado) * 100) : 0;

    return res.json({
      success: true,
      periodo: { desde: inicioMes, hasta: hoy },
      resumen: { asistencias, faltas, justificadas, retardos, porcentaje, diasConRegistro: dias.length },
      recientes: dias.slice(0, 5),
      nota: "Las faltas contabilizadas son únicamente las que están registradas explícitamente con estado FALTA. Un día sin registros no se considera automáticamente falta.",
    });
  } catch (error) {
    console.error("Error obteniendo resumen de padre:", error);
    return res.status(500).json({ success: false, message: "Error al consultar el resumen de asistencias." });
  }
};

// GET /api/padres/asistencias?desde=YYYY-MM-DD&hasta=YYYY-MM-DD
export const obtenerAsistenciasPadre = async (req, res) => {
  try {
    const hoy = fechaHoyMexico();
    const desde = req.query.desde ? String(req.query.desde) : `${hoy.slice(0, 7)}-01`;
    const hasta = req.query.hasta ? String(req.query.hasta) : hoy;

    if (!fechaValida(desde) || !fechaValida(hasta) || desde > hasta) {
      return res.status(400).json({ success: false, message: "Rango de fechas inválido. Utiliza YYYY-MM-DD y verifica que desde sea anterior a hasta." });
    }

    const registros = await prisma.asistencia.findMany({
      where: {
        alumnoId: req.padre.alumnoId,
        fechaLocal: { gte: fechaDate(desde), lte: fechaDate(hasta) },
      },
      select: {
        id: true,
        fechaLocal: true,
        fechaHora: true,
        tipoRegistro: true,
        estado: true,
        observaciones: true,
      },
      orderBy: [{ fechaLocal: "desc" }, { fechaHora: "desc" }],
    });

    return res.json({
      success: true,
      periodo: { desde, hasta },
      totalRegistros: registros.length,
      dias: agruparPorDia(registros),
      nota: "Solo se muestran faltas capturadas explícitamente en el sistema. Los días sin registros requieren validación del calendario y de la operación escolar antes de clasificarse como falta.",
    });
  } catch (error) {
    console.error("Error consultando asistencias de padre:", error);
    return res.status(500).json({ success: false, message: "Error al consultar el historial." });
  }
};
