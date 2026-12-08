---
name: commits
description: Redactar commits de TraceCore con Conventional Commits, marca de agente y pie de autoría. Úsalo cada vez que vayas a hacer un commit en este repo.
---

# Commits en TraceCore

## Formato

```
<tipo>(<ámbito>): <descripción en español, imperativo, ≤ 72 caracteres> [agent:<claude|antigravity|opencode>]

<cuerpo opcional: qué y por qué>

Por: Agente <nombre> (<modelo>) · Dirigido por: José Avila
Co-Authored-By: <Agente> <correo-del-agente>
```

- **Tipos:** feat, fix, docs, test, refactor, chore, ci, build, perf.
- **Ámbitos:** api, web, mcp, shared, db, infra, docs, registro, validacion, rastreo, alertas, dashboards, informes.
- La línea `Por:` y el trailer `Co-Authored-By` van al final del cuerpo (el trailer es el último párrafo, sin líneas en blanco entre `Por:` y él).
- Commits humanos: `[human]` en lugar de `[agent:…]` y el cuerpo termina con `Por: José Avila`; sin `Co-Authored-By`.

## Ejemplos

```
feat(validacion): rechazar eventos con estado fuera de secuencia [agent:claude]

Implementa BR-01 a BR-03 en el motor de reglas (AC-10).

Por: Agente Claude (Claude Sonnet 5.5) · Dirigido por: José Avila
Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
```

```
docs(docs): corregir ventana de tiempo en business-rules [human]

Por: José Avila
```

## Reglas

1. Un cambio lógico por commit; no mezcles formato con lógica.
2. Un commit de agente sin `[agent:…]` o sin `Por:` es inválido: corrígelo con un commit nuevo antes del PR.
3. Usa `git commit -F archivo` o varios `-m` para respetar los saltos de línea.
