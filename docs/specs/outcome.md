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
