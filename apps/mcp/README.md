# Servidor MCP de TraceCore

Expone el seguimiento de envíos a asistentes como Claude Desktop mediante el SDK oficial `@modelcontextprotocol/sdk` (transporte stdio).

## Herramientas

| Herramienta | Entrada | Resultado |
|---|---|---|
| `consultar_envio` | `codigo` | estado, ETA e historial (AC-41) |
| `listar_alertas` | `estado`, `tipo`, `envio` (opcionales) | alertas que cumplen los filtros (AC-42) |
| `generar_informe` | `desde`, `hasta`, `ruta`, `cliente` (opcionales) | resumen y enlaces de descarga PDF y Excel (AC-43) |

## Seguridad (AC-66)

- Solo habla con la API REST usando `TRACECORE_API_TOKEN`, un JWT de servicio con rol `supervisor`. No tiene acceso a la base de datos.
- Nunca imprime el token ni lo devuelve en respuestas; los mensajes de error lo enmascaran. Los logs van a stderr.

## Variables de entorno

| Variable | Descripción | Por defecto |
|---|---|---|
| `TRACECORE_API_URL` | URL base de la API | `http://localhost:3000/api/v1` |
| `TRACECORE_API_TOKEN` | JWT de servicio (obligatorio) | — |

Para obtener el token: inicia sesión como supervisor con `POST /auth/login` y copia el `token`.

## Conectarlo a Claude Desktop

1. Levanta la API (`docker compose up`).
2. Abre **Configuración → Desarrollador → Editar configuración** (`claude_desktop_config.json`) y agrega:

```json
{
  "mcpServers": {
    "tracecore": {
      "command": "node",
      "args": ["C:/ruta/a/TraceCore/apps/mcp/src/server.js"],
      "env": {
        "TRACECORE_API_URL": "http://localhost:3000/api/v1",
        "TRACECORE_API_TOKEN": "<jwt-de-supervisor>"
      }
    }
  }
}
```

3. Reinicia Claude Desktop. Las herramientas aparecen en el icono de herramientas. Prueba: «¿Cuál es el estado del envío TC-0001?».

No subas el `claude_desktop_config.json` ni el token al repositorio.

## Desarrollo

```bash
npm test -w apps/mcp
TRACECORE_API_TOKEN=... npm start -w apps/mcp
```
