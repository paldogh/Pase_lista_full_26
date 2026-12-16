import { useState } from "react";
import { useNavigate } from "react-router-dom";

const LOGIN_STYLES = String.raw`
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@500;600;700;800&display=swap');
.pl-login{min-height:100vh;display:grid;grid-template-columns:1fr 1fr;background:#fff;color:#14251f;font-family:"DM Sans",sans-serif}
.pl-login *{box-sizing:border-box}
.pl-login__visual{min-height:100vh;padding:42px clamp(28px,5vw,76px) 30px;display:flex;flex-direction:column;justify-content:space-between;color:#fff;background:radial-gradient(ellipse at 18% 82%,rgba(70,145,105,.32),transparent 42%),linear-gradient(145deg,#072219,#11533a);position:relative;overflow:hidden}
.pl-login__brand,.pl-login__mobile-brand{display:flex;align-items:center;gap:12px;font:800 13px "Manrope",sans-serif;letter-spacing:.15em}
.pl-login__brand-mark{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;color:#164d38;background:#d7f1e1;font:800 14px "Manrope",sans-serif}
.pl-login__message{max-width:540px;margin:40px 0 70px;position:relative;z-index:1}
.pl-login__eyebrow{color:#27845a;font-size:10px;font-weight:700;letter-spacing:.19em}
.pl-login__visual .pl-login__eyebrow{color:#79c49c}
.pl-login__message h1{margin:20px 0 18px;font:700 clamp(40px,5vw,66px)/1.08 "Manrope",sans-serif;letter-spacing:-.055em}
.pl-login__message p{max-width:390px;color:rgba(255,255,255,.72);font-size:15px;line-height:1.8}
.pl-login__visual-footer{display:flex;justify-content:space-between;gap:16px;color:rgba(255,255,255,.55);font-size:10px}
.pl-login__panel{min-height:100vh;display:grid;place-items:center;padding:44px 26px}
.pl-login__form-wrap{width:min(100%,430px)}
.pl-login__mobile-brand{display:none;color:#14251f;margin-bottom:42px}
.pl-login__heading{margin-bottom:30px}
.pl-login__heading h2{margin:10px 0 8px;font:700 34px "Manrope",sans-serif;letter-spacing:-.045em}
.pl-login__heading p{margin:0;color:#75817b;font-size:14px;line-height:1.6}
.pl-login__form{display:flex;flex-direction:column;gap:11px}
.pl-login__form label{margin-top:5px;color:#34443b;font-size:12px;font-weight:700}
.pl-login__form input{width:100%;height:52px;padding:0 15px;border:1px solid #e5ebe7;border-radius:9px;outline:none;background:#fff;color:#14251f;font:14px "DM Sans",sans-serif}
.pl-login__form input:focus{border-color:#5b9a7a;box-shadow:0 0 0 3px rgba(35,126,83,.1)}
.pl-login__password-field{position:relative}
.pl-login__password-field input{padding-right:84px}
.pl-login__show-password{position:absolute;top:50%;right:13px;transform:translateY(-50%);border:0;background:transparent;color:#176b4b;font:700 11px "DM Sans",sans-serif;cursor:pointer}
.pl-login__hint{margin:4px 0 0;color:#75817b;font-size:11px;line-height:1.6}
.pl-login__error{margin:7px 0 2px;padding:11px 13px;border:1px solid #f2caca;border-radius:8px;background:#fff5f5;color:#a52e2e;font-size:12px;line-height:1.5}
.pl-login__submit{height:52px;margin-top:12px;padding:0 18px;display:flex;align-items:center;justify-content:center;gap:12px;border:0;border-radius:9px;background:#176b4b;color:#fff;font:700 13px "DM Sans",sans-serif;cursor:pointer}
.pl-login__submit:hover:not(:disabled){background:#10563b}
.pl-login__submit:disabled{opacity:.7;cursor:wait}
.pl-login__spinner{width:15px;height:15px;border:2px solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;animation:pl-spin .7s linear infinite}
@keyframes pl-spin{to{transform:rotate(360deg)}}
.pl-login__help{margin-top:22px;color:#75817b;text-align:center;font-size:11px;line-height:1.7}
.pl-login__security{margin:36px 0 0;display:flex;justify-content:center;align-items:center;gap:7px;color:#9aa59e;font-size:10px}
@media(max-width:850px){.pl-login{grid-template-columns:1fr}.pl-login__visual{display:none}.pl-login__panel{min-height:100vh;padding:32px 22px}.pl-login__mobile-brand{display:flex;margin-bottom:45px}}
@media(max-width:420px){.pl-login__panel{padding:26px 18px}.pl-login__heading h2{font-size:30px}}
`;

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/$/, "");

