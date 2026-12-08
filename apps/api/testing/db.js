import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import pg from 'pg';

const RAIZ = new URL('../db/', import.meta.url);
const ADMIN_URL = process.env.TEST_DATABASE_URL ?? 'postgres://tracecore:tracecore@localhost:5432/postgres';

/**
 * Crea una base de datos PostGIS aislada (migración + seed) para un archivo de pruebas.
 * Devuelve `null` si no hay PostgreSQL disponible y no estamos en CI (las pruebas se omiten).
 */
export async function crearBaseDePrueba({ seed = true } = {}) {
  const admin = new pg.Client({ connectionString: ADMIN_URL });
  try {
    await admin.connect();
  } catch (err) {
    if (process.env.CI) throw err;
    return null;
  }
  const nombre = `tc_test_${randomBytes(5).toString('hex')}`;
  await admin.query(`CREATE DATABASE ${nombre}`);
  const url = new URL(ADMIN_URL);
  url.pathname = `/${nombre}`;
  const pool = new pg.Pool({ connectionString: url.toString(), max: 10 });
  pool.on('error', () => {}); // conexiones inactivas cortadas al borrar la BD de prueba
  await pool.query(readFileSync(new URL('migrations/001_init.sql', RAIZ), 'utf8'));
  if (seed) await pool.query(readFileSync(new URL('seeds/001_demo.sql', RAIZ), 'utf8'));
  return {
    pool,
    async cerrar() {
      await pool.end();
      await admin.query(`DROP DATABASE ${nombre} WITH (FORCE)`);
      await admin.end();
    },
  };
}

/** Arranca la app en un puerto libre y devuelve una función `peticion` con fetch. */
export async function arrancar(app) {
  const server = await new Promise((r) => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}/api/v1`;
  async function peticion(metodo, ruta, { token, cuerpo, headers = {} } = {}) {
    const res = await fetch(base + ruta, {
      method: metodo,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    const texto = await res.text();
    return { status: res.status, headers: res.headers, body: texto ? JSON.parse(texto) : null };
  }
  return { server, base, peticion, cerrar: () => new Promise((r) => server.close(r)) };
}

export const USUARIOS = {
  supervisor: { email: 'supervisor@tracecore.test', password: 'tracecore123' },
  operador: { email: 'operador@tracecore.test', password: 'tracecore123' },
  cliente: { email: 'cliente@tracecore.test', password: 'tracecore123' },
};

/** Inicia sesión y devuelve el token del rol indicado. */
export async function tokenDe(peticion, rol) {
  const r = await peticion('POST', '/auth/login', { cuerpo: USUARIOS[rol] });
  return r.body.token;
}

/** Arranca app + Socket.IO en un puerto libre; devuelve helpers HTTP y una fábrica de clientes Socket.IO. */
export async function arrancarConSocket({ crearApp, crearTiempoReal, bus, db, config, ahora }) {
  const { createServer } = await import('node:http');
  const { io: clienteIo } = await import('socket.io-client');
  const httpServer = createServer(crearApp());
  const io = crearTiempoReal({ httpServer, bus, db, config, ahora });
  await new Promise((r) => httpServer.listen(0, '127.0.0.1', r));
  const puerto = httpServer.address().port;
  const base = `http://127.0.0.1:${puerto}/api/v1`;
  const clientes = [];
  async function peticion(metodo, ruta, { token, cuerpo } = {}) {
    const res = await fetch(base + ruta, {
      method: metodo,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    const t = await res.text();
    return { status: res.status, body: t ? JSON.parse(t) : null };
  }
  /** Conecta un cliente Socket.IO y espera `connect` (o rechaza con el error de autenticación). */
  const conectar = (token, opciones = {}) => new Promise((resolve, reject) => {
    const s = clienteIo(`http://127.0.0.1:${puerto}`, { auth: { token }, reconnection: false, forceNew: true, ...opciones });
    clientes.push(s);
    s.once('connect', () => resolve(s));
    s.once('connect_error', (e) => { s.close(); reject(e); });
  });
  return {
    peticion, conectar, io, puerto,
    async cerrar() {
      clientes.forEach((c) => c.close());
      await io.close();
    },
  };
}
