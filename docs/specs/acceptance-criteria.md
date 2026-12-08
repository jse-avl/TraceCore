# Criterios de aceptación (Gherkin)

Cada criterio tiene un ID `AC-xx` y pertenece a una historia `HU-xx`. Cada historia tiene una issue en GitHub (ver tabla al final).

## HU-01 Autenticación con roles
```gherkin
# AC-01
Escenario: Login correcto
  Dado un usuario activo con email y contraseña válidos
  Cuando envía POST /auth/login
  Entonces recibe 200 con un JWT que incluye sub y rol

# AC-02
Escenario: Credenciales inválidas
  Dado un usuario activo registrado
  Cuando envía una contraseña incorrecta
  Entonces recibe 401 sin indicar si el email existe

# AC-03
Escenario: Acceso restringido por rol
  Dado un token de rol cliente
  Cuando llama a GET /alertas
  Entonces recibe 403
```

## HU-02 Gestión de envíos
```gherkin
# AC-04
Escenario: Crear envío
  Dado un supervisor autenticado
  Cuando crea un envío con cliente y ruta
  Entonces se genera un código único (contenido del QR) con estado CREADO

# AC-05
Escenario: El cliente solo ve sus envíos
  Dado un cliente con 2 envíos y otro cliente con 3
  Cuando consulta GET /envios
  Entonces recibe únicamente sus 2 envíos

# AC-06
Escenario: Filtrar envíos
  Dado un supervisor autenticado y envíos en distintos estados y fechas
  Cuando un supervisor filtra por estado y rango de fechas
  Entonces solo recibe los envíos que cumplen ambos filtros
```

## HU-03 Registro de eventos
```gherkin
# AC-07
Escenario: Evento válido
  Dado un envío RECOLECTADO y un operador en el punto de control
  Cuando registra EN_TRANSITO con su ubicación GPS
  Entonces recibe 201, el evento queda en el historial y el estado del envío cambia

# AC-08
Escenario: Cuerpo inválido
  Dado un operador autenticado y un envío RECOLECTADO
  Cuando el cuerpo no cumple el esquema compartido (estado desconocido, lat fuera de rango)
  Entonces recibe 400 con el detalle de los campos

# AC-09  (BR-13)
Escenario: Evento duplicado
  Dado un evento ya registrado hace menos de 60 s
  Cuando se reenvía el mismo envío + estado + punto de control en menos de 60 s
  Entonces recibe 200 con el evento existente y no se crea otro
  Y pasados 60 s el mismo envío+estado+punto se evalúa como evento nuevo (y BR-02 lo rechaza)
```

## HU-04 Motor de reglas
```gherkin
# AC-10  (BR-01)
Escenario: Secuencia inválida
  Dado un envío CREADO
  Cuando se registra ENTREGADO
  Entonces recibe 422 con código BR-01, no se escribe en el historial y se crea una alerta INCONSISTENCIA

# AC-11  (BR-04, BR-05)
Escenario: Ventana de tiempo (umbral único por regla)
  Dado un envío RECOLECTADO cuyo último evento tiene registrado_en = T0
  Cuando se registra un evento con registrado_en 3 min en el futuro
  Entonces recibe 422 con código BR-04
  Y con registrado_en anterior a T0 recibe 422 con código BR-04
  Y con registrado_en 2 min en el futuro (o exactamente T0) se acepta

Escenario: Evento demasiado antiguo
  Dado un envío RECOLECTADO
  Cuando llega un evento con recibido_en − registrado_en > 24 h
  Entonces recibe 422 con código BR-05
  Y con 23 h se acepta

# AC-12  (BR-08)
Escenario: Ubicación incoherente
  Dado un operador en un punto de control con radio_m = 200
  Cuando el GPS está a 1,2 km del punto de control declarado
  Entonces recibe 422 con código BR-08 y se crea una alerta INCONSISTENCIA

# AC-13  (BR-09)
Escenario: Velocidad imposible
  Dado un evento previo del envío en el punto A
  Cuando la velocidad implícita desde el evento previo supera 120 km/h
  Entonces recibe 422 con código BR-09 y se crea una alerta INCONSISTENCIA

# AC-14  (BR-11, alerta DESVIO)
Escenario: Punto fuera de ruta
  Dado un operador autenticado y un envío con ruta definida
  Cuando el punto de control no pertenece a la ruta del envío
  Entonces recibe 422 con código BR-11 y se crea una alerta DESVIO

# AC-15  (BR-06)
Escenario: Retraso
  Dado un envío con un tramo de tiempo estimado conocido
  Cuando el tiempo entre eventos supera el estimado × 1,5
  Entonces el evento se acepta y se crea una alerta RETRASO

# AC-16  (BR-12, BR-16)
Escenario: Desvío respecto de la línea de ruta
  Dado un envío EN_TRANSITO con una ruta definida
  Cuando un evento EN_TRANSITO queda a más de 5 km de la ruta
  Entonces se acepta y se crea una alerta DESVIO con la regla BR-12
```

