import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { loginSchema } from '@tracecore/shared';
import { ApiError, asyncH } from '../errors.js';
import { firmarToken } from './jwt.js';
import { autenticar } from './middleware.js';
import { crearLimitador } from './limitador.js';

// Hash de relleno para igualar el tiempo de respuesta cuando el email no existe (AC-02).
const HASH_RELLENO = bcrypt.hashSync('relleno-sin-usuario', 10);

const pushSchema = z.object({ fcm_token: z.string().min(1), plataforma: z.string().min(1).default('web') });

const publico = ({ id, nombre, email, rol }) => ({ id, nombre, email, rol });

export function crearRutasAuth({ db, config, limitador = crearLimitador({ max: config.loginMaxIntentos, ventanaMs: config.loginVentanaMs }) }) {
  const router = Router();

  router.post('/login', asyncH(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new ApiError(400, 'CUERPO_INVALIDO', 'Email o contraseña con formato inválido', { detalle: parsed.error.issues });
    }
    const { email, password } = parsed.data;
    const clave = `${req.ip}|${email.toLowerCase()}`;
    const espera = limitador.bloqueadoPor(clave);
    if (espera) throw new ApiError(429, 'DEMASIADOS_INTENTOS', 'Demasiados intentos fallidos; intenta más tarde', { retryAfter: espera });

    const { rows } = await db.query('SELECT id, nombre, email, rol, password_hash, activo FROM usuarios WHERE lower(email) = lower($1)', [email]);
    const u = rows[0];
    const ok = await bcrypt.compare(password, u?.password_hash ?? HASH_RELLENO);
    if (!u || !u.activo || !ok) {
      limitador.registrarFallo(clave);
      // Mismo mensaje exista o no el email (AC-02).
      throw new ApiError(401, 'CREDENCIALES_INVALIDAS', 'Credenciales inválidas');
    }
    limitador.limpiar(clave);
    res.json({ token: firmarToken(u, config), usuario: publico(u) });
  }));

  router.get('/me', autenticar(config), asyncH(async (req, res) => {
    const { rows } = await db.query('SELECT id, nombre, email, rol FROM usuarios WHERE id = $1 AND activo', [req.usuario.id]);
    if (!rows[0]) throw new ApiError(401, 'NO_AUTENTICADO', 'Usuario no disponible');
    res.json(publico(rows[0]));
  }));

  router.post('/push-suscripciones', autenticar(config), asyncH(async (req, res) => {
    const parsed = pushSchema.safeParse(req.body);
    if (!parsed.success) throw new ApiError(400, 'CUERPO_INVALIDO', 'fcm_token requerido', { detalle: parsed.error.issues });
    await db.query(
      `INSERT INTO suscripciones_push (usuario_id, fcm_token, plataforma) VALUES ($1,$2,$3)
       ON CONFLICT (fcm_token) DO UPDATE SET usuario_id = EXCLUDED.usuario_id, plataforma = EXCLUDED.plataforma`,
      [req.usuario.id, parsed.data.fcm_token, parsed.data.plataforma],
    );
    res.status(201).json({ ok: true });
  }));

  return router;
}
