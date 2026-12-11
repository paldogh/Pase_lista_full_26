import prisma from "../config/prisma.js";
import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";

const ZONA_HORARIA = "America/Mexico_City";

const filtroActivo = (valor) =>
  valor !== undefined &&
  valor !== null &&
  valor !== "" &&
  valor !== "null" &&
  valor !== "undefined";

const validarFecha = (valor) => {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(String(valor)) ||
    !Number.isFinite(Date.parse(`${valor}T00:00:00.000Z`)) ||
    new Date(`${valor}T00:00:00.000Z`).toISOString().slice(0, 10) !== valor
  ) {
    const error = new Error(
      "Formato de fecha no válido. Utiliza YYYY-MM-DD."
    );
    error.statusCode = 400;
    throw error;
  }
};

const fechaDate = (valor) =>
  new Date(`${valor}T00:00:00.000Z`);

const obtenerAsistenciasFiltradas = async (query = {}) => {
  const {
    grupoId,
    estado,
    tipoRegistro,
    fechaInicio,
    fechaFin,
  } = query;

  const where = {};

  if (filtroActivo(estado)) {
    const estadosValidos = [
      "PRESENTE",
      "RETARDO",
      "FALTA",
      "JUSTIFICADA",
    ];

    if (!estadosValidos.includes(String(estado).toUpperCase())) {
      const error = new Error("Estado de asistencia no válido.");
      error.statusCode = 400;
      throw error;
    }

    where.estado = String(estado).toUpperCase();
  }

  if (filtroActivo(tipoRegistro)) {
    const tiposValidos = ["ENTRADA", "SALIDA"];

    if (!tiposValidos.includes(String(tipoRegistro).toUpperCase())) {
      const error = new Error(
        "Tipo de movimiento no válido. Utiliza ENTRADA o SALIDA."
      );
      error.statusCode = 400;
      throw error;
    }

    where.tipoRegistro = String(tipoRegistro).toUpperCase();
  }

  if (filtroActivo(fechaInicio) || filtroActivo(fechaFin)) {
    where.fechaLocal = {};

    if (filtroActivo(fechaInicio)) {
      validarFecha(fechaInicio);
      where.fechaLocal.gte = fechaDate(fechaInicio);
    }

    if (filtroActivo(fechaFin)) {
      validarFecha(fechaFin);
      where.fechaLocal.lte = fechaDate(fechaFin);
    }

    if (
      where.fechaLocal.gte &&
      where.fechaLocal.lte &&
      where.fechaLocal.gte > where.fechaLocal.lte
    ) {
      const error = new Error("El rango de fechas no es válido.");
      error.statusCode = 400;
      throw error;
    }
  }

  if (filtroActivo(grupoId)) {
    where.alumno = {
      is: {
        grupoId: String(grupoId),
      },
    };
  }

  const asistencias = await prisma.asistencia.findMany({
    where,
    include: {
      alumno: {
        include: {
          Grupo: true,
          Tutor: true,
        },
      },
      SesionQR: {
        include: {
          MaestroMateriaGrupo: {
            include: {
              Maestro: true,
              Materia: true,
            },
          },
        },
      },
    },
    orderBy: [
      { fechaLocal: "desc" },
      { fechaHora: "desc" },
    ],
  });

  return asistencias.map((item) => {
    const sesion = item.SesionQR;
    const relacion = sesion?.MaestroMateriaGrupo;

    return {
      ...item,

      alumno: item.alumno
        ? {
            ...item.alumno,
            grupo: item.alumno.Grupo,
          }
        : null,

      sesionQR: sesion
        ? {
            ...sesion,
            mmg: relacion
              ? {
                  ...relacion,
                  materia: relacion.Materia,
                  maestro: relacion.Maestro,
                }
              : null,
          }
        : null,
    };
  });
};

const nombreAlumno = (alumno) =>
  [
    alumno?.nombre,
    alumno?.apellidoPaterno,
    alumno?.apellidoMaterno,
  ]
    .filter(Boolean)
    .join(" ") || "Alumno sin nombre";

