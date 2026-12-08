// Cliente mínimo de la API de Mailpit (http://localhost:8025/api/v1) para verificar correos de alerta (AC-34).

/** ¿El mensaje de Mailpit es la alerta `tipo` del envío `codigo` dirigida a `para`? */
export function esCorreoDeAlerta(mensaje, { tipo, codigo, para }) {
  const destinatarios = (mensaje.To ?? []).map((d) => d.Address?.toLowerCase());
  return (
    typeof mensaje.Subject === 'string' &&
    mensaje.Subject.includes(`Alerta ${tipo}`) &&
    mensaje.Subject.includes(codigo) &&
    destinatarios.includes(para.toLowerCase())
  );
}

/** Espera (sondeo) hasta `timeoutMs` a que llegue el correo de la alerta; devuelve el mensaje o null. */
export async function esperarCorreoDeAlerta(criterios, { urlBase, timeoutMs = 60_000, intervaloMs = 1_000, peticion = fetch } = {}) {
  const limite = Date.now() + timeoutMs;
  do {
    const r = await peticion(`${urlBase}/api/v1/messages?limit=100`);
    if (r.ok) {
      const { messages = [] } = await r.json();
      const hallado = messages.find((m) => esCorreoDeAlerta(m, criterios));
      if (hallado) return hallado;
    }
    await new Promise((resolve) => setTimeout(resolve, intervaloMs));
  } while (Date.now() < limite);
  return null;
}

/** Cuerpo de texto de un mensaje (GET /api/v1/message/{id}). */
export async function textoDelCorreo(id, { urlBase, peticion = fetch }) {
  const r = await peticion(`${urlBase}/api/v1/message/${id}`);
  return (await r.json()).Text ?? '';
}
