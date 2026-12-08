/**
 * Límite de intentos fallidos de login por IP+email (AC-52, RNF-04).
 * En memoria: suficiente para una instancia; con varias habría que moverlo a Redis/BD.
 */
export function crearLimitador({ max = 5, ventanaMs = 15 * 60 * 1000, ahora = () => Date.now() } = {}) {
  const fallos = new Map(); // clave -> [timestamps]
  const vigentes = (clave) => {
    const t = ahora();
    const lista = (fallos.get(clave) ?? []).filter((x) => t - x < ventanaMs);
    if (lista.length) fallos.set(clave, lista);
    else fallos.delete(clave);
    return lista;
  };
  return {
    /** Segundos hasta poder reintentar, o 0 si no está bloqueado. */
    bloqueadoPor(clave) {
      const lista = vigentes(clave);
      if (lista.length < max) return 0;
      return Math.max(1, Math.ceil((lista[0] + ventanaMs - ahora()) / 1000));
    },
    registrarFallo(clave) {
      const lista = vigentes(clave);
      lista.push(ahora());
      fallos.set(clave, lista);
    },
    limpiar(clave) {
      fallos.delete(clave);
    },
  };
}