const obtenerFechaDia = (item) => {
  if (item?.fechaLocal) {
    return String(item.fechaLocal).slice(0, 10);
  }

  if (!item?.fechaHora) {
    return "Sin fecha";
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA_HORARIA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(item.fechaHora));

  const get = (type) =>
    parts.find((p) => p.type === type)?.value;

  return `${get("year")}-${get("month")}-${get("day")}`;
};

const formatearHora = (value) =>
  value
    ? new Date(value).toLocaleTimeString("es-MX", {
        timeZone: ZONA_HORARIA,
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    : "Pendiente";

const formatearFecha = (value) => {
  if (!value || value === "Sin fecha") {
    return value || "—";
  }

  const [year, month, day] = value.split("-");

  return new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    12
  ).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

// Una fila por alumno y día.
const agruparJornadas = (asistencias) => {
  const mapa = new Map();

  for (const item of asistencias) {
    const alumno = item.alumno || {};

    const matricula =
      alumno.matricula ||
      item.matricula ||
      alumno.id ||
      item.alumnoId ||
      "sin-matricula";

    const fecha = obtenerFechaDia(item);
    const key = `${matricula}_${fecha}`;

    if (!mapa.has(key)) {
      mapa.set(key, {
        matricula,
        nombre: nombreAlumno(alumno),
        grupo:
          alumno.grupo?.nombre ||
          alumno.Grupo?.nombre ||
          "—",
        fecha,
        entrada: null,
        salida: null,
        totalMovimientos: 0,
      });
    }

    const jornada = mapa.get(key);

    jornada.totalMovimientos += 1;

    const tipo = String(item.tipoRegistro || "").toUpperCase();

    if (tipo === "ENTRADA") {
      if (
        !jornada.entrada ||
        new Date(item.fechaHora) < new Date(jornada.entrada)
      ) {
        jornada.entrada = item.fechaHora;
      }
    }

    if (tipo === "SALIDA") {
      if (
        !jornada.salida ||
        new Date(item.fechaHora) > new Date(jornada.salida)
      ) {
        jornada.salida = item.fechaHora;
      }
    }
  }

  return [...mapa.values()].sort(
    (a, b) =>
      b.fecha.localeCompare(a.fecha) ||
      a.nombre.localeCompare(b.nombre, "es")
  );
};

const limpiarFiltros = (query) =>
  Object.fromEntries(
    Object.entries(query).filter(([, value]) =>
      filtroActivo(value)
    )
  );

// ==========================================
// CATÁLOGOS
// ==========================================

export const obtenerCarreras = async (req, res) => {
  try {
    const carreras = await prisma.carrera.findMany({
      orderBy: { nombre: "asc" },
    });

    return res.json(carreras);
  } catch (error) {
    console.error("Error al obtener carreras:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error al obtener las carreras.",
    });
  }
};

export const obtenerGrupos = async (req, res) => {
  try {
    const grupos = await prisma.grupo.findMany({
      orderBy: [
        { cuatrimestre: "asc" },
        { nombre: "asc" },
      ],
    });

    return res.status(200).json(grupos);
  } catch (error) {
    console.error("Error al obtener grupos para reportes:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error al obtener grupos.",
    });
  }
};

export const obtenerMaterias = async (req, res) => {
  try {
    const materias = await prisma.materia.findMany({
      orderBy: { nombre: "asc" },
    });

    return res.json(materias);
  } catch (error) {
    console.error("Error al obtener materias:", error);

    return res.status(500).json({
      ok: false,
      mensaje: "Error al obtener las materias.",
    });
  }
};

// ==========================================
// REPORTE GENERAL
// ==========================================

export const obtenerReporteGeneral = async (req, res) => {
  try {
    const asistencias = await obtenerAsistenciasFiltradas(
      limpiarFiltros(req.query)
    );

    return res.json({
      success: true,
      data: asistencias,
      total: asistencias.length,
    });
  } catch (error) {
    console.error("Error al generar reporte general:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      mensaje: error.message || "Error al generar reporte.",
    });
  }
};

