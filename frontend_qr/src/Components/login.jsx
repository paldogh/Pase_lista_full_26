import { useState } from "react";
import { useNavigate } from "react-router-dom";


const LOGIN_STYLES = String.raw`@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap');

:root {
  --pl-ink: #14251f;
  --pl-muted: #75817b;
  --pl-green: #176b4b;
  --pl-green-dark: #10563b;
  --pl-line: #e5ebe7;
  --pl-bg: #f7f9f7;
}

* { box-sizing: border-box; }

.pl-login {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(360px, 0.95fr) minmax(480px, 1.05fr);
  background: #fff;
  color: var(--pl-ink);
  font-family: "DM Sans", sans-serif;
}

.pl-login__visual {
  min-height: 100vh;
  padding: 42px clamp(32px, 5vw, 76px) 32px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  color: #fff;
  background:
    radial-gradient(ellipse at 18% 82%, rgba(70, 145, 105, .32), transparent 42%),
    linear-gradient(145deg, rgba(7, 34, 25, .96), rgba(17, 83, 58, .94)),
    #0d3829;
  position: relative;
  overflow: hidden;
}

.pl-login__visual::after {
  content: "";
  position: absolute;
  width: 480px;
  height: 480px;
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 50%;
  right: -210px;
  bottom: -180px;
  box-shadow: 0 0 0 45px rgba(255,255,255,.025), 0 0 0 95px rgba(255,255,255,.02);
  pointer-events: none;
}

.pl-login__brand, .pl-login__mobile-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  font: 800 13px "Manrope", sans-serif;
  letter-spacing: .15em;
}

.pl-login__brand-mark {
  width: 39px;
  height: 39px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  color: #164d38;
  background: #d7f1e1;
  font: 800 14px "Manrope", sans-serif;
  letter-spacing: -.06em;
}

.pl-login__message {
  max-width: 540px;
  position: relative;
  z-index: 1;
  margin: 40px 0 70px;
}

.pl-login__eyebrow {
  display: inline-block;
  color: #79c49c;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .19em;
}

.pl-login__message h1 {
  margin: 20px 0 18px;
  font: 700 clamp(42px, 5vw, 66px)/1.08 "Manrope", sans-serif;
  letter-spacing: -.055em;
}

.pl-login__message p {
  max-width: 390px;
  color: rgba(255,255,255,.72);
  font-size: 15px;
  line-height: 1.8;
}

.pl-login__visual-footer {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  color: rgba(255,255,255,.55);
  font-size: 10px;
  position: relative;
  z-index: 1;
}

.pl-login__panel {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 48px 30px;
  background: #fff;
}

.pl-login__form-wrap { width: min(100%, 430px); }
.pl-login__mobile-brand { display: none; color: var(--pl-ink); margin-bottom: 44px; }

.pl-login__heading { margin-bottom: 30px; }
.pl-login__heading .pl-login__eyebrow { color: var(--pl-green); }
.pl-login__heading h2 {
  margin: 10px 0 8px;
  font: 700 34px "Manrope", sans-serif;
  letter-spacing: -.045em;
}
.pl-login__heading p { margin: 0; color: var(--pl-muted); font-size: 14px; }

.pl-login__tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 5px;
  gap: 5px;
  background: #f1f5f2;
  border-radius: 13px;
  margin-bottom: 30px;
}

.pl-login__tabs button {
  min-height: 48px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #647169;
  font: 600 12px "DM Sans", sans-serif;
  cursor: pointer;
  transition: .2s ease;
}
.pl-login__tabs button.is-active {
  color: var(--pl-green-dark);
  background: #fff;
  box-shadow: 0 2px 8px rgba(17, 50, 35, .08);
}
.pl-login__tab-icon { margin-right: 7px; font-size: 16px; }

.pl-login__form { display: flex; flex-direction: column; gap: 10px; }
.pl-login__form label {
  margin-top: 5px;
  color: #34443b;
  font-size: 12px;
  font-weight: 700;
}
.pl-login__form input {
  width: 100%;
  height: 51px;
  padding: 0 15px;
  border: 1px solid var(--pl-line);
  border-radius: 9px;
  outline: none;
  background: #fff;
  color: var(--pl-ink);
  font: 14px "DM Sans", sans-serif;
  transition: border .2s, box-shadow .2s;
}
.pl-login__form input::placeholder { color: #a6b0aa; }
.pl-login__form input:focus {
  border-color: #5b9a7a;
  box-shadow: 0 0 0 3px rgba(35, 126, 83, .10);
}
.pl-login__form input:disabled { background: #f7f9f7; }

.pl-login__password-label { display: flex; justify-content: space-between; align-items: center; margin-top: 8px; }
.pl-login__password-field { position: relative; }
.pl-login__password-field input { padding-right: 82px; }
.pl-login__show-password {
  position: absolute;
  top: 50%;
  right: 13px;
  transform: translateY(-50%);
  border: 0;
  background: transparent;
  color: var(--pl-green);
  font: 700 11px "DM Sans", sans-serif;
  cursor: pointer;
}

.pl-login__error {
  margin: 7px 0 2px;
  padding: 11px 13px;
  border: 1px solid #f2caca;
  border-radius: 8px;
  background: #fff5f5;
  color: #a52e2e;
  font-size: 12px;
  line-height: 1.5;
}

.pl-login__submit {
  height: 52px;
  margin-top: 14px;
  padding: 0 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  border: 0;
  border-radius: 9px;
  background: var(--pl-green);
  color: #fff;
  font: 700 13px "DM Sans", sans-serif;
  cursor: pointer;
  transition: background .2s, transform .2s;
}
.pl-login__submit:hover:not(:disabled) { background: var(--pl-green-dark); transform: translateY(-1px); }
.pl-login__submit:disabled { opacity: .7; cursor: wait; }
.pl-login__submit span:last-child { font-size: 19px; }

.pl-login__spinner {
  width: 15px;
  height: 15px;
  border: 2px solid rgba(255,255,255,.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: pl-spin .7s linear infinite;
}
@keyframes pl-spin { to { transform: rotate(360deg); } }

.pl-login__help {
  margin-top: 22px;
  color: var(--pl-muted);
  text-align: center;
  font-size: 11px;
  line-height: 1.7;
}
.pl-login__security {
  margin: 38px 0 0;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 7px;
  color: #9aa59e;
  font-size: 10px;
}
.pl-login__security span { color: var(--pl-green); font-size: 17px; }

@media (max-width: 850px) {
  .pl-login { grid-template-columns: 1fr; }
  .pl-login__visual { display: none; }
  .pl-login__panel { min-height: 100vh; padding: 35px 22px; }
  .pl-login__mobile-brand { display: flex; margin-bottom: 48px; }
}
@media (max-width: 420px) {
  .pl-login__panel { padding: 28px 18px; }
  .pl-login__heading h2 { font-size: 30px; }
  .pl-login__tabs button { font-size: 10px; }
  .pl-login__tab-icon { margin-right: 4px; }
}
`;

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/$/, "");

