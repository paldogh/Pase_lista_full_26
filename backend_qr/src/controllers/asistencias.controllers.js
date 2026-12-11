
import prisma from "../config/prisma.js";
import { notificarAsistenciaWhatsApp } from "./whatsapp.service.js";

// ======================================================
// CONFIGURACIÓN
// ======================================================

const ZONA_HORARIA = "America/Mexico_City";
const MINUTOS_ESPERA_SALIDA = 20;
const MILISEGUNDOS_MINUTO = 60 * 1000;

// ======================================================
// RELACIONES DE ASISTENCIA
// ======================================================

const relacionesAsistencia = {
    alumno: {
        select: {
            matricula: true,
            nombre: true,
            apellidoPaterno: true,
            apellidoMaterno: true,
            grupoId: true
        }
    },
    SesionQR: {
        include: {
            MaestroMateriaGrupo: {
                include: {
                    Maestro: {
                        select: {
                            nombre: true,
                            numeroEmpleado: true
                        }
                    },
                    Materia: {
                        select: {
                            nombre: true
                        }
                    }
                }
            }
        }
    }
};

// ======================================================
// FUNCIONES AUXILIARES
// ======================================================

// Obtener fecha actual de Ciudad de México.
const obtenerFechaLocal = (fecha = new Date()) => {
    const partes = new Intl.DateTimeFormat("en-CA", {
        timeZone: ZONA_HORARIA,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(fecha);

    const obtener = (tipo) =>
        partes.find((parte) => parte.type === tipo).value;

    return `${obtener("year")}-${obtener("month")}-${obtener("day")}`;
};

// Convertir YYYY-MM-DD a una fecha UTC que represente
// exactamente el día almacenado en PostgreSQL DATE.
const convertirFechaLocalADate = (fecha) => {
    return new Date(`${fecha}T00:00:00.000Z`);
};

// Validar fecha YYYY-MM-DD.
const validarFecha = (fecha) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
        return false;
    }

    const date = new Date(`${fecha}T00:00:00.000Z`);

    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === fecha
    );
};

// Mantener compatibilidad con Asistencia.jsx.
const formatearAsistencia = (asistencia) => {
    const sesion = asistencia.SesionQR;
    const relacion = sesion?.MaestroMateriaGrupo;

    return {
        ...asistencia,
        sesionQR: sesion
            ? {
                  ...sesion,
                  mmg: relacion
                      ? {
                            ...relacion,
                            maestro: relacion.Maestro,
                            materia: relacion.Materia
                        }
                      : null
              }
            : null
    };
};

// Notificación de entrada, una sola vez.
const notificarEntrada = async ({
    alumnoId,
    fechaHora
}) => {
    try {
        const alumno = await prisma.alumno.findUnique({
            where: {
                id: alumnoId
            },
            include: {
                Grupo: true,
                Tutor: true
            }
        });

        if (!alumno) {
            console.error(
                "[WhatsApp] No se encontró el alumno."
            );
            return;
        }

        console.log("[WhatsApp] Notificación de entrada:", {
            alumno: alumno.nombre,
            telefonoAlumno: Boolean(alumno.telefono),
            telefonoTutor: Boolean(alumno.Tutor?.telefono)
        });

        await notificarAsistenciaWhatsApp({
            alumno,
            fechaHora,
            grupo: alumno.Grupo?.nombre || null
        });

    } catch (error) {
        console.error(
            "[WhatsApp] Error notificando entrada:",
            error.message
        );
    }
};

// ======================================================
// API 1 — REGISTRAR ENTRADA Y SALIDA
// POST /api/asistencias
// ======================================================