// ==========================================
// REPORTE POR GRUPO
// ==========================================

export const obtenerReportePorGrupo = async (req, res) => {
  try {
    const filtros = limpiarFiltros(req.query);

    if (!filtros.grupoId) {
      return res.status(400).json({
        success: false,
        mensaje: "El filtro grupoId es requerido para el reporte por grupo.",
      });
    }

    const asistencias = await obtenerAsistenciasFiltradas(filtros);

    return res.json({
      success: true,
      data: asistencias,
      total: asistencias.length,
    });
  } catch (error) {
    console.error("Error al generar reporte por grupo:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      mensaje: error.message || "Error al generar reporte por grupo.",
    });
  }
};

// ==========================================
// REPORTE POR CARRERA
// ==========================================

export const obtenerReportePorCarrera = async (req, res) => {
  try {
    const filtros = limpiarFiltros(req.query);

    if (!filtros.carreraId) {
      return res.status(400).json({
        success: false,
        mensaje: "El filtro carreraId es requerido.",
      });
    }

    return res.status(400).json({
      success: false,
      mensaje:
        "El filtro por carrera requiere confirmar la relación Carrera del esquema actual. Utiliza el reporte general o por grupo.",
    });
  } catch (error) {
    console.error("Error al generar reporte por carrera:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      mensaje: error.message || "Error al generar reporte por carrera.",
    });
  }
};

// ==========================================
// EXPORTAR PDF
// ==========================================

