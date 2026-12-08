import jwt from 'jsonwebtoken';

/** Firma un JWT con `sub` y `rol` (AC-01). */
export function firmarToken(usuario, config) {
  return jwt.sign({ rol: usuario.rol }, config.jwtSecret, {
    subject: usuario.id,
    expiresIn: config.jwtExpira,
    algorithm: 'HS256',
  });
}

/** Devuelve los claims o `null` si el token es inválido o expiró (AC-49). */
export function verificarToken(token, config) {
  try {
    return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
}
