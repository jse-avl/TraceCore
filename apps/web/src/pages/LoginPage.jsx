import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ShieldCheck, Truck, UserCheck, PackageSearch } from 'lucide-react';
import { loginSchema } from '@tracecore/shared';
import { useAuth } from '../context/AuthContext.jsx';
import { RUTA_INICIO_POR_ROL } from '../config/navegacion.js';
import { USUARIOS_DEMO } from '../data/mockData.js';
import { demoPermitido } from '../config/modoDemo.js';
import { AlertBanner } from '../components/ui/AlertBanner.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { Input } from '../components/ui/Input.jsx';

const ICONOS_ROL = {
  operador: Truck,
  cliente: PackageSearch,
  supervisor: ShieldCheck,
};

export function LoginPage() {
  const { autenticado, usuario, iniciarSesion } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(false);

  if (autenticado && usuario) {
    return <Navigate to={RUTA_INICIO_POR_ROL[usuario.rol] || '/login'} replace />;
  }

  const ejecutarLogin = async (emailVal, passVal) => {
    setError('');
    const validacion = loginSchema.safeParse({ email: emailVal.trim(), password: passVal });
    if (!validacion.success) {
      setError('Ingresa un correo válido y una contraseña de al menos 8 caracteres.');
      return;
    }

    setCargando(true);
    try {
      const user = await iniciarSesion(validacion.data.email, validacion.data.password);
      navigate(RUTA_INICIO_POR_ROL[user.rol] || '/', { replace: true });
    } catch (err) {
      setError(err.message || 'No se pudo iniciar sesión.');
    } finally {
      setCargando(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    ejecutarLogin(email, password);
  };

  const handleAccesoDemo = (demoUser) => {
    setEmail(demoUser.email);
    setPassword('tracecore123');
    ejecutarLogin(demoUser.email, 'tracecore123');
  };

  return (
    <main className="tc-auth-page">
      <div className="tc-auth-wrap">
        <div style={{ textAlign: 'center', marginBottom: 4 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            <img src="/icon.svg" alt="" width="36" height="36" />
            <h1 className="tc-page-title" style={{ fontSize: '1.75rem' }}>
              TraceCore
            </h1>
          </div>
          <p className="tc-page-subtitle">Trazabilidad logística en tiempo real</p>
        </div>

        <Card title="Iniciar sesión">
          <form onSubmit={handleSubmit} className="tc-stack" noValidate>
            {error && (
              <AlertBanner tono="danger" title="Acceso no concedido">
                {error}
              </AlertBanner>
            )}

            <Input
              label="Correo electrónico"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="nombre@tracecore.test"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <Input
              label="Contraseña"
              type="password"
              name="password"
              autoComplete="current-password"
              placeholder="Mínimo 8 caracteres"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <Button type="submit" block loading={cargando}>
              <UserCheck size={18} aria-hidden="true" />
              <span>Entrar</span>
            </Button>
          </form>
        </Card>

        {demoPermitido() && (
        <Card title="Acceso rápido de demostración (solo desarrollo)" compact>
          <p style={{ margin: '0 0 10px', fontSize: '0.84rem', color: 'var(--tc-text-muted)' }}>
            Selecciona un perfil del seed de Panamá para probar la interfaz por rol:
          </p>
          <div className="tc-demo-grid">
            {USUARIOS_DEMO.map((u) => {
              const Icon = ICONOS_ROL[u.rol] || UserCheck;
              return (
                <Button
                  key={u.id}
                  variant="secondary"
                  onClick={() => handleAccesoDemo(u)}
                  disabled={cargando}
                  style={{ flexDirection: 'column', gap: 4, padding: '10px 6px', fontSize: '0.82rem' }}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span style={{ textTransform: 'capitalize' }}>{u.rol}</span>
                </Button>
              );
            })}
          </div>
        </Card>
        )}
      </div>
    </main>
  );
}