export const exportarReportePDF = async (req, res) => {
  try {
    const { tipoReporte } = req.params;
    const filtros = limpiarFiltros(req.query);

    if (tipoReporte === "grupo" && !filtros.grupoId) {
      return res.status(400).json({
        success: false,
        mensaje: "Selecciona un grupo.",
      });
    }

    const asistencias = await obtenerAsistenciasFiltradas(filtros);
    const jornadas = agruparJornadas(asistencias);

    const doc = new PDFDocument({
      margin: 35,
      size: "A4",
      layout: "landscape",
    });

    res.setHeader("Content-Type", "application/pdf");

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="Reporte_Entradas_Salidas_${new Date()
        .toISOString()
        .slice(0, 10)}.pdf"`
    );

    doc.pipe(res);

    const margin = 35;
    const contentWidth = doc.page.width - margin * 2;

    const title =
      tipoReporte === "grupo"
        ? "Reporte de entradas y salidas por grupo"
        : "Reporte general de entradas y salidas";

    const drawHeader = () => {
      doc
        .font("Helvetica-Bold")
        .fontSize(17)
        .fillColor("#64132f")
        .text(title, margin, 30, {
          width: contentWidth,
          align: "center",
        });

      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#667085")
        .text(
          `Generado: ${new Date().toLocaleString("es-MX")} | Movimientos: ${asistencias.length} | Jornadas: ${jornadas.length}`,
          margin,
          57,
          { width: contentWidth }
        );

      doc
        .moveTo(margin, 75)
        .lineTo(doc.page.width - margin, 75)
        .strokeColor("#d9dfe7")
        .stroke();
    };

    const columns = [
      { label: "Fecha", x: margin, width: 75 },
      { label: "Matrícula", x: margin + 75, width: 90 },
      { label: "Alumno", x: margin + 165, width: 210 },
      { label: "Grupo", x: margin + 375, width: 85 },
      { label: "Entrada", x: margin + 460, width: 85 },
      { label: "Salida", x: margin + 545, width: 85 },
      {
        label: "Situación",
        x: margin + 630,
        width: contentWidth - 630,
      },
    ];

    const drawTableHeader = (y) => {
      doc.rect(margin, y, contentWidth, 22).fill("#64132f");

      doc.font("Helvetica-Bold").fontSize(8).fillColor("#ffffff");

      columns.forEach((c) => {
        doc.text(c.label, c.x + 4, y + 7, {
          width: c.width - 8,
        });
      });

      return y + 22;
    };

    drawHeader();

    let y = drawTableHeader(88);

    if (!jornadas.length) {
      doc
        .font("Helvetica")
        .fontSize(12)
        .fillColor("#667085")
        .text(
          "No hay movimientos para los filtros seleccionados.",
          margin,
          y + 25,
          {
            width: contentWidth,
            align: "center",
          }
        );
    } else {
      jornadas.forEach((j, index) => {
        if (y + 20 > doc.page.height - 45) {
          doc.addPage();
          drawHeader();
          y = drawTableHeader(88);
        }

        if (index % 2 === 0) {
          doc.rect(margin, y, contentWidth, 20).fill("#f7f8fa");
        }

        const situacion = filtros.tipoRegistro
          ? "Vista filtrada"
          : j.entrada && j.salida
            ? "Completa"
            : j.entrada
              ? "Salida pendiente"
              : j.salida
                ? "Sin entrada"
                : "Sin movimientos";

        const values = [
          formatearFecha(j.fecha),
          j.matricula,
          j.nombre,
          j.grupo,
          formatearHora(j.entrada),
          formatearHora(j.salida),
          situacion,
        ];

        doc.font("Helvetica").fontSize(7.5).fillColor("#243247");

        columns.forEach((c, i) => {
          doc.text(String(values[i] ?? "—"), c.x + 4, y + 6, {
            width: c.width - 8,
            height: 12,
            ellipsis: true,
          });
        });

        y += 20;
      });
    }

    const entradas = asistencias.filter(
      (a) => String(a.tipoRegistro).toUpperCase() === "ENTRADA"
    ).length;

    const salidas = asistencias.filter(
      (a) => String(a.tipoRegistro).toUpperCase() === "SALIDA"
    ).length;

    const pendientes = filtros.tipoRegistro
      ? 0
      : jornadas.filter((j) => j.entrada && !j.salida).length;

    if (y + 55 > doc.page.height - 35) {
      doc.addPage();
      y = 45;
    } else {
      y += 15;
    }

    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor("#64132f")
      .text("Resumen ejecutivo", margin, y);

    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#344054")
      .text(
        `Entradas: ${entradas}     Salidas: ${salidas}     Jornadas completas: ${
          filtros.tipoRegistro
            ? "No aplica con filtro"
            : jornadas.filter((j) => j.entrada && j.salida).length
        }     Salidas pendientes: ${pendientes}`,
        margin,
        y + 17,
        { width: contentWidth }
      );

    doc.end();
  } catch (error) {
    console.error("Error al generar PDF:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      mensaje: "Error al generar PDF: " + error.message,
    });
  }
};

// ==========================================
// EXPORTAR EXCEL
// ==========================================

