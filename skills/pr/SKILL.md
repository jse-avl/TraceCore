---
name: pr
description: Abrir pull requests de TraceCore hacia develop con la estructura, enlaces y evidencias que exige el proyecto. Úsalo al abrir o actualizar un PR.
---

# Pull requests

## Antes de abrir

- Rama `feature/<issue>-<slug>` creada desde `develop`; un PR por issue.
- `npm run lint` y `npm test` en verde.
- Entrada en `docs/ai-log.md` y log en `docs/evidencias/logs/` (skill `ai-log`). `CHANGELOG.md` actualizado bajo `Unreleased`.
- Commits válidos según `skills/commits/SKILL.md`.

## Reglas de evidencias

- **Todo PR de UI** guarda capturas en `docs/evidencias/capturas/` (`<fecha>-<issue>-<descripcion>.png`) y las **enlaza en su descripción**.
- **Todo PR** guarda su log en `docs/evidencias/logs/` y lo enlaza desde `docs/ai-log.md`.

## Plantilla de descripción

```markdown
Closes #<n>

## Qué cambia
<resumen>

## Criterios de aceptación cubiertos
- AC-xx: <cómo se verifica>

## Pruebas
<comandos ejecutados y resultado>

## Evidencias
- Log: docs/evidencias/logs/<archivo>.md
- Capturas (PR de UI): docs/evidencias/capturas/<archivo>.png

## Notas para la revisión
<decisiones, riesgos, pendientes>

Por: Agente <nombre> (<modelo>) · Dirigido por: José Avila
```

Base: `develop`. No hagas merge: lo hace el humano.
Título con formato de commit: `<tipo>(<ámbito>): <descripción> [agent:<agente>]`.
