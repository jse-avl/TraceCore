# API REST y WebSocket

Base: `/api/v1`. Formato JSON. Autenticación: `Authorization: Bearer <JWT>` (claims `sub`, `rol`, `exp`). Contrato máquina-legible en [`openapi.yaml`](openapi.yaml).
Errores: `{ "error": { "codigo": "BR-08", "mensaje": "..." } }`. Cuerpo inválido → `400`; rechazos del motor de reglas → `422` con el ID de la regla; precedencia en `business-rules.md`. Los esquemas viven en `packages/shared`.

## Endpoints

| Grupo | Método y ruta | Roles | Descripción |
|---|---|---|---|
| Auth | `POST /auth/login` | público | Credenciales → `{ token, usuario }` |
| Auth | `GET /auth/me` | todos | Usuario actual |
| Auth | `POST /auth/push-suscripciones` | todos | Registra token FCM |
| Envíos | `GET /envios` | supervisor, cliente (solo suyos) | Lista con filtros `estado`, `ruta`, `desde`, `hasta` |
| Envíos | `POST /envios` | supervisor | Crea envío (genera código QR) |
| Envíos | `GET /envios/{codigo}` | supervisor, operador, cliente (suyo) | Detalle |
| Clientes | `GET /clientes` | supervisor | Clientes activos `{ id, nombre, email }` para elegirlos por nombre |
| Rutas | `GET /rutas`, `GET /puntos-control` | todos | Rutas con sus puntos y catálogo de puntos de control |
| Rutas | `POST /rutas` | supervisor | Crea ruta; `422 BR-07` si un tramo supera 150 km |
| Eventos | `POST /envios/{codigo}/eventos` | operador, supervisor | Registra evento; pasa por el motor de reglas |
| Rastreo | `GET /envios/{codigo}/historial` | supervisor, cliente (suyo) | Línea de tiempo de eventos aceptados |
| Rastreo | `GET /envios/{codigo}/rastreo` | supervisor, cliente (suyo) | GeoJSON: ruta, puntos de control, eventos, posición actual |
| Alertas | `GET /alertas` | supervisor | Filtros `estado`, `tipo`, `envio` |
| Alertas | `PATCH /alertas/{id}` | supervisor | Reconocer / resolver |
| Dashboards | `GET /dashboards/resumen` | supervisor | Envíos activos, % a tiempo, alertas abiertas |
| Dashboards | `GET /dashboards/entregas-por-dia` | supervisor | Entregas por día, a tiempo vs tarde (`?dias=14`, máx. 90) |
| Dashboards | `GET /dashboards/demoras` | supervisor | Demora promedio por punto de control |
| Informes | `GET /informes` | supervisor | Parámetros `desde`, `hasta`, `ruta`, `cliente`, `formato=json\|pdf\|xlsx` |
| Salud | `GET /health` (**fuera** de `/api/v1`) | público | Estado del servicio |

### Ejemplo: registrar evento

```http
POST /api/v1/envios/TC-0001/eventos
{ "estado": "EN_TRANSITO", "punto_control_id": "1000…0005",
  "ubicacion": { "lat": 9.3551, "lng": -79.8961, "precision_m": 10 },
  "registrado_en": "2026-12-01T14:03:00Z" }
→ 201 { "evento": {…}, "avisos": [] }
→ 200 (duplicado en 60 s, BR-13) { "evento": {…}, "avisos": [] }
→ 400 cuerpo inválido · 403 rol o punto inactivo (BR-15) · 404 envío/punto inexistente
→ 422 { "error": { "codigo": "BR-08", "mensaje": "Ubicación a 1,2 km del punto de control (máx. 200 m)" } }
```

## WebSocket (Socket.IO)

Conexión con `auth: { token }`. Salas: `envio:{codigo}` (cliente dueño, supervisor), `supervision` (supervisor).

| Evento (servidor → cliente) | Sala | Payload |
|---|---|---|
| `evento.registrado` | `envio:{codigo}`, `supervision` | `{ envio, evento }` |
| `envio.estado_cambiado` | `envio:{codigo}`, `supervision` | `{ codigo, estado, eta }` |
| `alerta.creada` | `envio:{codigo}`, `supervision` | `{ alerta }` |
| `alerta.actualizada` | `supervision` | `{ alerta }` |

| Evento (cliente → servidor) | Payload |
|---|---|
| `suscribir` | `{ codigo }` (valida permiso sobre el envío) |
| `desuscribir` | `{ codigo }` |

### Detalles de implementación

- Todos los mensajes servidor → cliente llevan `emitido_en` (ISO). Con `evento.recibido_en` permite medir RNF-01 (`emitido_en − recibido_en`).
- `suscribir` y `desuscribir` responden con *acknowledgement*: `{ ok: true, sala }` o `{ ok: false, error: { codigo, mensaje } }`. Un envío ajeno responde `NO_ENCONTRADO`, igual que uno inexistente (AC-20). El operador no puede suscribirse. El supervisor entra solo a `supervision` al conectar.
- Una conexión sin token válido es rechazada con `connect_error` (`NO_AUTENTICADO`).
- **Reconexión (AC-63):** las salas se pierden al cortarse el socket. Al reconectar el cliente debe (1) volver a emitir `suscribir` por cada envío y (2) llamar `GET /envios/{codigo}/historial?desde=<recibido_en del último evento visto>` y descartar duplicados por `evento.id`.
- **Seguridad (sugerencias de Calidad):** el CORS de la API y de Socket.IO se limita a `CORS_ORIGINS`. El token se revalida al unirse a una sala (vigencia y usuario activo) y la sesión de socket termina al vencer el JWT (`sesion.expirada` + desconexión). `alerta.creada` llega completa solo a `supervision`; el cliente del envío recibe `{ id, envio_codigo, tipo, severidad, estado, creada_en, mensaje }` con un texto apto para clientes, sin `regla` ni el mensaje técnico.
