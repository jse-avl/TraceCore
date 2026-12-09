# Log: retiro del material de apoyo de la presentación (#53)

- Instrucción: el director decidió quitar del repo `docs/presentacion/guion-demo.md`, `preguntas-probables.md` y `generar.py` (conserva copia local de los .md).
- Comandos: `git checkout -b feature/53-retirar-material-presentacion origin/develop`; `git rm` de los tres archivos; `git grep` de los nombres para buscar enlaces rotos (solo quedan menciones en texto del ai-log, el log de #49 y el CHANGELOG, no enlaces).
- Notas de retiro añadidas en la entrada de #49 del ai-log y en `2026-12-08-claude-presentacion.md`; el historial de git no se reescribió.
- Las cifras de las láminas no se regeneraron.
