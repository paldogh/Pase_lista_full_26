
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";

const prisma = new PrismaClient();

// Matrículas completas proporcionadas.
// La última matrícula 24413070260063 llegó incompleta
// en el listado y se deja fuera.
const MATRICULAS = [
  "20264001",
  "20264002",
  "20264003",
  "20264004",
  "20264005",

  "22413070260255",

  "23413070260179",
  "23413070260258",
  "23413070260270",
  "23413070260295",
  "23413070260296",

  "24413070260003",
  "24413070260004",
  "24413070260006",
  "24413070260008",
  "24413070260010",
  "24413070260011",
  "24413070260012",
  "24413070260013",
  "24413070260014",
  "24413070260015",
  "24413070260016",
  "24413070260017",
  "24413070260018",
  "24413070260019",
  "24413070260020",
  "24413070260021",
  "24413070260022",
  "24413070260023",
  "24413070260024",
  "24413070260025",
  "24413070260026",
  "24413070260027",
  "24413070260028",
  "24413070260029",
  "24413070260032",
  "24413070260033",
  "24413070260035",
  "24413070260036",
  "24413070260038",
  "24413070260039",
  "24413070260040",
  "24413070260041",
  "24413070260042",
  "24413070260043",
  "24413070260044",
  "24413070260045",
  "24413070260046",
  "24413070260048",
  "24413070260049",
  "24413070260051",
  "24413070260052",
  "24413070260053",
  "24413070260054",
  "24413070260055",
  "24413070260056",
  "24413070260058",
  "24413070260060",
  "24413070260061",
];

const MARCA = "SIMULACIÓN CECYTEH - DEMOSTRACIÓN";

const INICIO = { year: 2026, month: 12, day: 1 };
const FIN = { year: 2026, month: 12, day: 10 };

// Fecha y hora de México (UTC-6).
function fechaMX(y, m, d, h = 0, min = 0) {
  return new Date(Date.UTC(y, m - 1, d, h + 6, min));
}

function diasHabiles() {
  const resultado = [];

  for (let d = 1; d <= FIN.day; d++) {
    const fecha = new Date(Date.UTC(2026, 11, d));
    const dia = fecha.getUTCDay();

    if (dia !== 0 && dia !== 6) {
      resultado.push(d);
    }
  }

  return resultado;
}

