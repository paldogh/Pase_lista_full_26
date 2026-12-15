import { Router } from "express";
import {
  loginPadre,
  obtenerPerfilPadre,
  obtenerResumenPadre,
  obtenerAsistenciasPadre,
} from "../controllers/padres.controllers.js";
import { autenticarPadre } from "../middlewares/padres.middleware.js";

const router = Router();

router.post("/login", loginPadre);
router.get("/perfil", autenticarPadre, obtenerPerfilPadre);
router.get("/resumen", autenticarPadre, obtenerResumenPadre);
router.get("/asistencias", autenticarPadre, obtenerAsistenciasPadre);

export default router;
