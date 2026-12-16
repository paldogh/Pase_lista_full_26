import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/$/, "");

const STYLES = String.raw`
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@500;600;700;800&display=swap');
.plp{min-height:100vh;background:#f5f8f6;color:#173126;font-family:"DM Sans",sans-serif;padding:clamp(18px,4vw,42px)}
.plp *{box-sizing:border-box}
.plp__wrap{max-width:1100px;margin:0 auto}
.plp__top{display:flex;align-items:center;justify-content:space-between;gap:18px;margin-bottom:28px}
.plp__brand{display:flex;align-items:center;gap:12px;font:800 13px "Manrope",sans-serif;letter-spacing:.12em}
.plp__mark{width:40px;height:40px;border-radius:12px;background:#d7f1e1;color:#14563b;display:grid;place-items:center}
.plp__logout{border:1px solid #dce6df;background:#fff;color:#355346;padding:10px 15px;border-radius:9px;font-weight:700;cursor:pointer}
.plp__eyebrow{font-size:10px;letter-spacing:.16em;color:#27845a;font-weight:800}
.plp h1{font:800 clamp(26px,4vw,36px) "Manrope",sans-serif;letter-spacing:-.04em;margin:9px 0 5px}
.plp__muted{color:#718078;font-size:13px;line-height:1.6}
.plp__student{background:#fff;border:1px solid #e5ece7;border-radius:16px;padding:22px;margin:24px 0;display:flex;justify-content:space-between;align-items:center;gap:16px;box-shadow:0 5px 22px rgba(18,55,36,.035)}
.plp__student-name{font:700 19px "Manrope",sans-serif;margin-bottom:5px}
.plp__tag{background:#edf6f0;color:#216544;border-radius:30px;padding:7px 11px;font-size:11px;font-weight:700;white-space:nowrap}
.plp__grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin:18px 0}
.plp__card{background:#fff;border:1px solid #e5ece7;border-radius:15px;padding:19px;min-height:132px;box-shadow:0 5px 22px rgba(18,55,36,.035)}
.plp__card-label{color:#75847b;font-size:12px;font-weight:600}
.plp__number{font:800 34px "Manrope",sans-serif;margin:13px 0 3px;letter-spacing:-.04em}
.plp__card--green .plp__number{color:#19734c}
.plp__card--red .plp__number{color:#c34c4c}
.plp__card--amber .plp__number{color:#a66b16}
.plp__section{background:#fff;border:1px solid #e5ece7;border-radius:16px;padding:22px;margin-top:18px}
.plp__section-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}
.plp__section h2{font:700 17px "Manrope",sans-serif;margin:0}
.plp__progress{height:10px;border-radius:20px;background:#edf1ee;overflow:hidden;margin:13px 0 8px}
.plp__progress span{height:100%;display:block;background:#218456;border-radius:20px;transition:width .3s}
.plp__recent{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
.plp__day{border:1px solid #e7ede9;border-radius:11px;padding:12px}
.plp__day-date{font-size:11px;color:#7b8981;margin-bottom:9px}
.plp__status{display:inline-flex;padding:5px 8px;border-radius:20px;font-size:10px;font-weight:800;background:#edf6f0;color:#216544}
.plp__status--bad{background:#fff0f0;color:#b33e3e}
.plp__status--warn{background:#fff6e8;color:#9b681a}
.plp__status--neutral{background:#f0f2f1;color:#68766e}
.plp__times{font-size:11px;color:#718078;line-height:1.7;margin-top:8px}
.plp__notice{margin-top:16px;color:#7c8982;font-size:11px;line-height:1.6}
.plp__error,.plp__loading{background:#fff;border:1px solid #e5ece7;border-radius:14px;padding:22px;color:#52645a}
.plp__error{border-color:#f1cccc;background:#fff7f7;color:#a23c3c}
@media(max-width:760px){.plp__grid{grid-template-columns:repeat(2,minmax(0,1fr))}.plp__recent{grid-template-columns:repeat(2,minmax(0,1fr))}.plp__student{align-items:flex-start;flex-direction:column}}
@media(max-width:420px){.plp{padding:16px}.plp__grid{gap:9px}.plp__card{padding:14px;min-height:115px}.plp__number{font-size:29px}.plp__section{padding:16px}}
`;

function fechaBonita(value) {
  if (!value) return "—";
  // Evita desplazamientos de día al interpretar fecha YYYY-MM-DD.
  const [y, m, d] = String(value).slice(0, 10).split("-");
  return new Date(Number(y), Number(m) - 1, Number(d)).toLocaleDateString("es-MX", {
    day: "2-digit", month: "short", year: "numeric"
  });
}
function horaBonita(value) {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" });
}
function etiquetaEstado(estado) {
  if (estado === "FALTA") return ["Falta", "plp__status--bad"];
  if (estado === "JUSTIFICADA") return ["Justificada", "plp__status--neutral"];
  if (estado === "RETARDO") return ["Retardo", "plp__status--warn"];
  return ["Asistencia", "plp__status"];
}

