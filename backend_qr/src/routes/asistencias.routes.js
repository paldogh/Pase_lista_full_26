import { Router } from "express";

import { sincronizarAsistenciasQR } from "../controllers/asistencias.offline.controller.js";
import { 
    registrarAsistencia,
    consultarAsistencias, 
    asistenciasPorAlumno, 
    asistenciasPorFecha
 } 
from "../controllers/asistencias.controllers.js";

const router = Router();


// Agrega esta ruta antes de router.get("/:...") si tienes rutas parametrizadas:
router.post("/asistencias/sincronizar-qr", sincronizarAsistenciasQR);


// POST /asistencias
router.post("/asistencias", registrarAsistencia);

// GET /asistencias
router.get("/asistencias", consultarAsistencias);

// GET /asistencias/:matricula
router.get("/asistencias/alumno/:matricula", asistenciasPorAlumno);

// GET /asistencias/fecha/:fecha
router.get("/asistencias/fecha/:fecha", asistenciasPorFecha);

export default router;