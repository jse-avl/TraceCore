import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { RUTA_INICIO_POR_ROL } from '../config/navegacion.js';
import './landing.css';

const USUARIOS = [
  {
    titulo: 'Operador',
    texto: 'Escanea el QR del envío, registra el estado y su ubicación GPS en segundos, incluso sin conexión.',
  },
  {
    titulo: 'Cliente',
    texto: 'Sigue su mercancía en un mapa y una línea de tiempo en vivo, de origen a entrega.',
  },
  {
    titulo: 'Supervisor',
    texto: 'Vigila demoras, alertas y entregas a tiempo en un dashboard y descarga informes.',
  },
];

const FUNCIONES = [
  ['Escaneo QR + GPS', 'Cada evento queda registrado con su código QR y la posición real del operador.'],
  ['Mapa y línea de tiempo en vivo', 'El cliente ve el avance del envío al instante, sin recargar la página.'],
  ['Alertas', 'Avisos por retraso, desvío o inconsistencia en el flujo del envío.'],
  ['Dashboards e informes', 'Indicadores para el supervisor e informes descargables en PDF y Excel.'],
];

export function LandingPage() {
  const { autenticado, usuario } = useAuth();
  const sesion = autenticado && usuario;
  const destino = sesion ? RUTA_INICIO_POR_ROL[usuario.rol] || '/login' : '/login';
  const etiqueta = sesion ? 'Ir a mi panel' : 'Iniciar sesión';

  return (
    <div className="landing">
      <header className="landing__hero">
        <p className="landing__marca">TraceCore</p>
        <h1>La mercancía, visible de origen a entrega</h1>
        <p className="landing__lead">
          Trazabilidad de mercancías con registro por QR y GPS, seguimiento en vivo y alertas.
        </p>
        <Link to={destino} className="tc-btn tc-btn--primary landing__cta">
          {etiqueta}
        </Link>
      </header>

      <main>
        <section className="landing__seccion" aria-labelledby="problema">
          <h2 id="problema">El problema</h2>
          <p>
            Una vez que la mercancía sale del almacén, nadie sabe con certeza dónde está ni en qué estado.
            Los registros en papel se pierden, los retrasos se descubren tarde y los clientes llaman para preguntar.
            TraceCore deja un historial verificable de cada paso.
          </p>
        </section>

        <section className="landing__seccion" aria-labelledby="usuarios">
          <h2 id="usuarios">Para quién es</h2>
          <ul className="landing__grid">
            {USUARIOS.map((u) => (
              <li key={u.titulo} className="landing__tarjeta">
                <h3>{u.titulo}</h3>
                <p>{u.texto}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="landing__seccion" aria-labelledby="funciones">
          <h2 id="funciones">Funciones clave</h2>
          <ul className="landing__grid landing__grid--4">
            {FUNCIONES.map(([t, d]) => (
              <li key={t} className="landing__tarjeta">
                <h3>{t}</h3>
                <p>{d}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="landing__seccion" aria-labelledby="capturas">
          <h2 id="capturas">La aplicación</h2>
          <div className="landing__capturas">
            <figure>
              <img
                src="/landing-cliente.jpg"
                width="1280"
                height="821"
                loading="lazy"
                alt="Detalle de un envío en el portal del cliente, con mapa y línea de tiempo"
              />
              <figcaption>Portal del cliente: mapa y línea de tiempo</figcaption>
            </figure>
            <figure>
              <img
                src="/landing-supervisor.png"
                loading="lazy"
                alt="Dashboard del supervisor con indicadores y gráficas de demoras y entregas a tiempo"
              />
              <figcaption>Panel del supervisor: dashboard</figcaption>
            </figure>
          </div>
        </section>
      </main>

      <footer className="landing__pie">
        <p>Proyecto final Tópicos Especiales II · UTP</p>
        <p>
          <a href="https://github.com/jse-avl/TraceCore" rel="noopener noreferrer">
            Repositorio en GitHub
          </a>
        </p>
      </footer>
    </div>
  );
}
