# Log: presentación final (#49)

- Spec: tarea del coordinador (5 láminas, ≤ 4 min, notas, guion de demo, 10 preguntas) y guía del curso resumida en `docs/entrega.md`.
- Datos: `docs/ai-log.md` (métricas), `docs/architecture/*`, `docs/evidencias/pruebas/2026-12-08-nft03-carga-ligera-ci.json`, `gh issue/pr list`.
- Comandos clave: `python docs/presentacion/generar.py`; exportación de cada lámina a PNG 1920×1080 con PowerPoint (COM `Slide.Export`), porque no hay LibreOffice.
- Hallazgos de la revisión visual: la cinta de ciclo partía palabras («Backlo/g»); se redujo la fuente y se desactivó el ajuste de línea. Texto de rol del supervisor se acortó.
- Pendiente: probar la demo completa con `docker compose up`.

## Nota de retiro (2026-12-08, #53)

`docs/presentacion/generar.py`, `guion-demo.md` y `preguntas-probables.md` se retiraron del repo por decisión del director y quedan como material local de preparación. Lo descrito arriba se hizo tal cual; en el repo permanecen `TraceCore.pptx` y `preview/`.