export default function Padres() {
  const navigate = useNavigate();
  const [alumno, setAlumno] = useState(null);
  const [resumen, setResumen] = useState(null);
  const [recientes, setRecientes] = useState([]);
  const [periodo, setPeriodo] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cerrarSesion = useCallback(() => {
    localStorage.removeItem("padres_token");
    localStorage.removeItem("padres_alumno");
    navigate("/", { replace: true });
  }, [navigate]);

  useEffect(() => {
    const token = localStorage.getItem("padres_token");
    if (!token) {
      navigate("/", { replace: true });
      return;
    }

    const headers = { Authorization: `Bearer ${token}` };
    const cargar = async () => {
      setCargando(true);
      setError("");
      try {
        const [perfilRes, resumenRes] = await Promise.all([
          fetch(`${API_URL}/padres/perfil`, { headers }),
          fetch(`${API_URL}/padres/resumen`, { headers })
        ]);

        const perfilData = await perfilRes.json().catch(() => ({}));
        const resumenData = await resumenRes.json().catch(() => ({}));

        if (perfilRes.status === 401 || perfilRes.status === 403 ||
            resumenRes.status === 401 || resumenRes.status === 403) {
          cerrarSesion();
          return;
        }
        if (!perfilRes.ok || !perfilData.success) {
          throw new Error(perfilData.message || "No fue posible consultar los datos del alumno.");
        }
        if (!resumenRes.ok || !resumenData.success) {
          throw new Error(resumenData.message || "No fue posible consultar el resumen de asistencia.");
        }

        setAlumno(perfilData.alumno);
        setResumen(resumenData.resumen);
        setRecientes(resumenData.recientes || []);
        setPeriodo(resumenData.periodo || null);
      } catch (err) {
        setError(err.message || "Error de conexión con el servidor.");
      } finally {
        setCargando(false);
      }
    };
    cargar();
  }, [navigate, cerrarSesion]);

  const nombre = alumno?.nombre || "Alumno";
  const grupo = alumno?.grupo?.nombre || "Grupo no disponible";
  const porcentaje = Number(resumen?.porcentaje || 0);

  return (
    <>
      <style>{STYLES}</style>
      <main className="plp">
        <div className="plp__wrap">
          <header className="plp__top">
            <div className="plp__brand">
              <div className="plp__mark">PL</div>
              <span>PASE DE LISTA</span>
            </div>
            <button className="plp__logout" onClick={cerrarSesion}>Cerrar sesión</button>
          </header>

          <div>
            <div className="plp__eyebrow">PORTAL FAMILIAR</div>
            <h1>Resumen de asistencia</h1>
            <p className="plp__muted">Consulta el registro de asistencia de tu hijo.</p>
          </div>

          {cargando && <div className="plp__loading">Cargando información del alumno...</div>}
          {!cargando && error && (
            <div className="plp__error">
              <strong>No fue posible cargar el portal.</strong>
              <p>{error}</p>
              <button className="plp__logout" onClick={() => window.location.reload()}>Reintentar</button>
            </div>
          )}

          {!cargando && !error && alumno && resumen && (
            <>
              <section className="plp__student">
                <div>
                  <div className="plp__student-name">{nombre}</div>
                  <div className="plp__muted">Matrícula: {alumno.matricula}</div>
                  <div className="plp__muted">{grupo}{alumno.grupo?.turno ? ` · Turno ${alumno.grupo.turno}` : ""}</div>
                </div>
                <span className="plp__tag">Información de este alumno</span>
              </section>

              <div className="plp__eyebrow">
                PERIODO {periodo?.desde ? `${fechaBonita(periodo.desde)} — ${fechaBonita(periodo.hasta)}` : "ACTUAL"}
              </div>

              <section className="plp__grid" aria-label="Indicadores de asistencia">
                <article className="plp__card plp__card--green">
                  <div className="plp__card-label">Asistencias</div>
                  <div className="plp__number">{resumen.asistencias ?? 0}</div>
                  <div className="plp__muted">Días con entrada registrada</div>
                </article>
                <article className="plp__card plp__card--red">
                  <div className="plp__card-label">Faltas</div>
                  <div className="plp__number">{resumen.faltas ?? 0}</div>
                  <div className="plp__muted">Faltas capturadas en el sistema</div>
                </article>
                <article className="plp__card plp__card--amber">
                  <div className="plp__card-label">Retardos</div>
                  <div className="plp__number">{resumen.retardos ?? 0}</div>
                  <div className="plp__muted">Registros con retardo</div>
                </article>
                <article className="plp__card">
                  <div className="plp__card-label">Justificadas</div>
                  <div className="plp__number">{resumen.justificadas ?? 0}</div>
                  <div className="plp__muted">Faltas justificadas</div>
                </article>
              </section>

              <section className="plp__section">
                <div className="plp__section-head">
                  <h2>Porcentaje de asistencia</h2>
                  <strong>{porcentaje}%</strong>
                </div>
                <div className="plp__progress">
                  <span style={{ width: `${Math.max(0, Math.min(100, porcentaje))}%` }} />
                </div>
                <p className="plp__muted">
                  Calculado con los días que tienen un estado registrado en el sistema durante el periodo.
                </p>
              </section>

              <section className="plp__section">
                <div className="plp__section-head">
                  <h2>Registros recientes</h2>
                  <span className="plp__muted">Últimos días registrados</span>
                </div>
                {recientes.length === 0 ? (
                  <p className="plp__muted">Aún no hay registros de asistencia para este periodo.</p>
                ) : (
                  <div className="plp__recent">
                    {recientes.map((dia) => {
                      const [label, clase] = etiquetaEstado(dia.estado);
                      return (
                        <article className="plp__day" key={dia.fecha}>
                          <div className="plp__day-date">{fechaBonita(dia.fecha)}</div>
                          <span className={clase}>{label}</span>
                          <div className="plp__times">
                            Entrada: {horaBonita(dia.entrada)}<br />
                            Salida: {horaBonita(dia.salida)}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
                <p className="plp__notice">
                  Las faltas mostradas son únicamente las registradas explícitamente como FALTA. Un día sin registro no se clasifica automáticamente como falta.
                </p>
              </section>
            </>
          )}
        </div>
      </main>
    </>
  );
}