## HU-05 Rastreo e historial
```gherkin
# AC-17
Escenario: Historial ordenado
  Dado un envío con 4 eventos
  Cuando se consulta /historial
  Entonces los recibe en orden cronológico con punto de control y hora

# AC-18
Escenario: GeoJSON de rastreo
  Dado un envío con ruta y eventos registrados
  Cuando se consulta /rastreo
  Entonces recibe una FeatureCollection con la ruta, los puntos de control, los eventos y la posición actual
```

## HU-06 Tiempo real (Socket.IO)
```gherkin
# AC-67  (BR-10)  — HU-04
Escenario: Precisión de GPS insuficiente
  Dado un operador dentro del radio del punto de control
  Cuando envía precision_m = 150
  Entonces recibe 422 con código BR-10 y se crea una alerta INCONSISTENCIA
  Y con precision_m = 100 se acepta

# AC-19  (RNF-01)
Escenario: Cliente ve el cambio en menos de 1 minuto
  Dado un cliente suscrito a su envío
  Cuando el operador registra un evento válido
  Entonces el cliente recibe evento.registrado en menos de 60 s
  Y la prueba automatizada mide: emitido_en (payload Socket.IO) − recibido_en (BD) < 60 s,
    y t(recepción en el cliente de prueba) − t(respuesta 201) < 60 s, en 20 repeticiones (máximo reportado, no promedio)

# AC-20
Escenario: Aislamiento entre clientes
  Dado dos clientes con un envío cada uno
  Cuando un cliente intenta suscribirse al envío de otro cliente
  Entonces la suscripción es rechazada
```

## HU-07 PWA del operador
```gherkin
# AC-21
Escenario: Escanear QR
  Dado el permiso de cámara concedido
  Cuando el operador escanea el QR de un envío
  Entonces se muestra el envío y el siguiente estado sugerido

# AC-22
Escenario: Captura de GPS
  Dado un operador con el permiso de ubicación concedido
  Cuando el operador confirma el registro
  Entonces se envía la ubicación con su precisión; si precisión > 100 m se advierte antes de enviar

# AC-23
Escenario: Rechazo comprensible
  Dado un operador que intenta registrar un evento inválido
  Cuando la API responde 422 con BR-08
  Entonces la pantalla explica el motivo en lenguaje llano

# AC-24
Escenario: Sin conexión
  Dado un operador con la PWA instalada
  Cuando no hay red al confirmar
  Entonces el evento queda en cola local y se envía al recuperar la conexión conservando registrado_en
```

## HU-08 Portal del cliente
```gherkin
# AC-25
Escenario: Mapa del envío
  Dado un cliente autenticado con un envío en tránsito
  Cuando el cliente abre el detalle de su envío
  Entonces ve el mapa OpenStreetMap con la ruta, los puntos y la posición actual

# AC-26
Escenario: Línea de tiempo
  Dado un cliente en el detalle de su envío
  Entonces ve la línea de tiempo con cada estado, punto de control y hora

# AC-27
Escenario: Actualización en vivo
  Dado un cliente con el detalle de su envío abierto
  Cuando llega evento.registrado
  Entonces el mapa y la línea de tiempo se actualizan sin recargar
```