export const exportarReporteExcel = async (req, res) => {
  try {
    const { tipoReporte } = req.params;
    const filtros = limpiarFiltros(req.query);

    if (tipoReporte === "grupo" && !filtros.grupoId) {
      return res.status(400).json({
        success: false,
        mensaje: "Selecciona un grupo.",
      });
    }

    const asistencias = await obtenerAsistenciasFiltradas(filtros);
    const jornadas = agruparJornadas(asistencias);

    const workbook = new ExcelJS.Workbook();

    workbook.creator = "Pase de Lista";
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet("Entradas y salidas");

    worksheet.mergeCells("A1:G1");

    worksheet.getCell("A1").value =
      tipoReporte === "grupo"
        ? "REPORTE DE ENTRADAS Y SALIDAS POR GRUPO"
        : "REPORTE GENERAL DE ENTRADAS Y SALIDAS";

    worksheet.getCell("A1").font = {
      bold: true,
      size: 15,
      color: { argb: "FF64132F" },
    };

    worksheet.getCell("A1").alignment = {
      horizontal: "center",
      vertical: "middle",
    };

    worksheet.getRow(1).height = 32;

    worksheet.mergeCells("A2:G2");

    worksheet.getCell("A2").value =
      `Generado: ${new Date().toLocaleString("es-MX")} | Movimientos: ${asistencias.length} | Jornadas: ${jornadas.length}`;

    worksheet.getCell("A2").font = {
      size: 10,
      color: { argb: "FF667085" },
    };

    worksheet.getCell("A2").alignment = {
      horizontal: "center",
    };

    const header = worksheet.addRow([
      "Fecha",
      "Matrícula",
      "Alumno",
      "Grupo",
      "Entrada",
      "Salida",
      "Situación",
    ]);

    header.height = 26;

    header.font = {
      bold: true,
      color: { argb: "FFFFFFFF" },
      size: 10,
    };

    header.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF64132F" },
    };

    header.alignment = {
      horizontal: "center",
      vertical: "middle",
    };

    [17, 20, 38, 18, 18, 18, 25].forEach((width, i) => {
      worksheet.getColumn(i + 1).width = width;
    });

    jornadas.forEach((j, index) => {
      const situacion = filtros.tipoRegistro
        ? "Vista filtrada"
        : j.entrada && j.salida
          ? "Jornada completa"
          : j.entrada
            ? "Salida pendiente"
            : j.salida
              ? "Sin entrada"
              : "Sin movimientos";

      const row = worksheet.addRow([
        j.fecha === "Sin fecha"
          ? j.fecha
          : formatearFecha(j.fecha),
        j.matricula,
        j.nombre,
        j.grupo,
        j.entrada
          ? formatearHora(j.entrada)
          : "Sin entrada",
        j.salida
          ? formatearHora(j.salida)
          : "Pendiente",
        situacion,
      ]);

      row.height = 22;

      row.eachCell((cell) => {
        cell.font = {
          name: "Arial",
          size: 10,
          color: { argb: "FF344054" },
        };

        cell.alignment = {
          vertical: "middle",
        };

        cell.border = {
          bottom: {
            style: "thin",
            color: { argb: "FFE5E7EB" },
          },
        };

        if (index % 2 === 0) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFF8F9FB" },
          };
        }
      });

      row.getCell(5).font = {
        bold: true,
        color: { argb: "FF08764E" },
      };

      row.getCell(6).font = {
        bold: true,
        color: {
          argb: j.salida ? "FF1759A6" : "FF9A651B",
        },
      };

      row.getCell(7).font = {
        bold: true,
        color: {
          argb:
            j.entrada && j.salida
              ? "FF08764E"
              : "FF9A651B",
        },
      };
    });

    worksheet.addRow([]);

    const entradas = asistencias.filter(
      (a) => String(a.tipoRegistro).toUpperCase() === "ENTRADA"
    ).length;

    const salidas = asistencias.filter(
      (a) => String(a.tipoRegistro).toUpperCase() === "SALIDA"
    ).length;

    const completas = filtros.tipoRegistro
      ? 0
      : jornadas.filter((j) => j.entrada && j.salida).length;

    const pendientes = filtros.tipoRegistro
      ? 0
      : jornadas.filter((j) => j.entrada && !j.salida).length;

    worksheet.addRow(["RESUMEN EJECUTIVO"]);
    worksheet.addRow(["Entradas registradas", entradas]);
    worksheet.addRow(["Salidas registradas", salidas]);
    worksheet.addRow(["Jornadas completas", completas]);
    worksheet.addRow(["Salidas pendientes", pendientes]);

    worksheet.views = [
      {
        state: "frozen",
        ySplit: 3,
      },
    ];

    worksheet.autoFilter = {
      from: "A3",
      to: "G3",
    };

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="Reporte_Entradas_Salidas_${new Date()
        .toISOString()
        .slice(0, 10)}.xlsx"`
    );

    res.setHeader("Cache-Control", "no-cache");

    await workbook.xlsx.write(res);

    return res.end();
  } catch (error) {
    console.error("Error al generar Excel:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      mensaje: "Error al generar Excel: " + error.message,
    });
  }
};