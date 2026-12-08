/**
 * Traduce códigos de reglas de negocio (BR-01..BR-16) a explicaciones en lenguaje llano (AC-23).
 */
export const EXPLICACION_REGLAS = {
  'BR-01':
    'El estado elegido no sigue el orden esperado del envío. Verifica el estado actual y selecciona el siguiente paso válido.',
  'BR-02':
    'Ese estado ya fue registrado anteriormente o intenta retroceder en el recorrido. Solo "En tránsito" puede repetirse en un punto de control distinto.',
  'BR-03':
    'Este envío ya figura como Entregado y está cerrado; no admite nuevos registros.',
  'BR-04':
    'La hora del registro está en el futuro o es anterior al último evento guardado. Sincroniza el reloj del dispositivo.',
  'BR-05':
    'El evento sin conexión superó las 24 horas máximas permitidas desde su captura.',
  'BR-06':
    'El tramo tomó más tiempo del estimado. El evento quedó guardado, pero se generó un aviso de retraso.',
  'BR-07':
    'La distancia entre dos puntos consecutivos de la ruta supera los 150 km permitidos.',
  'BR-08':
    'Tu ubicación GPS está fuera del radio permitido alrededor del punto de control seleccionado. Acércate al punto o verifica cuál elegiste.',
  'BR-09':
    'El desplazamiento desde el último punto implica una velocidad superior a 120 km/h. Revisa la ubicación o el punto de control.',
  'BR-10':
    'La señal GPS tiene poca precisión (superior a 100 metros). Espera unos segundos en espacio abierto e inténtalo de nuevo.',
  'BR-11':
    'El punto de control elegido no pertenece a la ruta asignada a este envío o está fuera de orden.',
  'BR-12':
    'La ubicación está a más de 5 km de la ruta trazada. El evento se registró con un aviso de desvío.',
  'BR-13':
    'Registro duplicado en menos de 60 segundos: se mantuvo el evento ya guardado.',
  'BR-14':
    'La distancia desde el punto de control anterior supera el máximo de 165 km permitido entre tramos.',
  'BR-15':
    'El punto de control está inactivo o tu usuario no tiene permiso para registrar eventos.',
  'BR-16':
    'Incidencia registrada con trazabilidad del motor de validación.',
};

export function explicarRegla(codigo, mensajeApi = '') {
  if (!codigo) {
    return mensajeApi || 'Ocurrió un error al procesar la solicitud.';
  }
  const explicacion = EXPLICACION_REGLAS[codigo];
  if (explicacion) {
    return mensajeApi ? `${explicacion} (${mensajeApi})` : explicacion;
  }
  return mensajeApi || `Validación rechazada (${codigo}).`;
}