// Aleatoriedad reproducible por alumno y fecha.
// Así, ejecutar nuevamente el seed no cambia los estados.
function randomEstable(texto) {
  let hash = 2166136261;

  for (let i = 0; i < texto.length; i++) {
    hash ^= texto.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  let valor = hash >>> 0;

  valor = Math.imul(valor ^ (valor >>> 16), 2246822507);
  valor = Math.imul(valor ^ (valor >>> 13), 3266489909);
  valor = (valor ^ (valor >>> 16)) >>> 0;

  return valor / 4294967296;
}

function generarEstado(matricula, dia) {
  const r = randomEstable(`${matricula}-${dia}-2026`);

  if (r < 0.83) return "PRESENTE";
  if (r < 0.91) return "RETARDO";
  if (r < 0.98) return "FALTA";

  return "JUSTIFICADA";
}

function generarHora(estado, matricula, dia) {
  const r = randomEstable(`hora-${matricula}-${dia}`);

  if (estado === "PRESENTE") {
    return fechaMX(2026, 12, dia, 7, 30 + Math.floor(r * 30));
  }

  if (estado === "RETARDO") {
    return fechaMX(2026, 12, dia, 8, 5 + Math.floor(r * 25));
  }

  return fechaMX(2026, 12, dia, 8, 30);
}

async function main() {
  console.log("\nINICIANDO SEED DE DEMOSTRACIÓN\n");

  const alumnos = await prisma.alumno.findMany({
    where: {
      matricula: { in: MATRICULAS },
      activo: true,
    },
    include: {
      Grupo: {
        include: {
          MaestroMateriaGrupo: {
            orderBy: { id: "asc" },
            take: 1,
          },
        },
      },
    },
  });

  if (!alumnos.length) {
    throw new Error("No se encontraron alumnos. Revisa las matrículas.");
  }

  const encontrados = new Set(alumnos.map(a => a.matricula));
  const faltantes = MATRICULAS.filter(m => !encontrados.has(m));

  console.log("Alumnos encontrados:", alumnos.length);
  console.log("Matrículas no encontradas:", faltantes.length);

  if (faltantes.length) {
    console.log("No encontradas:", faltantes);
  }

  // Agrupar alumnos por grupo.
  const grupos = new Map();

  for (const alumno of alumnos) {
    const grupo = alumno.Grupo;
    const mmg = grupo.MaestroMateriaGrupo[0];

    if (!mmg) {
      throw new Error(
        `El grupo ${grupo.nombre} no tiene MaestroMateriaGrupo asociado.`
      );
    }

    if (!grupos.has(grupo.id)) {
      grupos.set(grupo.id, {
        grupo,
        mmg,
        alumnos: [],
      });
    }

    grupos.get(grupo.id).alumnos.push(alumno);
  }

  const dias = diasHabiles();

  const resumen = {
    sesiones: 0,
    registros: 0,
    PRESENTE: 0,
    RETARDO: 0,
    FALTA: 0,
    JUSTIFICADA: 0,
  };

  await prisma.$transaction(async tx => {
    for (const dia of dias) {
      for (const { grupo, mmg, alumnos: estudiantes } of grupos.values()) {

        const claveFecha = `202612${String(dia).padStart(2, "0")}`;

        const tokenQR =
          `DEMO-CECYTEH-${claveFecha}-${grupo.id}`;

        const fechaSesion = fechaMX(2026, 12, dia);
        const expiracion = fechaMX(2026, 12, dia, 23, 59);

        const sesion = await tx.sesionQR.upsert({
          where: { tokenQR },
          update: {
            fecha: fechaSesion,
            expiracion,
            activa: false,
            mmgId: mmg.id,
          },
          create: {
            id: randomUUID(),
            tokenQR,
            fecha: fechaSesion,
            horaGenerada: fechaMX(2026, 12, dia, 7, 0),
            expiracion,
            activa: false,
            mmgId: mmg.id,
          },
        });

        resumen.sesiones++;

        for (const alumno of estudiantes) {
          const estado = generarEstado(alumno.matricula, dia);

          const fechaHora = generarHora(
            estado,
            alumno.matricula,
            dia
          );

          const observaciones =
            `${MARCA}. No corresponde a una asistencia real.`;

          const anterior = await tx.asistencia.findFirst({
            where: {
              alumnoId: alumno.id,
              sesionQRId: sesion.id,
            },
          });

          if (anterior) {
            await tx.asistencia.update({
              where: { id: anterior.id },
              data: {
                estado,
                fechaHora,
                observaciones,
              },
            });
          } else {
            await tx.asistencia.create({
              data: {
                id: randomUUID(),
                alumnoId: alumno.id,
                sesionQRId: sesion.id,
                fechaHora,
                estado,
                observaciones,
              },
            });
          }

          resumen.registros++;
          resumen[estado]++;
        }
      }
    }
  });

  console.log("\n=================================");
  console.log("SEED COMPLETADO");
  console.log("=================================");
  console.log("Alumnos:", alumnos.length);
  console.log("Grupos:", grupos.size);
  console.log("Días:", dias.length);
  console.log("Sesiones:", resumen.sesiones);
  console.log("Registros:", resumen.registros);
  console.log("Presentes:", resumen.PRESENTE);
  console.log("Retardos:", resumen.RETARDO);
  console.log("Faltas:", resumen.FALTA);
  console.log("Justificadas:", resumen.JUSTIFICADA);
  console.log("=================================\n");
}

main()
  .catch(error => {
    console.error("ERROR EN SEED:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
   }, {
    maxWait: 10000,
    timeout: 120000,
  });