export const registrarAsistencia = async (req, res) => {
    try {
        const matricula = String(
            req.body.matricula || ""
        ).trim();

        const docente_id = String(
            req.body.docente_id || ""
        ).trim();

        if (!matricula || !docente_id) {
            return res.status(400).json({
                success: false,
                message: "Matrícula y docente_id son obligatorios."
            });
        }

        // --------------------------------------------------
        // 1. BUSCAR ALUMNO
        // --------------------------------------------------

        const alumno = await prisma.alumno.findUnique({
            where: {
                matricula
            }
        });

        if (!alumno) {
            return res.status(404).json({
                success: false,
                message: "El alumno con esa matrícula no existe."
            });
        }

        if (!alumno.activo) {
            return res.status(403).json({
                success: false,
                message: "El alumno se encuentra inactivo."
            });
        }

        // --------------------------------------------------
        // 2. BUSCAR SESIÓN QR ACTIVA DEL DOCENTE
        // --------------------------------------------------

        const ahora = new Date();

        const sesionActiva = await prisma.sesionQR.findFirst({
            where: {
                activa: true,
                expiracion: {
                    gt: ahora
                },
                MaestroMateriaGrupo: {
                    is: {
                        maestroId: docente_id
                    }
                }
            }
        });

        if (!sesionActiva) {
            return res.status(404).json({
                success: false,
                message:
                    "No hay ninguna sesión QR activa para este docente."
            });
        }

        // --------------------------------------------------
        // 3. IDENTIFICAR DÍA ESCOLAR
        // --------------------------------------------------

        const fechaHoy = obtenerFechaLocal(ahora);

        const fechaLocal = convertirFechaLocalADate(
            fechaHoy
        );

        // --------------------------------------------------
        // 4. CONSULTAR REGISTROS DEL ALUMNO HOY
        // --------------------------------------------------

        const registros = await prisma.asistencia.findMany({
            where: {
                alumnoId: alumno.id,
                fechaLocal
            },
            orderBy: {
                fechaHora: "asc"
            }
        });

        const entrada = registros.find(
            (registro) =>
                registro.tipoRegistro === "ENTRADA"
        );

        const salida = registros.find(
            (registro) =>
                registro.tipoRegistro === "SALIDA"
        );

        // --------------------------------------------------
        // 5. SI NO EXISTE ENTRADA, REGISTRAR ENTRADA
        // --------------------------------------------------

        if (!entrada) {
            const nuevaEntrada = await prisma.asistencia.create({
                data: {
                    alumnoId: alumno.id,
                    sesionQRId: sesionActiva.id,
                    fechaHora: ahora,
                    fechaLocal,
                    tipoRegistro: "ENTRADA",
                    estado: "PRESENTE",
                    observaciones: null
                }
            });

            // Notificar sin bloquear la respuesta HTTP.
            void notificarEntrada({
                alumnoId: alumno.id,
                fechaHora: ahora
            });

            return res.status(201).json({
                success: true,
                tipoRegistro: "ENTRADA",
                message: "Entrada registrada correctamente.",
                alumno: {
                    id: alumno.id,
                    matricula: alumno.matricula,
                    nombre: alumno.nombre,
                    apellidoPaterno: alumno.apellidoPaterno,
                    apellidoMaterno:
                        alumno.apellidoMaterno || ""
                },
                registro: {
                    id: nuevaEntrada.id,
                    fechaHora: nuevaEntrada.fechaHora,
                    tipoRegistro: nuevaEntrada.tipoRegistro,
                    estado: nuevaEntrada.estado
                },
                siguienteRegistro:
                    "SALIDA",
                tiempoMinimoMinutos:
                    MINUTOS_ESPERA_SALIDA
            });
        }

        // --------------------------------------------------
        // 6. SI YA EXISTE SALIDA, BLOQUEAR
        // --------------------------------------------------

        if (salida) {
            return res.status(409).json({
                success: false,
                tipoRegistro: null,
                message:
                    "Tu entrada y salida ya fueron registradas hoy.",
                alumno: {
                    matricula: alumno.matricula,
                    nombre: alumno.nombre
                },
                entrada: entrada.fechaHora,
                salida: salida.fechaHora
            });
        }

        // --------------------------------------------------
        // 7. VALIDAR LOS 20 MINUTOS
        // --------------------------------------------------

        const minutosTranscurridos =
            (ahora.getTime() -
                new Date(entrada.fechaHora).getTime()) /
            MILISEGUNDOS_MINUTO;

        const minutosRestantes =
            MINUTOS_ESPERA_SALIDA - minutosTranscurridos;

        if (minutosTranscurridos < MINUTOS_ESPERA_SALIDA) {
            const segundosRestantes = Math.ceil(
                minutosRestantes * 60
            );

            return res.status(409).json({
                success: false,
                tipoRegistro: null,
                codigo: "ESPERA_SALIDA",
                message:
                    "Tu entrada ya fue registrada. Debes esperar al menos 20 minutos para registrar tu salida.",
                alumno: {
                    matricula: alumno.matricula,
                    nombre: alumno.nombre
                },
                entrada: entrada.fechaHora,
                minutosEspera: MINUTOS_ESPERA_SALIDA,
                segundosRestantes:
                    Math.max(0, segundosRestantes)
            });
        }

        // --------------------------------------------------
        // 8. REGISTRAR SALIDA
        // --------------------------------------------------

        const nuevaSalida = await prisma.asistencia.create({
            data: {
                alumnoId: alumno.id,
                sesionQRId: sesionActiva.id,
                fechaHora: ahora,
                fechaLocal,
                tipoRegistro: "SALIDA",
                estado: "PRESENTE",
                observaciones: null
            }
        });

        // --------------------------------------------------
        // 9. RESPUESTA DE SALIDA
        // --------------------------------------------------

        return res.status(201).json({
            success: true,
            tipoRegistro: "SALIDA",
            message: "Salida registrada correctamente.",
            alumno: {
                id: alumno.id,
                matricula: alumno.matricula,
                nombre: alumno.nombre,
                apellidoPaterno: alumno.apellidoPaterno,
                apellidoMaterno:
                    alumno.apellidoMaterno || ""
            },
            entrada: entrada.fechaHora,
            registro: {
                id: nuevaSalida.id,
                fechaHora: nuevaSalida.fechaHora,
                tipoRegistro: nuevaSalida.tipoRegistro,
                estado: nuevaSalida.estado
            },
            jornadaCompleta: true
        });

    } catch (error) {

        console.error(
            "ERROR REGISTRANDO ASISTENCIA:",
            error
        );

        // Protección ante dos solicitudes simultáneas.
        if (error.code === "P2002") {
            return res.status(409).json({
                success: false,
                codigo: "REGISTRO_DUPLICADO",
                message:
                    "Este registro ya fue realizado. No puedes duplicar la entrada o salida."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Error interno al registrar asistencia."
        });
    }
};

// ======================================================
// API 2 — CONSULTAR TODAS LAS ASISTENCIAS
// GET /api/asistencias
// ======================================================

export const consultarAsistencias = async (req, res) => {
    try {
        const asistencias = await prisma.asistencia.findMany({
            include: relacionesAsistencia,
            orderBy: {
                fechaHora: "desc"
            }
        });

        return res.status(200).json({
            success: true,
            message: "Asistencias obtenidas correctamente.",
            total: asistencias.length,
            data: asistencias.map(formatearAsistencia)
        });

    } catch (error) {
        console.error(
            "ERROR CONSULTANDO ASISTENCIAS:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Error al consultar asistencias."
        });
    }
};

