import { useEffect, useState } from 'react';
import { EVENTO_DEMO_ACTIVO } from '../../config/modoDemo.js';
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { NAVEGACION_POR_ROL, RUTA_INICIO_POR_ROL } from '../../config/navegacion.js';
import { Badge, RolBadge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';

export function AppShell() {
  const { usuario, modoDemo, cerrarSesion } = useAuth();
  const navigate = useNavigate();
  const [demoPorRespaldo, setDemoPorRespaldo] = useState(false);
  useEffect(() => {
    const alActivar = () => setDemoPorRespaldo(true);
    window.addEventListener(EVENTO_DEMO_ACTIVO, alActivar);
    return () => window.removeEventListener(EVENTO_DEMO_ACTIVO, alActivar);
  }, []);

  if (!usuario) {
    return <Navigate to="/login" replace />;
  }

  const items = NAVEGACION_POR_ROL[usuario.rol] || [];
  const home = RUTA_INICIO_POR_ROL[usuario.rol] || '/login';

  const handleSalir = () => {
    cerrarSesion();
    navigate('/login', { replace: true });
  };

  return (
    <div className="tc-shell">
      <header className="tc-topbar">
        <NavLink to={home} className="tc-brand" aria-label="Ir al inicio de TraceCore">
          <img src="/icon.svg" alt="" width="28" height="28" />
          <span>TraceCore</span>
        </NavLink>

        <div className="tc-topbar__right">
          {(modoDemo || demoPorRespaldo) && (
            <Badge tono="warning" className="tc-demo-badge">
              Modo demostración: datos ficticios
            </Badge>
          )}
          <span className="tc-user-chip">
            <span>{usuario.nombre}</span>
          </span>
          <RolBadge rol={usuario.rol} />
          <Button
            variant="ghost"
            iconOnly
            onClick={handleSalir}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
          >
            <LogOut size={18} aria-hidden="true" />
          </Button>
        </div>
      </header>

      <div className="tc-shell__body">
        <aside className="tc-sidebar">
          <nav aria-label="Navegación principal" className="tc-stack" style={{ gap: 6 }}>
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `tc-nav-link ${isActive ? 'is-active' : ''}`}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </aside>

        <main className="tc-main">
          <div className="tc-container">
            <Outlet />
          </div>
        </main>
      </div>

      <nav className="tc-bottomnav" aria-label="Navegación móvil">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `tc-bottomnav__item ${isActive ? 'is-active' : ''}`}
            >
              <Icon size={20} aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
