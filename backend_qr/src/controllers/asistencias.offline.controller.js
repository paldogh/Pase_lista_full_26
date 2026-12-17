import prisma from "../config/prisma.js";

const ZONA_HORARIA = "America/Mexico_City";
const DOCENTE_ID = "maestro-001";
const SESION_QR_ID = "qr-001";
const MINUTOS_ESPERA_SALIDA = 20;
const MS_MINUTO = 60 * 1000;

function fechaLocalISO(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const get = type => parts.find(p => p.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}
function fechaDate(fecha) { return new Date(`${fecha}T00:00:00.000Z`); }

export const sincronizarAsistenciasQR = async (req, res) => {
  try {
    const events = req.body?.events;
    if (!Array.isArray(events) || events.length < 1 || events.length > 100) {
      return res.status(400).json({ success: false, message: "Envía entre 1 y 100 eventos QR." });
    }

    const sesion = await prisma.sesionQR.findUnique({
      where: { id: SESION_QR_ID },
      include: { MaestroMateriaGrupo: { select: { maestroId: true } } },
    });
    if (!sesion || sesion.MaestroMateriaGrupo?.maestroId !== DOCENTE_ID) {
      return res.status(409).json({ success: false, message: "La sesión fija qr-001 no está configurada para maestro-001." });
    }

    const sorted = [...events].sort((a, b) => String(a.capturedAt).localeCompare(String(b.capturedAt)));
    const results = [];

    for (const event of sorted) {
      const eventId = String(event?.eventId || "").trim();
      const matricula = String(event?.matricula || "").trim();
      const docenteId = String(event?.docenteId || "").trim();
      const sesionQRId = String(event?.sesionQRId || "").trim();
      const capturedAt = new Date(event?.capturedAt);

      if (!eventId || eventId.length > 100 || !matricula || docenteId !== DOCENTE_ID ||
          sesionQRId !== SESION_QR_ID || Number.isNaN(capturedAt.getTime())) {
        results.push({ eventId: eventId || null, status: "REJECTED", message: "Datos del evento inválidos." });
        continue;
      }
      if (capturedAt.getTime() > Date.now() + 5 * MS_MINUTO ||
          capturedAt.getTime() < Date.now() - 7 * 24 * 60 * MS_MINUTO) {
        results.push({ eventId, status: "REJECTED", message: "La fecha del evento está fuera del periodo permitido (7 días)." });
        continue;
      }

      try {
        const outcome = await prisma.$transaction(async tx => {
          // Idempotencia: reintentar el mismo evento nunca puede convertir entrada en salida.
          const already = await tx.asistencia.findFirst({ where: { eventoOfflineId: eventId } });
          if (already) return { status: "DUPLICATE", message: "Este evento ya estaba sincronizado.", tipoRegistro: already.tipoRegistro };

          const alumno = await tx.alumno.findUnique({ where: { matricula } });
          if (!alumno || !alumno.activo) {
            return { status: "REJECTED", message: alumno ? "El alumno está inactivo." : "Matrícula no encontrada." };
          }

          const fechaLocal = fechaDate(fechaLocalISO(capturedAt));
          const registros = await tx.asistencia.findMany({
            where: { alumnoId: alumno.id, fechaLocal },
            orderBy: { fechaHora: "asc" },
          });
          const entrada = registros.find(r => r.tipoRegistro === "ENTRADA");
          const salida = registros.find(r => r.tipoRegistro === "SALIDA");

          let tipoRegistro;
          if (!entrada) {
            tipoRegistro = "ENTRADA";
          } else if (salida) {
            return { status: "REJECTED", message: "Ya existe entrada y salida para este alumno en esa fecha." };
          } else {
            const elapsed = capturedAt.getTime() - new Date(entrada.fechaHora).getTime();
            if (elapsed < MINUTOS_ESPERA_SALIDA * MS_MINUTO) {
              return {
                status: "REJECTED",
                message: `La salida no cumple los 20 minutos mínimos desde la entrada (${Math.max(0, Math.ceil((MINUTOS_ESPERA_SALIDA * MS_MINUTO - elapsed) / 60000))} min restantes).`,
              };
            }
            tipoRegistro = "SALIDA";
          }

          const created = await tx.asistencia.create({
            data: {
              alumnoId: alumno.id,
              sesionQRId: SESION_QR_ID,
              fechaHora: capturedAt,
              fechaLocal,
              tipoRegistro,
              estado: "PRESENTE",
              observaciones: "Registro QR sincronizado desde modo offline.",
              eventoOfflineId: eventId,
            },
          });
          return { status: "SYNCED", message: `${tipoRegistro} sincronizada correctamente.`, tipoRegistro, asistenciaId: created.id, alumno: { matricula: alumno.matricula, nombre: alumno.nombre } };
        });

        results.push({ eventId, ...outcome });
      } catch (error) {
        if (error.code === "P2002") {
          results.push({ eventId, status: "DUPLICATE", message: "El registro ya existe; no se duplicó." });
        } else {
          console.error("[QR OFFLINE] Error procesando evento", eventId, error);
          results.push({ eventId, status: "REJECTED", message: "Error al procesar este evento. Puedes revisar y reintentar." });
        }
      }
    }

    return res.status(200).json({
      success: true,
      total: results.length,
      sincronizados: results.filter(r => r.status === "SYNCED").length,
      duplicados: results.filter(r => r.status === "DUPLICATE").length,
      rechazados: results.filter(r => r.status === "REJECTED").length,
      results,
    });
  } catch (error) {
    console.error("[QR OFFLINE] Error general:", error);
    return res.status(500).json({ success: false, message: "No se pudo sincronizar el lote QR." });
  }
};
