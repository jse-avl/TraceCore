# Cambios de arquitectura: original vs final

Diagramas: [original](arquitectura-original.png) · [final (PNG)](arquitectura-final.png) · [final editable (draw.io)](arquitectura-final.drawio).

![final](arquitectura-final.png)

| # | Elemento | Original | Final | Motivo |
|---|---|---|---|---|
| 1 | Correo | SendGrid | **Nodemailer** sobre SMTP; **Mailpit** en local | Sin cuenta ni claves de terceros; el correo se puede probar y verificar en CI (AC-34, e2e) con Mailpit. En producción sirve cualquier SMTP. |
| 2 | Push | «Firebase (push)» genérico | **FCM vía `firebase-admin`**, token en `suscripciones_push`, reintentos y limpieza de tokens inválidos | Plan Spark sin Cloud Functions; credenciales solo por entorno (`FCM_SERVICE_ACCOUNT_JSON` o `FCM_SERVICE_ACCOUNT_BASE64`, este último para plataformas como Render); si faltan, el canal se desactiva sin romper alertas (RNF-06). |
| 3 | Integración con IA | No existía | **Servidor MCP de TraceCore** (`consultar_envio`, `listar_alertas`, `generar_informe`) conectado a asistentes de IA | Requisito RF-10: que un asistente consulte envíos y genere informes. Usa la API REST con un JWT de servicio, sin acceso a la BD (RNF-09). |
| 4 | Tiempo real | «WebSocket» | **Socket.IO** con salas `envio:{codigo}` y `supervision`, JWT y reconexión con recuperación por `historial?desde=` | Aislamiento entre clientes (AC-20) y medición de RNF-01 con `emitido_en`. |
| 5 | Base de datos | PostgreSQL + PostGIS | PostgreSQL 16 + **PostGIS 3.4** con migraciones y seed reproducibles (`npm run db:migrate`, `db:seed`) | Distancias con `ST_DistanceSphere`/`geography` para BR-07/BR-08; integridad verificable (RNF-11). |
| 6 | Reportes | Almacén «Reportes PDF/Excel» | Generación **bajo demanda** con PDFKit y ExcelJS desde `GET /informes` (sin almacén persistente) | Menos estado que mantener; el MCP devuelve enlaces de descarga. |
| 7 | Operación | No contemplada | **Docker Compose** (`db`, `mailpit`, `api`, `web`) con healthchecks | `docker compose up` levanta todo (RNF-10, AC-44). |
| 8 | Calidad continua | No contemplada | **GitHub Actions**: lint, pruebas con cobertura, build, carga ligera y **e2e con Playwright** | Evitar regresiones y dejar evidencia automatizada (AC-45, AC-62). |
| 9 | PWA operador | App de registro | PWA con lector QR (`jsQR`), GPS y **cola sin conexión** | RF-11: el operador trabaja sin red y sincroniza después. |
| 10 | Autenticación | JWT y roles | Igual, más límite de intentos, `JWT_SECRET` obligatorio en producción y revalidación en WebSocket | Hallazgos de Calidad y QA (RNF-04). |
| 11 | Despliegue público | Solo local | **Render** (Blueprint [`render.yaml`](../../render.yaml), guía [`docs/deploy.md`](../deploy.md)): API, web estática y PostgreSQL con PostGIS; push con `FCM_SERVICE_ACCOUNT_BASE64`; SMTP opcional (Brevo/Gmail) | Demo accesible por URL pública y gratuita el 16 dic sin infraestructura propia. |
| — | Sin cambios | Operador, supervisor y cliente; Leaflet + OpenStreetMap; Chart.js; Express; módulos de registro, validación, rastreo, informes y alertas | Igual | Se respetó la arquitectura de alto nivel original. |
