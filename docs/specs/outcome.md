> **Estado:** adaptado del documento original del producto (`TraceCore.md`).
> **Cambios respecto al original:** (1) el correo usa **Nodemailer** sobre SMTP (Mailpit en desarrollo) en lugar de SendGrid; (2) las notificaciones push usan **Firebase Cloud Messaging**; (3) se añade un **servidor MCP de TraceCore** para integrar el sistema con asistentes de IA. El diagrama original se conserva en `docs/architecture/arquitectura-original.png`.
> Contexto académico: proyecto final de Tópicos Especiales II (UTP, 1GS-241), entrega 16 dic 2026, desarrollado con multiagentes de IA (ver `docs/ai-log.md`).

# TraceCore

**Objetivo:** garantizar la transparencia, seguridad y control en tiempo real de las mercancías desde su origen hasta la entrega final, reduciendo pérdidas y retrasos en la cadena de suministro.

## 1. ¿Qué resultado queremos conseguir para el usuario?

### Problema

- El cliente no sabe dónde está su mercancía ni si llegará a tiempo.
- La información de origen, transporte, aduana y entrega está dispersa o se actualiza tarde.
- Los retrasos, desvíos e inconsistencias se detectan cuando el daño ya está hecho.
- La empresa no tiene una vista consolidada para saber en qué punto de la cadena se concentran las fallas.

### Outcome

| Usuario | Resultado que obtiene |
|---|---|
| Cliente | Ve en un mapa y en una línea de tiempo dónde está su paquete, y recibe un aviso si algo cambia. |
| Operador de punto de control | Registra el estado con un escaneo y sabe de inmediato si el dato es incoherente. |
| Supervisor logístico | Detecta retrasos y desvíos a tiempo, consulta dashboards y genera informes para decidir. |

### Indicadores de éxito (metas propuestas)

- El estado registrado se ve en el portal del cliente en menos de 1 minuto.
- Las alertas por retraso, desvío o inconsistencia se envían en menos de 5 minutos.
- El 100 % de los eventos pasa por validación automática antes de entrar al historial.
- Reducción de las entregas tardías y de los paquetes extraviados frente a la línea base actual.
- Un asistente de IA puede consultar un envío, listar alertas y generar un informe mediante el servidor MCP.

### Requisitos (ISO/IEC/IEEE 29148)

Cada requisito tiene un ID único, es verificable y se traza en [quality.md](quality.md).

**Funcionales**

| ID | Requisito |
|---|---|
| RF-01 | El sistema autentica usuarios con JWT y aplica los roles operador, supervisor y cliente. |
| RF-02 | El supervisor crea envíos (con código QR) y rutas; el cliente solo ve sus envíos. |
| RF-03 | El operador registra el estado de un envío escaneando su QR y enviando su ubicación GPS. |
| RF-04 | Todo evento se valida con el motor de reglas (BR-xx) antes de entrar al historial. |
| RF-05 | El cliente y el supervisor ven el recorrido en un mapa y en una línea de tiempo. |
| RF-06 | Los cambios de estado y las alertas se difunden en tiempo real (Socket.IO). |
| RF-07 | El sistema genera alertas de retraso, desvío e inconsistencia y las notifica por correo (Nodemailer) y push (FCM). |
| RF-08 | El supervisor consulta dashboards: envíos activos, entregas a tiempo, alertas abiertas y demoras por punto de control. |
| RF-09 | El supervisor genera informes por fecha, ruta o cliente, exportables a PDF y Excel. |
| RF-10 | Un asistente de IA consulta un envío, lista alertas y genera un informe mediante el servidor MCP. |
| RF-11 | El operador puede registrar eventos sin conexión; se envían al recuperar la red. |

**No funcionales (ISO/IEC 25010)**

| ID | Característica | Requisito |
|---|---|---|
| RNF-01 | Eficiencia de desempeño | El estado registrado se ve en el portal del cliente en < 1 min (medido del `recibido_en` del evento a la emisión Socket.IO). |
| RNF-02 | Eficiencia de desempeño | Las alertas se envían en < 5 min (medido de `creada_en` a `notificada_correo_en`/`notificada_push_en`). |
| RNF-03 | Corrección funcional | El 100 % de los eventos pasa por validación automática antes de entrar al historial. |
| RNF-04 | Seguridad (autenticidad) | JWT con expiración y firma verificada; contraseñas con bcrypt; límite de intentos de login. |
| RNF-05 | Seguridad (confidencialidad) | Autorización por rol y aislamiento entre clientes en REST y WebSocket. |
| RNF-06 | Fiabilidad | Una alerta no se pierde si SMTP o FCM fallan; el cliente WebSocket se reconecta y recupera lo perdido. |
| RNF-07 | Eficiencia de desempeño | Con carga ligera (20 usuarios concurrentes) la API responde con p95 < 500 ms y sin errores 5xx. |
| RNF-08 | Usabilidad | La interfaz es usable desde 360 px de ancho, contraste AA y objetivos táctiles ≥ 44 px. |
| RNF-09 | Seguridad (mínimo privilegio) | El servidor MCP usa un JWT de servicio con el rol mínimo y no expone secretos. |
| RNF-10 | Mantenibilidad / portabilidad | `docker compose up` levanta el sistema; lint y pruebas corren en CI. |
| RNF-11 | Integridad de datos | La migración y el seed son reproducibles y cumplen las restricciones del modelo. |

### Módulos

1. **Registro de eventos:** captura del estado en cada punto de control.
2. **Validación:** reglas de secuencia, tiempo y ubicación.
3. **Rastreo visual:** mapa y línea de tiempo del paquete.
4. **Alertas:** retrasos, desvíos e inconsistencias.
5. **Dashboards:** envíos activos, entregas a tiempo, alertas abiertas y demoras por punto de control.
6. **Informes:** reportes por fecha, ruta o cliente, exportables a PDF y Excel.

## 2. ¿Qué elementos conocidos necesitamos para resolver el problema?

### Integraciones

| Integración | Para qué sirve |
|---|---|
| GPS del dispositivo | Ubicación de cada registro. |
| Códigos QR | Identificar el paquete en cada punto de control. |
| OpenStreetMap | Mapa base del rastreo visual. |
| Nodemailer (SMTP; Mailpit en local) | Enviar alertas y avisos al cliente por correo. |
| Firebase Cloud Messaging | Notificaciones push. |

### Herramientas

| Capa | Herramienta propuesta |
|---|---|
| Aplicación web y móvil (PWA) | React |
| Mapa | Leaflet |
| Gráficas de los dashboards | Chart.js |
| API y lógica de negocio | Node.js con Express |
| Tiempo real | WebSocket (Socket.IO) |
| Autenticación y roles | JWT |
| Base de datos | PostgreSQL con PostGIS |
| Exportación de informes | PDFKit y ExcelJS |
| Diagramas | draw.io, Mermaid |
| Asistentes de IA | Servidor MCP de TraceCore (consultar envío, listar alertas, generar informe) |

### Roles

`operador`, `supervisor` y `cliente` (JWT con claim `rol`).

### Flujo principal

1. El operador escanea el QR y la aplicación envía el estado y la ubicación a la API.
2. El servicio de registro recibe el evento y el motor de reglas lo valida.
3. Si es válido, se actualiza el historial y el cliente ve el cambio en tiempo real.
4. Si hay retraso, desvío o inconsistencia, se genera una alerta por correo o push.
5. El supervisor consulta los dashboards y genera informes a partir de los datos guardados.
