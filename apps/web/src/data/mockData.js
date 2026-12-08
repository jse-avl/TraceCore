/**
 * Datos de demostración alineados con apps/api/db/seeds/001_demo.sql y docs/specs/openapi.yaml.
 * Se usan como respaldo cuando el backend aún no está disponible en local.
 */

const ahora = Date.now();
const horasAtras = (h) => new Date(ahora - h * 3600_000).toISOString();
const horasAdelante = (h) => new Date(ahora + h * 3600_000).toISOString();

/** Contraseña de los usuarios del seed. SOLO modo demostración: este módulo no entra al build de producción. */
export const DEMO_PASSWORD = 'tracecore123';

export const USUARIOS_DEMO = [
  {
    id: '00000000-0000-0000-0000-000000000001',
    nombre: 'Supervisor Demo',
    email: 'supervisor@tracecore.test',
    rol: 'supervisor',
  },
  {
    id: '00000000-0000-0000-0000-000000000002',
    nombre: 'Operador Demo',
    email: 'operador@tracecore.test',
    rol: 'operador',
  },
  {
    id: '00000000-0000-0000-0000-000000000003',
    nombre: 'Cliente Demo',
    email: 'cliente@tracecore.test',
    rol: 'cliente',
  },
];

export const PUNTOS_CONTROL_DEMO = [
  { id: '10000000-0000-0000-0000-000000000001', codigo: 'PTY-BALBOA', nombre: 'Puerto de Balboa', lat: 8.9586, lng: -79.5662, radio_m: 300, activo: true },
  { id: '10000000-0000-0000-0000-000000000002', codigo: 'PTY-PACIFICO', nombre: 'Centro de distribución Panamá Pacífico', lat: 8.974, lng: -79.615, radio_m: 250, activo: true },
  { id: '10000000-0000-0000-0000-000000000003', codigo: 'PTY-ADUANA-TOC', nombre: 'Aduana Tocumen', lat: 9.0714, lng: -79.3835, radio_m: 250, activo: true },
  { id: '10000000-0000-0000-0000-000000000004', codigo: 'COL-CRISTOBAL', nombre: 'Puerto de Colón (Cristóbal)', lat: 9.3547, lng: -79.9087, radio_m: 300, activo: true },
  { id: '10000000-0000-0000-0000-000000000005', codigo: 'COL-FZ', nombre: 'Zona Libre de Colón', lat: 9.355, lng: -79.896, radio_m: 250, activo: true },
  { id: '10000000-0000-0000-0000-000000000006', codigo: 'DAV-HUB', nombre: 'Centro logístico David', lat: 8.4273, lng: -82.4308, radio_m: 250, activo: true },
  { id: '10000000-0000-0000-0000-000000000007', codigo: 'CHI-HUB', nombre: 'Punto de entrega Santiago', lat: 8.1, lng: -80.9833, radio_m: 250, activo: true },
  { id: '10000000-0000-0000-0000-000000000008', codigo: 'PTY-ENTREGA', nombre: 'Entrega Ciudad de Panamá', lat: 8.9824, lng: -79.5199, radio_m: 200, activo: true },
];

export const RUTAS_DEMO = [
  {
    id: '20000000-0000-0000-0000-000000000001',
    nombre: 'Colón → Ciudad de Panamá (contenedor)',
    internacional: true,
    puntos: [
      '10000000-0000-0000-0000-000000000004',
      '10000000-0000-0000-0000-000000000005',
      '10000000-0000-0000-0000-000000000002',
      '10000000-0000-0000-0000-000000000008',
    ],
  },
  {
    id: '20000000-0000-0000-0000-000000000002',
    nombre: 'Balboa → Aduana Tocumen → Entrega',
    internacional: true,
    puntos: [
      '10000000-0000-0000-0000-000000000001',
      '10000000-0000-0000-0000-000000000003',
      '10000000-0000-0000-0000-000000000008',
    ],
  },
  {
    id: '20000000-0000-0000-0000-000000000003',
    nombre: 'Ciudad de Panamá → Santiago → David (nacional)',
    internacional: false,
    puntos: [
      '10000000-0000-0000-0000-000000000002',
      '10000000-0000-0000-0000-000000000007',
      '10000000-0000-0000-0000-000000000006',
    ],
  },
];

