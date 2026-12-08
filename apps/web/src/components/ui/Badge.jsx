const ESTADO_CONFIG = {
  CREADO: { etiqueta: 'Creado', tono: 'slate' },
  RECOLECTADO: { etiqueta: 'Recolectado', tono: 'indigo' },
  EN_TRANSITO: { etiqueta: 'En tránsito', tono: 'info' },
  EN_ADUANA: { etiqueta: 'En aduana', tono: 'warning' },
  EN_DISTRIBUCION: { etiqueta: 'En distribución', tono: 'cyan' },
  ENTREGADO: { etiqueta: 'Entregado', tono: 'success' },
};

const SEVERIDAD_CONFIG = {
  baja: { etiqueta: 'Baja', tono: 'slate' },
  media: { etiqueta: 'Media', tono: 'warning' },
  alta: { etiqueta: 'Alta', tono: 'danger' },
};

const ALERTA_TIPO_CONFIG = {
  RETRASO: { etiqueta: 'Retraso', tono: 'warning' },
  DESVIO: { etiqueta: 'Desvío', tono: 'danger' },
  INCONSISTENCIA: { etiqueta: 'Inconsistencia', tono: 'danger' },
};

const ROL_CONFIG = {
  operador: { etiqueta: 'Operador', tono: 'indigo' },
  cliente: { etiqueta: 'Cliente', tono: 'info' },
  supervisor: { etiqueta: 'Supervisor', tono: 'success' },
};

export function Badge({ tono = 'slate', className = '', children }) {
  return <span className={`tc-badge tc-badge--${tono} ${className}`.trim()}>{children}</span>;
}

export function EstadoBadge({ estado }) {
  const cfg = ESTADO_CONFIG[estado] ?? { etiqueta: estado || 'Desconocido', tono: 'slate' };
  return <Badge tono={cfg.tono}>{cfg.etiqueta}</Badge>;
}

export function SeveridadBadge({ severidad }) {
  const cfg = SEVERIDAD_CONFIG[severidad] ?? { etiqueta: severidad || 'Media', tono: 'slate' };
  return <Badge tono={cfg.tono}>{cfg.etiqueta}</Badge>;
}

export function TipoAlertaBadge({ tipo }) {
  const cfg = ALERTA_TIPO_CONFIG[tipo] ?? { etiqueta: tipo || 'Alerta', tono: 'warning' };
  return <Badge tono={cfg.tono}>{cfg.etiqueta}</Badge>;
}

export function RolBadge({ rol }) {
  const cfg = ROL_CONFIG[rol] ?? { etiqueta: rol, tono: 'slate' };
  return <Badge tono={cfg.tono}>{cfg.etiqueta}</Badge>;
}
