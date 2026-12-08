# Arquitectura de TraceCore

## Diagrama final

![Arquitectura final](../architecture/arquitectura-final.png)

Fuente editable: [`arquitectura-final.drawio`](../architecture/arquitectura-final.drawio). Original: [`arquitectura-original.png`](../architecture/arquitectura-original.png). Qué cambió y por qué: [`cambios.md`](../architecture/cambios.md).

Infraestructura: **Docker Compose** (`db` PostGIS, `mailpit`, `api`, `web`) y **GitHub Actions** (lint, pruebas con cobertura, build, carga ligera y e2e Playwright).

## Vista de alto nivel

```mermaid
flowchart LR
  OP[Operador] --> PWA[PWA operador<br/>QR + GPS]
  SUP[Supervisor] --> PAN[Panel web<br/>Chart.js]
  CLI[Cliente] --> POR[Portal cliente<br/>Leaflet + OpenStreetMap]
  IA[Asistente de IA] --> MCP[Servidor MCP]

  PWA -->|REST + JWT| API
  PAN -->|REST + Socket.IO| API
  POR -->|REST + Socket.IO| API
  MCP -->|REST + JWT| API

  subgraph API[API Node.js + Express]
    AUTH[Auth JWT / roles]
    REG[Registro de eventos] --> VAL[Validación<br/>motor de reglas] --> RAS[Rastreo e historial]
    INF[Informes y dashboards<br/>PDFKit / ExcelJS]
    ALE[Alertas]
    RT[Socket.IO]
  end

  VAL -->|inconsistencia / retraso / desvío| ALE
  RAS --> RT
  ALE -->|Nodemailer SMTP| MAIL[Correo<br/>Mailpit en local]
  ALE -->|FCM| PUSH[Firebase Cloud Messaging]
  API --> DB[(PostgreSQL + PostGIS)]
```

## Componentes

| Componente | Ruta | Tecnología |
|---|---|---|
| API | `apps/api` | Node.js 22, Express, Socket.IO, JWT, `pg` |
| Web (PWA operador, portal cliente, panel supervisor) | `apps/web` | React, Vite, vite-plugin-pwa, Leaflet, Chart.js |
| Servidor MCP | `apps/mcp` | `@modelcontextprotocol/sdk` (stdio), consume la API REST |
| Compartido | `packages/shared` | Esquemas zod de eventos y estados |
| Base de datos | `apps/api/db` | PostgreSQL 16 + PostGIS 3.4 |

## Flujo principal

```mermaid
sequenceDiagram
  participant O as Operador (PWA)
  participant A as API
  participant V as Motor de reglas
  participant D as PostgreSQL/PostGIS
  participant C as Cliente (portal)
  participant L as Alertas
  O->>A: POST /envios/{codigo}/eventos (estado, GPS)
  A->>V: validar(evento, envío, ruta)
  V->>D: consulta historial, ruta, puntos de control
  alt válido
    V->>D: INSERT evento
    A-->>C: Socket.IO evento.registrado
    A-->>O: 201
  else inválido o con aviso
    V->>L: crear alerta
    L-->>C: correo / push
    A-->>O: 422 (rechazado) o 201 con avisos
  end
```

## Decisiones

- **Correo:** Nodemailer + SMTP; Mailpit (`:1025`, UI `:8025`) en local; cualquier SMTP en producción.
- **Push:** Firebase Cloud Messaging; el token del dispositivo se guarda en `suscripciones_push`.
- **MCP:** servidor separado que usa la API REST con un JWT de servicio (rol `supervisor`), no accede a la BD.
- **Tiempo real:** Socket.IO con salas `envio:{codigo}` y `supervision`; autenticación con el mismo JWT.
- **Geografía:** puntos y rutas en `geometry(…, 4326)`; distancias con `ST_DistanceSphere`/`geography`.
- **Monorepo:** npm workspaces; JavaScript ESM en todos los paquetes.