export const ENVIOS_DEMO = [
  {
    id: '30000000-0000-0000-0000-000000000001',
    codigo: 'TC-0001',
    cliente_id: '00000000-0000-0000-0000-000000000003',
    ruta_id: '20000000-0000-0000-0000-000000000001',
    ruta_nombre: 'Colón → Ciudad de Panamá (contenedor)',
    internacional: true,
    estado: 'EN_TRANSITO',
    eta: horasAdelante(6),
  },
  {
    id: '30000000-0000-0000-0000-000000000002',
    codigo: 'TC-0002',
    cliente_id: '00000000-0000-0000-0000-000000000003',
    ruta_id: '20000000-0000-0000-0000-000000000002',
    ruta_nombre: 'Balboa → Aduana Tocumen → Entrega',
    internacional: true,
    estado: 'CREADO',
    eta: horasAdelante(24),
  },
  {
    id: '30000000-0000-0000-0000-000000000003',
    codigo: 'TC-0003',
    cliente_id: '00000000-0000-0000-0000-000000000003',
    ruta_id: '20000000-0000-0000-0000-000000000003',
    ruta_nombre: 'Ciudad de Panamá → Santiago → David (nacional)',
    internacional: false,
    estado: 'ENTREGADO',
    eta: horasAtras(2),
  },
];

export const EVENTOS_DEMO = {
  'TC-0001': [
    {
      id: '40000000-0000-0000-0000-000000000001',
      estado: 'RECOLECTADO',
      punto_control_id: '10000000-0000-0000-0000-000000000004',
      punto_control_nombre: 'Puerto de Colón (Cristóbal)',
      ubicacion: { lat: 9.3548, lng: -79.9086, precision_m: 8 },
      registrado_en: horasAtras(5),
    },
    {
      id: '40000000-0000-0000-0000-000000000002',
      estado: 'EN_TRANSITO',
      punto_control_id: '10000000-0000-0000-0000-000000000005',
      punto_control_nombre: 'Zona Libre de Colón',
      ubicacion: { lat: 9.3551, lng: -79.8961, precision_m: 10 },
      registrado_en: horasAtras(4),
    },
  ],
  'TC-0002': [],
  'TC-0003': [
    {
      id: '40000000-0000-0000-0000-000000000003',
      estado: 'RECOLECTADO',
      punto_control_id: '10000000-0000-0000-0000-000000000002',
      punto_control_nombre: 'Centro de distribución Panamá Pacífico',
      ubicacion: { lat: 8.9741, lng: -79.615, precision_m: 9 },
      registrado_en: horasAtras(30),
    },
    {
      id: '40000000-0000-0000-0000-000000000004',
      estado: 'EN_TRANSITO',
      punto_control_id: '10000000-0000-0000-0000-000000000007',
      punto_control_nombre: 'Punto de entrega Santiago',
      ubicacion: { lat: 8.1001, lng: -80.9832, precision_m: 12 },
      registrado_en: horasAtras(20),
    },
    {
      id: '40000000-0000-0000-0000-000000000005',
      estado: 'EN_DISTRIBUCION',
      punto_control_id: '10000000-0000-0000-0000-000000000006',
      punto_control_nombre: 'Centro logístico David',
      ubicacion: { lat: 8.4274, lng: -82.4307, precision_m: 7 },
      registrado_en: horasAtras(8),
    },
    {
      id: '40000000-0000-0000-0000-000000000006',
      estado: 'ENTREGADO',
      punto_control_id: '10000000-0000-0000-0000-000000000006',
      punto_control_nombre: 'Centro logístico David',
      ubicacion: { lat: 8.4274, lng: -82.4307, precision_m: 7 },
      registrado_en: horasAtras(2),
    },
  ],
};

export const ALERTAS_DEMO = [
  {
    id: '50000000-0000-0000-0000-000000000001',
    envio_id: '30000000-0000-0000-0000-000000000001',
    envio_codigo: 'TC-0001',
    tipo: 'RETRASO',
    severidad: 'media',
    regla: 'BR-06',
    mensaje: 'El tramo Zona Libre → Panamá Pacífico supera el tiempo estimado × 1,5.',
    estado: 'abierta',
    creada_en: horasAtras(2),
  },
];

/** Crea un JWT unsigned legible por el cliente para el modo demo local. */
export function crearTokenDemo(usuario) {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({
      sub: usuario.id,
      rol: usuario.rol,
      nombre: usuario.nombre,
      email: usuario.email,
      exp: Math.floor(Date.now() / 1000) + 8 * 3600,
    }),
  );
  return `${header}.${payload}.demo`;
}