## HU-09 Panel del supervisor
```gherkin
# AC-28
Escenario: Dashboard
  Dado un supervisor autenticado con envíos y alertas en el sistema
  Cuando el supervisor abre el panel
  Entonces ve envíos activos, % de entregas a tiempo, alertas abiertas y gráfica de demoras por punto de control

# AC-29
Escenario: Bandeja de alertas
  Dado una alerta abierta en la bandeja
  Cuando reconoce o resuelve una alerta
  Entonces su estado cambia y deja de contar como abierta

# AC-30
Escenario: Crear envío con QR
  Dado un supervisor autenticado en la pantalla de envíos
  Cuando crea un envío
  Entonces puede imprimir su código QR
```

## HU-10 API de dashboards
```gherkin
# AC-31
Escenario: Resumen
  Dado envíos y alertas en la base de datos
  Cuando se llama a /dashboards/resumen
  Entonces devuelve envios_activos, entregas_a_tiempo_pct y alertas_abiertas coherentes con los datos

# AC-32
Escenario: Demoras por punto de control
  Dado eventos con demoras en distintos puntos de control
  Cuando se llama a /dashboards/demoras
  Entonces devuelve la demora promedio por punto de control ordenada de mayor a menor
```

## HU-11 UX/UI
```gherkin
# AC-33
Escenario: Navegación por rol
  Dado un usuario de cualquier rol con credenciales válidas
  Cuando un usuario inicia sesión
  Entonces solo ve las pantallas de su rol (ux-ui.md) y la interfaz es usable en 360 px de ancho
```

## HU-12 Alertas por correo
```gherkin
# AC-34  (RNF-02)
Escenario: Correo ante alerta
  Dado un envío con cliente suscrito al correo y SMTP disponible
  Cuando se crea una alerta de un envío
  Entonces el cliente recibe un correo (Nodemailer/SMTP) en menos de 5 minutos con tipo, regla y enlace al portal
  Y la prueba automatizada mide notificada_correo_en − creada_en < 5 min y confirma la recepción en Mailpit (API :8025)

# AC-35  (RNF-06)
Escenario: Fallo de SMTP
  Dado una alerta recién creada
  Cuando el servidor SMTP no responde
  Entonces la alerta queda guardada, se reintenta con retroceso y el fallo se registra sin afectar el registro del evento
  Y al restablecerse SMTP el correo se envía y notificada_correo_en queda registrada
```

## HU-13 Alertas push
```gherkin
# AC-36
Escenario: Registro de token FCM
  Dado un usuario autenticado en la PWA
  Cuando el usuario concede permiso de notificaciones
  Entonces su token se guarda en suscripciones_push

# AC-37  (RF-07)
Escenario: Push ante alerta
  Dado dispositivos con token FCM registrado
  Cuando se crea una alerta
  Entonces los dispositivos suscritos del cliente y de los supervisores reciben una notificación push; los tokens inválidos se eliminan
```

## HU-14 Informes
```gherkin
# AC-38
Escenario: Informe por filtros
  Dado envíos de distintas fechas, rutas y clientes
  Cuando el supervisor filtra por fecha, ruta o cliente
  Entonces el informe contiene solo los envíos que cumplen los filtros

# AC-39
Escenario: Exportar PDF
  Dado un informe filtrado en pantalla
  Entonces se descarga un PDF (PDFKit) con resumen y tabla

# AC-40
Escenario: Exportar Excel
  Dado un informe filtrado en pantalla
  Entonces se descarga un .xlsx (ExcelJS) con los mismos datos
```

## HU-15 Servidor MCP
```gherkin
# AC-41
Escenario: Consultar envío
  Dado el servidor MCP conectado a la API con un token de servicio
  Cuando un asistente invoca consultar_envio con un código
  Entonces recibe estado, ETA e historial

# AC-42
Escenario: Listar alertas
  Dado alertas de distintos tipos y estados
  Cuando invoca listar_alertas con filtros
  Entonces recibe las alertas que los cumplen

# AC-43
Escenario: Generar informe
  Dado envíos con eventos en el rango de fechas
  Cuando invoca generar_informe con fechas
  Entonces recibe el resumen del informe y la ruta de descarga
```

