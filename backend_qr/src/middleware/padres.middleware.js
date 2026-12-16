
import jwt from "jsonwebtoken";

export function autenticarPadre(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");

    if (scheme !== "Bearer" || !token) {
      return res.status(401).json({
        success: false,
        message: "Sesión no proporcionada."
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "La autenticación no está configurada."
      });
    }

    const payload = jwt.verify(
      token,
      process.env.JWT_SECRET,
      {
        issuer: "pase-lista",
        audience: "portal-padres"
      }
    );

    // El alumno es obligatorio; el tutor es opcional.
    if (payload.rol !== "PADRE" || !payload.alumnoId) {
      return res.status(403).json({
        success: false,
        message: "Esta sesión no tiene permisos para el portal familiar."
      });
    }

    req.padre = {
      alumnoId: payload.alumnoId,
      tutorId: payload.tutorId || null,
      matricula: payload.matricula
    };

    return next();

  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "La sesión es inválida o expiró. Inicia sesión nuevamente."
    });
  }
}
