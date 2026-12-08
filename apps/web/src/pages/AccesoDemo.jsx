import { ShieldCheck, Truck, UserCheck, PackageSearch } from 'lucide-react';
import { Button } from '../components/ui/Button.jsx';
import { Card } from '../components/ui/Card.jsx';
import { DEMO_PASSWORD, USUARIOS_DEMO } from '../data/mockData.js';

const ICONOS_ROL = { operador: Truck, cliente: PackageSearch, supervisor: ShieldCheck };

/** Acceso rápido de demostración. Solo se compila fuera de producción (ver `__DEMO_BUILD__`). */
export default function AccesoDemo({ cargando, onEntrar }) {
  return (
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
              onClick={() => onEntrar(u, DEMO_PASSWORD)}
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
  );
}