## HU-16 Infraestructura
```gherkin
# AC-44  — HU-16
Escenario: Los cuatro servicios arrancan
  Dado un equipo con Docker y el repositorio clonado
  Cuando se ejecuta `docker compose up -d --build`
  Entonces `docker compose ps` muestra db, mailpit, api y web en estado running y db y api healthy

# AC-68  — HU-16
Escenario: Servicios responden
  Dado el stack arriba
  Cuando se ejecutan `curl -f http://localhost:3000/health` y `curl -f http://localhost:5173`
  Entonces ambos devuelven 200 (y Mailpit responde en http://localhost:8025)

# AC-69  (RNF-11)  — HU-16
Escenario: Runner de migraciones con tabla de control
  Dada una base PostGIS vacía
  Cuando se ejecuta `npm run db:migrate`
  Entonces se aplica 001_init.sql y queda registrado en schema_migrations
  Y una segunda ejecución imprime "sin cambios" y termina con código 0

# AC-70  — HU-16
Escenario: Seed de demo
  Dada la base migrada
  Cuando se ejecuta `npm run db:seed`
  Entonces hay 3 usuarios, 8 puntos de control, 3 rutas y 3 envíos, y una segunda ejecución no duplica datos

# AC-71  — HU-16
Escenario: CI completo
  Dado un push o PR
  Cuando corre el workflow ci.yml
  Entonces, con un servicio postgis/postgis, ejecuta migración y seed, lint, pruebas con cobertura y `vite build` del web, y termina en verde

# AC-74  — HU-21
Escenario: Arranque de producción idempotente
  Dada una base PostGIS (vacía o ya migrada)
  Cuando la API arranca con `npm run start:prod -w apps/api` (con `SEED_DEMO=true` para el seed)
  Entonces aplica migraciones y seed pendientes, un reinicio no duplica datos y un fallo de migración impide el arranque

# AC-75  (RNF-06)  — HU-21
Escenario: Producción sin SMTP
  Dado NODE_ENV=production y SMTP_HOST sin definir
  Cuando se crea una alerta
  Entonces la API arranca y responde, la alerta se guarda con el correo pendiente y no se intenta enviar a localhost

# AC-76  (RNF-06)  — HU-21
Escenario: Push configurable por entorno
  Dado FCM_SERVICE_ACCOUNT_BASE64 (o _JSON) ausente o inválido
  Cuando arranca la API
  Entonces el push queda desactivado con un aviso y la API no falla; con credenciales válidas se activa

# AC-77  — HU-21
Escenario: Smoke test contra la URL pública
  Dada la API desplegada
  Cuando se ejecuta `npm run smoke -- <url>`
  Entonces espera el arranque en frío, verifica /health y el login de los tres roles y termina con código 0 (distinto de 0 si algo falla)
```

## HU-17 Pruebas e2e
```gherkin
# AC-45
Escenario: Flujo principal e2e
  Dado el stack levantado con datos de demo
  Cuando Playwright ejecuta: escaneo/registro por el operador → el cliente ve el cambio → se genera alerta → el supervisor la ve
  Entonces el flujo pasa en CI
```

## HU-18 Evidencias
```gherkin
# AC-46
Escenario: Capturas automáticas por rol
  Dado el stack levantado con datos de demo y un usuario por rol
  Cuando se ejecuta el script de capturas
  Entonces se guarda una captura de cada pantalla de ux-ui.md en docs/evidencias/capturas con la convención de nombres
```

## HU-19 API de alertas
```gherkin
# AC-47
Escenario: Persistir alertas del motor de reglas
  Dado un evento que el motor de reglas rechaza o acepta con aviso
  Cuando el motor emite un aviso o rechazo
  Entonces se guarda una alerta con tipo, severidad y regla BR-xx

# AC-48
Escenario: Gestionar alertas
  Dado alertas abiertas en el sistema
  Cuando el supervisor las lista con filtros y las actualiza (PATCH)
  Entonces el estado cambia y se emite alerta.actualizada
```

## Requisitos transversales (seguridad, rendimiento, fiabilidad, integridad)

```gherkin
# AC-49  (RNF-04)  — HU-01
Escenario: Token expirado o con firma inválida
  Dado un usuario con sesión iniciada
  Cuando se llama a cualquier ruta protegida con un JWT expirado o firmado con otra clave
  Entonces recibe 401 sin detalles internos y no se ejecuta la operación

# AC-50  (RNF-04)  — HU-01
Escenario: Token ausente
  Dado una ruta protegida de la API
  Cuando se llama a una ruta protegida sin Authorization (o sin esquema Bearer)
  Entonces recibe 401

# AC-51  (RNF-04)  — HU-01
Escenario: Contraseñas con bcrypt
  Dado usuarios creados por la API o por el seed
  Entonces password_hash almacena un hash bcrypt (prefijo $2a$/$2b$, costo ≥ 10), nunca texto plano, y la API nunca lo devuelve

# AC-52  (RNF-04)  — HU-01
Escenario: Límite de intentos de login
  Dado un usuario existente
  Cuando hay 5 intentos fallidos desde la misma IP+email en 15 min
  Entonces los siguientes reciben 429 con Retry-After, incluso con la contraseña correcta, hasta que expire la ventana

# AC-53  (RNF-05)  — HU-01
Escenario: 403 por rol en rutas de supervisor
  Dado un operador autenticado y un cliente autenticado
  Cuando un operador o un cliente llama a POST /envios, GET /alertas, PATCH /alertas/{id}, /dashboards/* o /informes
  Entonces recibe 403

# AC-54  (BR-15, RNF-05)  — HU-03
Escenario: 403 por rol en rutas de operador
  Dado un cliente autenticado
  Cuando un cliente llama a POST /envios/{codigo}/eventos
  Entonces recibe 403 y no se crea evento ni alerta

# AC-55  (BR-15)  — HU-03
Escenario: Punto de control inactivo
  Dado un operador autenticado y un punto de control con activo = false
  Cuando registra un evento en ese punto
  Entonces recibe 403 con código BR-15 y no se escribe en el historial

# AC-56  (BR-07)  — HU-02
Escenario: Distancia máxima entre puntos al crear la ruta
  Dado un supervisor autenticado y dos puntos de control a más de 150 km
  Cuando se crea una ruta con dos puntos consecutivos a más de 150 km
  Entonces recibe 422 con código BR-07 y la ruta no se guarda
  Y con tramos de 150 km exactos se guarda

# AC-57  (BR-02)  — HU-04
Escenario: Estado repetido o retroceso
  Dado un envío EN_TRANSITO
  Cuando se registra RECOLECTADO (retroceso) o EN_TRANSITO en el mismo punto (repetido, pasados 60 s)
  Entonces recibe 422 con código BR-02 y se crea una alerta INCONSISTENCIA
  Y repetir EN_TRANSITO en otro punto de control de la ruta se acepta

# AC-58  (BR-03)  — HU-04
Escenario: Envío cerrado
  Dado un envío ENTREGADO
  Cuando se registra cualquier evento
  Entonces recibe 422 con código BR-03 y el historial no cambia

# AC-59  (BR-04, BR-05)  — HU-04
Escenario: Reglas de tiempo con alerta
  Dado un envío con eventos previos
  Cuando un evento es rechazado por BR-04 o BR-05
  Entonces se crea una alerta INCONSISTENCIA con la regla correspondiente

# AC-60  (BR-14)  — HU-04
Escenario: Distancia máxima entre eventos
  Dado un evento previo en el punto A
  Cuando se registra, 3 h después (≤ 120 km/h implícitos), un evento en un punto B a más de 165 km de A
  Entonces recibe 422 con código BR-14 y se crea una alerta INCONSISTENCIA
  Y a 160 km se acepta (tolerancia del 10 %)

# AC-61  (RNF-03)  — HU-04
Escenario: El 100 % de los eventos se valida
  Dado el motor de reglas implementado
  Entonces no existe ruta de código que inserte en eventos sin pasar por el motor de reglas
  Y en una prueba de propiedades con 200 eventos aleatorios, todo evento persistido satisface BR-01..BR-05, BR-08..BR-11 y BR-14

# AC-62  (RNF-07)  — HU-03
Escenario: Carga ligera
  Dado la API con los datos del seed y 20 usuarios simulados
  Cuando 20 conexiones concurrentes ejecutan durante 30 s un mix de GET /envios, GET /historial y POST /eventos (autocannon o k6)
  Entonces p95 < 500 ms, 0 errores 5xx y 0 eventos duplicados o perdidos

# AC-63  (RNF-06)  — HU-06
Escenario: Reconexión de WebSocket
  Dado un cliente suscrito
  Cuando la conexión se corta y se restablece
  Entonces se re-suscribe automáticamente y recibe los eventos ocurridos durante el corte (GET /historial?desde=…) sin duplicados

# AC-64  (RNF-06)  — HU-13
Escenario: Caída de FCM
  Dado una alerta recién creada y un dispositivo con token FCM
  Cuando FCM responde error o no está disponible
  Entonces la alerta queda guardada, el envío push se reintenta con retroceso y no afecta el correo ni el registro del evento
  Y notificada_push_en queda registrada al enviarse

# AC-65  (RNF-11)  — HU-16
Escenario: Migración y seed reproducibles
  Dada una base PostGIS vacía
  Cuando se ejecutan `npm run db:migrate` y `npm run db:seed`
  Entonces ambos terminan sin error, PostGIS está activo, hay 3 usuarios, 8 puntos de control, 3 rutas y 3 envíos
  Y todas las geometrías son válidas (ST_IsValid) con SRID 4326
  Y el hash del seed valida con bcrypt contra "tracecore123"

# AC-66  (RNF-09)  — HU-15
Escenario: Mínimo privilegio en MCP
  Dado el servidor MCP configurado
  Cuando el servidor MCP se inicia
  Entonces usa TRACECORE_API_TOKEN (JWT de servicio) y no accede a la BD
  Y nunca imprime el token ni contraseñas en logs ni respuestas de herramientas
```

## HU-20 Apoyo al panel del supervisor
```gherkin
# AC-72  — HU-20
Escenario: Listar clientes
  Dado un supervisor autenticado y un usuario cliente inactivo
  Cuando llama a GET /clientes
  Entonces recibe los clientes activos { id, nombre, email } ordenados por nombre, sin password_hash
  Y un operador o un cliente recibe 403

# AC-73  — HU-20
Escenario: Entregas por día
  Dado entregas ENTREGADO con ETA en distintos días, unas a tiempo y otras tarde
  Cuando un supervisor llama a GET /dashboards/entregas-por-dia?dias=7
  Entonces recibe 7 filas { fecha, a_tiempo, tarde } (America/Panama), con ceros en los días sin entregas
  Y dias fuera de 1..90 devuelve 400 y un operador o cliente recibe 403
```

## Trazabilidad historias ↔ issues


| Historia | Issue | AC | Agente |
|---|---|---|---|
| HU-01 Autenticación | #1 | AC-01..03, AC-49..53 | claude |
| HU-02 Envíos | #2 | AC-04..06, AC-56 | claude |
| HU-03 Registro de eventos | #3 | AC-07..09, AC-54, AC-55, AC-62 | claude |
| HU-04 Motor de reglas | #4 | AC-10..16, AC-57..61, AC-67 | claude |
| HU-05 Rastreo e historial | #5 | AC-17..18 | claude |
| HU-06 Socket.IO | #6 | AC-19..20, AC-63 | claude |
| HU-19 API de alertas | #7 | AC-47..48 | claude |
| HU-10 API de dashboards | #8 | AC-31..32 | claude |
| HU-20 Apoyo al panel (clientes, entregas por día) | #38 | AC-72..73 | claude |
| HU-07 PWA operador | #9 | AC-21..24 | antigravity |
| HU-08 Portal cliente | #10 | AC-25..27 | antigravity |
| HU-09 Panel supervisor | #11 | AC-28..30 | antigravity |
| HU-11 UX/UI | #12 | AC-33 | antigravity |
| HU-12 Correo | #13 | AC-34..35 | opencode |
| HU-13 Push FCM | #14 | AC-36..37, AC-64 | opencode |
| HU-14 Informes | #15 | AC-38..40 | opencode |
| HU-15 MCP | #16 | AC-41..43, AC-66 | opencode |
| HU-16 Docker/CI/deploy | #17 | AC-44, AC-65, AC-68..71 | opencode |
| HU-17 e2e | #18 | AC-45 | opencode |
| HU-18 Capturas automáticas | #19 | AC-46 | opencode |
| HU-21 Despliegue público (Render) | #45 | AC-74..77 | claude |
