
import prisma from "../config/prisma.js";
import { identifyFace } from "../services/facialRecognition.service.js";
import { notificarAsistenciaWhatsApp } from "./whatsapp.service.js";

// ======================================================
// CONFIGURACIÓN
// ======================================================

const ZONA_HORARIA = "America/Mexico_City";
const MINUTOS_ESPERA_SALIDA = 20;
const MILISEGUNDOS_MINUTO = 60 * 1000;

// ======================================================
// OBTENER FECHA LOCAL DE MÉXICO
// ======================================================

function obtenerFechaLocalMexico(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: ZONA_HORARIA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(now);

  const get = (type) =>
    parts.find((part) => part.type === type)?.value;

  const dia = `${get("year")}-${get("month")}-${get("day")}`;

  // Se utiliza medianoche UTC para representar correctamente
  // el valor DATE de PostgreSQL mediante Prisma.
  return new Date(`${dia}T00:00:00.000Z`);
}

// ======================================================
// CONTROLADOR DE ASISTENCIA FACIAL
// ======================================================

export async function registrarAsistenciaFacial(req, res) {
  try {
    const { image, docente_id } = req.body || {};

    const now = new Date();

    // ==================================================
    // 1. VALIDAR IMAGEN
    // ==================================================

    if (typeof image !== "string" || image.length < 100) {
      return res.status(400).json({
        success: false,
        message: "No se recibió una imagen facial válida."
      });
    }

    if (image.length > 7_000_000) {
      return res.status(413).json({
        success: false,
        message: "La imagen es demasiado grande. Intenta nuevamente."
      });
    }

    // ==================================================
    // 2. VALIDAR DOCENTE
    // ==================================================

    if (!docente_id) {
      return res.status(400).json({
        success: false,
        message: "docente_id es obligatorio."
      });
    }

    // ==================================================
    // 3. RECONOCIMIENTO FACIAL CON PYTHON
    // ==================================================

    const match = await identifyFace(image);

    if (!match || !match.matched || !match.studentId) {
      return res.status(404).json({
        success: false,
        message:
          match?.message ||
          "No se encontró una coincidencia facial. Intenta de nuevo o utiliza QR.",
        distance: match?.distance ?? null
      });
    }

    console.log("[FACIAL] Alumno reconocido:", match.studentId);

    // ==================================================
    // 4. BUSCAR ALUMNO
    // ==================================================

    const alumno = await prisma.alumno.findUnique({
      where: {
        id: match.studentId
      },
      include: {
        Grupo: true
      }
    });

    if (!alumno) {
      return res.status(404).json({
        success: false,
        message: "El rostro fue reconocido, pero el alumno no existe en el sistema escolar."
      });
    }

    // ==================================================
    // 5. VALIDAR SESIÓN ACTIVA DEL DOCENTE
    // ==================================================

    const sesionActiva = await prisma.sesionQR.findFirst({
      where: {
        activa: true,
        expiracion: {
          gt: now
        },
        MaestroMateriaGrupo: {
          is: {
            maestroId: String(docente_id)
          }
        }
      }
    });

    if (!sesionActiva) {
      return res.status(409).json({
        success: false,
        message:
          "No hay una sesión activa para este docente. Activa la sesión desde el sistema antes de tomar asistencia."
      });
    }

    // ==================================================
    // 6. OBTENER FECHA LOCAL
    // ==================================================

    const fechaLocal = obtenerFechaLocalMexico(now);

    // ==================================================
    // 7. CONSULTAR REGISTROS DEL DÍA
    // ==================================================

    const registros = await prisma.asistencia.findMany({
      where: {
        alumnoId: alumno.id,
        fechaLocal: fechaLocal
      },
      orderBy: {
        fechaHora: "asc"
      }
    });

    const entrada = registros.find(
      (registro) => registro.tipoRegistro === "ENTRADA"
    );

    const salida = registros.find(
      (registro) => registro.tipoRegistro === "SALIDA"
    );

    // ==================================================
    // 8. REGISTRAR ENTRADA
    // ==================================================

    if (!entrada) {
      const attendance = await prisma.asistencia.create({
        data: {
          alumnoId: alumno.id,
          sesionQRId: sesionActiva.id,
          fechaHora: now,
          fechaLocal,
          tipoRegistro: "ENTRADA",
          estado: "PRESENTE",
          observaciones: null
        }
      });

      console.log(
        "[FACIAL] ENTRADA registrada:",
        alumno.nombre,
        alumno.matricula
      );

      // ================================================
      // RECUPERAR INFORMACIÓN DEL TUTOR
      // ================================================

      const alumnoConTutor = await prisma.alumno.findUnique({
        where: {
          id: alumno.id
        },
        include: {
          Grupo: true,
          Tutor: true
        }
      });

      // ================================================
      // NOTIFICAR ENTRADA POR WHATSAPP
      // ================================================

      void notificarAsistenciaWhatsApp({
        alumno: alumnoConTutor,
        fechaHora: now,
        grupo: alumnoConTutor?.Grupo?.nombre || null
      }).catch((error) => {
        console.error(
          "[FACIAL] Error WhatsApp:",
          error.message
        );
      });

      // ================================================
      // RESPUESTA AL MÓVIL
      // ================================================

      return res.status(201).json({
        success: true,
        tipoRegistro: "ENTRADA",
        message: "Identidad confirmada. Entrada registrada.",
        distance: match.distance,
        model: match.model,

        attendance: {
          id: attendance.id,
          estado: attendance.estado,
          fechaHora: attendance.fechaHora,
          tipoRegistro: attendance.tipoRegistro
        },

        alumno: {
          id: alumno.id,
          matricula: alumno.matricula,
          nombre: alumno.nombre,
          apellidoPaterno: alumno.apellidoPaterno,
          apellidoMaterno: alumno.apellidoMaterno || "",
          grupo: alumnoConTutor?.Grupo?.nombre || null
        }
      });
    }

    // ==================================================
    // 9. VALIDAR SI YA EXISTE SALIDA
    // ==================================================

    if (salida) {
      return res.status(409).json({
        success: false,
        codigo: "JORNADA_COMPLETA",
        message: "La entrada y salida ya fueron registradas hoy.",

        alumno: {
          matricula: alumno.matricula,
          nombre: alumno.nombre,
          apellidoPaterno: alumno.apellidoPaterno
        },

        entrada: entrada.fechaHora,
        salida: salida.fechaHora
      });
    }

    // ==================================================
    // 10. VALIDAR TIEMPO MÍNIMO PARA SALIDA
    // ==================================================

    const minutosTranscurridos =
      (now.getTime() - new Date(entrada.fechaHora).getTime()) /
      MILISEGUNDOS_MINUTO;

    if (minutosTranscurridos < MINUTOS_ESPERA_SALIDA) {
      const segundosRestantes = Math.ceil(
        (MINUTOS_ESPERA_SALIDA - minutosTranscurridos) * 60
      );

      return res.status(409).json({
        success: false,
        codigo: "ESPERA_SALIDA",

        message:
          "Debes esperar 20 minutos para registrar tu salida.",

        entrada: entrada.fechaHora,
        minutosEspera: MINUTOS_ESPERA_SALIDA,
        segundosRestantes: Math.max(0, segundosRestantes)
      });
    }

    // ==================================================
    // 11. REGISTRAR SALIDA
    // ==================================================

    const attendance = await prisma.asistencia.create({
      data: {
        alumnoId: alumno.id,
        sesionQRId: sesionActiva.id,
        fechaHora: now,
        fechaLocal,
        tipoRegistro: "SALIDA",
        estado: "PRESENTE",
        observaciones: null
      }
    });

    console.log(
      "[FACIAL] SALIDA registrada:",
      alumno.nombre,
      alumno.matricula
    );

    // ==================================================
    // 12. RESPUESTA AL MÓVIL
    // ==================================================

    return res.status(201).json({
      success: true,
      tipoRegistro: "SALIDA",
      message: "Identidad confirmada. Salida registrada.",
      distance: match.distance,
      model: match.model,

      attendance: {
        id: attendance.id,
        estado: attendance.estado,
        fechaHora: attendance.fechaHora,
        tipoRegistro: attendance.tipoRegistro
      },

      alumno: {
        id: alumno.id,
        matricula: alumno.matricula,
        nombre: alumno.nombre,
        apellidoPaterno: alumno.apellidoPaterno,
        apellidoMaterno: alumno.apellidoMaterno || "",
        grupo: alumno.Grupo?.nombre || null
      },

      entrada: entrada.fechaHora,
      jornadaCompleta: true
    });

  } catch (error) {

    // ==================================================
    // MANEJO DE ERRORES
    // ==================================================

    console.error(
      "[FACIAL] Error al registrar asistencia:",
      error
    );

    // Evitar registros duplicados por solicitudes simultáneas.
    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        codigo: "REGISTRO_DUPLICADO",
        message: "Este registro ya fue realizado."
      });
    }

    const status =
      Number(error.status) >= 400 &&
      Number(error.status) < 600
        ? Number(error.status)
        : 500;

    return res.status(status).json({
      success: false,

      message:
        status === 500
          ? "Error interno al procesar la asistencia facial."
          : error.message
    });
  }
}