// ======================================================
// API 3 — CONSULTAR ASISTENCIAS POR ALUMNO
// GET /api/asistencias/alumno/:matricula
// ======================================================

export const asistenciasPorAlumno = async (req, res) => {
    try {
        const matricula = String(
            req.params.matricula || ""
        ).trim();

        const alumno = await prisma.alumno.findUnique({
            where: {
                matricula
            }
        });

        if (!alumno) {
            return res.status(404).json({
                success: false,
                message: "Alumno no encontrado."
            });
        }

        const asistencias = await prisma.asistencia.findMany({
            where: {
                alumnoId: alumno.id
            },
            include: relacionesAsistencia,
            orderBy: [
                {
                    fechaLocal: "desc"
                },
                {
                    fechaHora: "desc"
                }
            ]
        });

        return res.status(200).json({
            success: true,
            alumno: {
                matricula: alumno.matricula,
                nombre: alumno.nombre,
                apellidoPaterno: alumno.apellidoPaterno,
                apellidoMaterno: alumno.apellidoMaterno
            },
            total: asistencias.length,
            data: asistencias.map(formatearAsistencia)
        });

    } catch (error) {
        console.error(
            "ERROR ASISTENCIAS POR ALUMNO:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Error al consultar asistencias del alumno."
        });
    }
};

// ======================================================
// API 4 — CONSULTAR ASISTENCIAS POR FECHA
// GET /api/asistencias/fecha/:fecha
// ======================================================

export const asistenciasPorFecha = async (req, res) => {
    try {
        const { fecha } = req.params;

        if (!validarFecha(fecha)) {
            return res.status(400).json({
                success: false,
                message:
                    "Fecha no válida. Utiliza YYYY-MM-DD."
            });
        }

        const fechaLocal = convertirFechaLocalADate(
            fecha
        );

        const asistencias = await prisma.asistencia.findMany({
            where: {
                fechaLocal
            },
            include: relacionesAsistencia,
            orderBy: {
                fechaHora: "desc"
            }
        });

        return res.status(200).json({
            success: true,
            fecha,
            total: asistencias.length,
            data: asistencias.map(formatearAsistencia)
        });

    } catch (error) {
        console.error(
            "ERROR CONSULTANDO ASISTENCIAS POR FECHA:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Error al consultar asistencias por fecha."
        });
    }
};