export default function Login() {
  const navigate = useNavigate();
  const [tipo, setTipo] = useState("admin");
  const [identificador, setIdentificador] = useState("");
  const [password, setPassword] = useState("");
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const cambiarTipo = (nuevoTipo) => {
    setTipo(nuevoTipo);
    setIdentificador("");
    setPassword("");
    setError("");
  };

  const iniciarSesion = async (e) => {
    e.preventDefault();
    setError("");

    const usuario = identificador.trim();
    if (!usuario || !password) {
      setError(tipo === "admin"
        ? "Ingresa tu correo y contraseña."
        : "Ingresa la matrícula y contraseña.");
      return;
    }

    setCargando(true);
    try {
      const endpoint = tipo === "admin" ? "/auth/login" : "/padres/login";
      const body = tipo === "admin"
        ? { email: usuario, password }
        : { matricula: usuario, password };

      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const resultado = await response.json().catch(() => ({}));
      if (!response.ok || resultado.success === false) {
        throw new Error(
          resultado.message ||
          resultado.msg ||
          (response.status === 401
            ? "Los datos de acceso son incorrectos."
            : "No fue posible iniciar sesión. Intenta nuevamente.")
        );
      }

      const token = resultado.token || resultado.data?.token;
      if (!token) {
        throw new Error("El servidor respondió sin un token de sesión. Verifica el controlador de autenticación.");
      }

      if (tipo === "admin") {
        // Se conserva la clave de sesión que utiliza el panel administrativo actual.
        localStorage.setItem("token", token);
        if (resultado.usuario) localStorage.setItem("usuario", JSON.stringify(resultado.usuario));
        if (resultado.data?.usuario) localStorage.setItem("usuario", JSON.stringify(resultado.data.usuario));
        navigate("/", { replace: true });
      } else {
        // Sesión independiente: no sobrescribe el token administrativo.
        localStorage.setItem("padres_token", token);
        if (resultado.alumno) localStorage.setItem("padres_alumno", JSON.stringify(resultado.alumno));
        if (resultado.data?.alumno) localStorage.setItem("padres_alumno", JSON.stringify(resultado.data.alumno));
        navigate("/padres", { replace: true });
      }
    } catch (err) {
      setError(err.message || "Ocurrió un error de conexión con el servidor.");
    } finally {
      setCargando(false);
    }
  };

  return (
    <>
      <style>{LOGIN_STYLES}</style>
      <main className="pl-login">
      <section className="pl-login__visual" aria-label="Pase de Lista">
        <div className="pl-login__brand">
          <div className="pl-login__brand-mark">PL</div>
          <span>PASE DE LISTA</span>
        </div>

        <div className="pl-login__message">
          <span className="pl-login__eyebrow">GESTIÓN ESCOLAR INTELIGENTE</span>
          <h1>La asistencia,<br />conectada contigo.</h1>
          <p>Una plataforma para mantener informada a la comunidad escolar.</p>
        </div>

        <div className="pl-login__visual-footer">
          <span>Control escolar · Asistencia · Comunicación</span>
          <span>© {new Date().getFullYear()} Pase de Lista</span>
        </div>
      </section>

      <section className="pl-login__panel">
        <div className="pl-login__form-wrap">
          <div className="pl-login__mobile-brand">
            <div className="pl-login__brand-mark">PL</div>
            <span>PASE DE LISTA</span>
          </div>

          <div className="pl-login__heading">
            <span className="pl-login__eyebrow">BIENVENIDO</span>
            <h2>Iniciar sesión</h2>
            <p>Selecciona el tipo de acceso para continuar.</p>
          </div>

          <div className="pl-login__tabs" role="tablist" aria-label="Tipo de acceso">
            <button
              type="button"
              role="tab"
              aria-selected={tipo === "admin"}
              className={tipo === "admin" ? "is-active" : ""}
              onClick={() => cambiarTipo("admin")}
            >
              <span className="pl-login__tab-icon" aria-hidden="true">▦</span>
              Administrativo
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tipo === "padres"}
              className={tipo === "padres" ? "is-active" : ""}
              onClick={() => cambiarTipo("padres")}
            >
              <span className="pl-login__tab-icon" aria-hidden="true">♡</span>
              Padres de familia
            </button>
          </div>

          <form className="pl-login__form" onSubmit={iniciarSesion}>
            <label htmlFor="pl-identificador">
              {tipo === "admin" ? "Correo electrónico" : "Matrícula del alumno"}
            </label>
            <input
              id="pl-identificador"
              type={tipo === "admin" ? "email" : "text"}
              autoComplete={tipo === "admin" ? "username" : "off"}
              placeholder={tipo === "admin" ? "nombre@escuela.edu.mx" : "Escribe la matrícula"}
              value={identificador}
              onChange={(e) => setIdentificador(e.target.value)}
              disabled={cargando}
              required
            />

            <div className="pl-login__password-label">
              <label htmlFor="pl-password">Contraseña</label>
            </div>
            <div className="pl-login__password-field">
              <input
                id="pl-password"
                type={mostrarPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Ingresa tu contraseña"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={cargando}
                required
              />
              <button
                type="button"
                className="pl-login__show-password"
                onClick={() => setMostrarPassword((actual) => !actual)}
                aria-label={mostrarPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              >
                {mostrarPassword ? "Ocultar" : "Mostrar"}
              </button>
            </div>

            {error && <div className="pl-login__error" role="alert">{error}</div>}

            <button className="pl-login__submit" type="submit" disabled={cargando}>
              {cargando ? <><span className="pl-login__spinner" /> Verificando...</> : "Ingresar"}
              {!cargando && <span aria-hidden="true">→</span>}
            </button>
          </form>

          <div className="pl-login__help">
            {tipo === "admin"
              ? "Acceso exclusivo para personal autorizado de la institución."
              : "Consulta las entradas, salidas y el historial de asistencia del estudiante."}
          </div>

          <p className="pl-login__security">
            <span aria-hidden="true">⌑</span> Conexión protegida · Acceso por permisos
          </p>
        </div>
      </section>
      </main>
    </>
  );
}
