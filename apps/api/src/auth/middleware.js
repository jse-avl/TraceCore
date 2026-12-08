import { ApiError } from '../errors.js';
import { verificarToken } from './jwt.js';

/** Exige `Authorization: Bearer <JWT>` válido (AC-49, AC-50). */
export function autenticar(config) {
  return (req, _res, next) => {
    const [esquema, token] = (req.headers.authorization ?? '').split(' ');
    if (esquema !== 'Bearer' || !token) return next(new ApiError(401, 'NO_AUTENTICADO', 'Falta el token de autenticación'));
    const claims = verificarToken(token, config);
    if (!claims) return next(new ApiError(401, 'NO_AUTENTICADO', 'Token inválido o expirado'));
    req.usuario = { id: claims.sub, rol: claims.rol };
    next();
  };
}

/** Restringe la ruta a los roles indicados (AC-03, AC-53). */
export function requerirRol(...roles) {
  return (req, _res, next) => {
    if (!req.usuario || !roles.includes(req.usuario.rol)) {
      return next(new ApiError(403, 'PROHIBIDO', 'Tu rol no tiene permiso para este recurso'));
    }
    next();
  };
}
