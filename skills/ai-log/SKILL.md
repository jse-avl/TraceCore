---
name: ai-log
description: Registrar en docs/ai-log.md y en docs/evidencias/logs cada tarea hecha por un agente de IA en TraceCore. Úsalo al terminar una tarea, antes de abrir el PR.
---

# Bitácora de IA

Al terminar una tarea (antes del PR):

1. Agrega una entrada **arriba** en `docs/ai-log.md` con la plantilla del propio archivo:
   fecha · issue/PR · título; agente/modelo; dirigido por; prompt/objetivo; qué hizo; verificación; decisiones y correcciones humanas; evidencias; PR.
2. Guarda un extracto de tu sesión en `docs/evidencias/logs/<fecha>-<agente>-<tarea>.md`: especificación recibida, comandos clave, resultado de pruebas, problemas y cómo se resolvieron.
3. Enlaza ese log desde la entrada de `docs/ai-log.md`.
4. Si la tarea es de UI, guarda capturas en `docs/evidencias/capturas/<fecha>-<issue>-<descripcion>.png` y enlázalas en la entrada.
5. Sé fiel: registra lo que falló o no se verificó; no embellezcas resultados.
6. No incluyas secretos ni datos personales.

Commit sugerido: `docs(docs): registrar tarea #<n> en ai-log [agent:<agente>]`.