export default function Login() {
  const navigate = useNavigate();
  const [identificador, setIdentificador] = useState("");
  const [password, setPassword] = useState("");
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const iniciarSesion = async (e) => {
    e.preventDefault();
    setError("");
    const valor = identificador.trim();

    if (!valor || !password) {
      setError("Ingresa tu correo electrónico o matrícula y tu contraseña.");
      return;
    }

    // Correo = administrativo. Matrícula = portal de padres.
    const esCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);
    const endpoint = esCorreo ? "/auth/login" : "/padres/login";
    const body = esCorreo
      ? { email: valor, password }
      : { matricula: valor, password };

    setCargando(true);
    try {
      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const resultado = await response.json().catch(() => ({}));

      if (!response.ok || resultado.success === false) {
        throw new Error(resultado.message || resultado.msg ||
          (response.status === 401 ? "Correo/matrícula o contraseña incorrectos." :
            "No fue posible iniciar sesión. Intenta nuevamente."));
      }

      const token = resultado.token || resultado.data?.token;
      if (!token) throw new Error("El servidor no devolvió el token de sesión. Revisa el controlador.");

      if (esCorreo) {
        localStorage.setItem("token", token);
        const usuario = resultado.usuario || resultado.data?.usuario;
        if (usuario) localStorage.setItem("usuario", JSON.stringify(usuario));
        navigate("/dashboard", { replace: true });
      } else {
        localStorage.setItem("padres_token", token);
        const alumno = resultado.alumno || resultado.data?.alumno;
        if (alumno) localStorage.setItem("padres_alumno", JSON.stringify(alumno));
        navigate("/padres", { replace: true });
      }
    } catch (err) {
      setError(err.message || "No se pudo conectar con el servidor.");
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
            <p>Una plataforma para mantener informada a toda la comunidad escolar.</p>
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
              <p>Ingresa con tu correo institucional o con la matrícula del alumno.</p>
            </div>

            <form className="pl-login__form" onSubmit={iniciarSesion}>
              <label htmlFor="pl-identificador">Correo electrónico o matrícula</label>
              <input
                id="pl-identificador"
                type="text"
                autoComplete="username"
                placeholder="correo@escuela.edu.mx o matrícula"
                value={identificador}
                onChange={(e) => setIdentificador(e.target.value)}
                disabled={cargando}
                required
              />

              <label htmlFor="pl-password">Contraseña</label>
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
                >
                  {mostrarPassword ? "Ocultar" : "Mostrar"}
                </button>
              </div>

              <p className="pl-login__hint">
                Personal administrativo: utiliza tu correo institucional. Padres de familia: utiliza la matrícula del alumno.
              </p>
              {error && <div className="pl-login__error" role="alert">{error}</div>}

              <button className="pl-login__submit" type="submit" disabled={cargando}>
                {cargando ? <><span className="pl-login__spinner" /> Verificando...</> : <>Ingresar <span>→</span></>}
              </button>
            </form>
            <div className="pl-login__help">El sistema identificará automáticamente el tipo de acceso.</div>
            <p className="pl-login__security">⌑ Conexión protegida · Acceso por permisos</p>
          </div>
        </section>
      </main>
    </>
  );
}
