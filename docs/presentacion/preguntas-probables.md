# Preguntas probables y respuestas cortas (11)

1. **¿Qué problema resuelve TraceCore?** Que el cliente no sabe dónde está su mercancía y que los retrasos o desvíos se detectan tarde. Cada punto de control registra un escaneo, se valida y el cliente lo ve en el mapa.
2. **¿Por qué Nodemailer y no SendGrid?** Evita cuentas y claves de terceros; con Mailpit el correo se prueba en local y en CI (AC-34). En producción sirve cualquier SMTP.
3. **¿Qué es el servidor MCP y para qué sirve?** Es un servidor que expone `consultar_envio`, `listar_alertas` y `generar_informe` a asistentes de IA. Usa la API REST con un JWT de servicio, sin acceso directo a la BD.
4. **¿Cómo se validan los eventos?** Un motor de reglas (BR-01…BR-16) revisa transiciones de estado, distancia al punto de control con PostGIS y precisión del GPS. Lo incoherente no entra al historial y genera alerta.
5. **¿Cómo trabaja el operador sin internet?** La PWA guarda los registros en una cola local y los sincroniza al volver la conexión; muestra qué está pendiente.
6. **¿Cómo se coordinaron los agentes?** José dirige, Pillow orquesta, Claude/Antigravity/OpenCode trabajan por área (labels `agente:*`) y los bots QA y Calidad revisan cada PR. El contrato (OpenAPI + zod) mantiene las piezas compatibles.
7. **¿Cómo sé qué hizo cada agente?** Cada commit lleva `[agent:…]` o `[human]` y un pie «Por: … · Dirigido por: José Avila»; cada PR lleva el label del agente. Las métricas están en `docs/ai-log.md`.
8. **¿Qué pasó cuando un agente se quedó sin uso?** OpenCode y Antigravity agotaron su límite a mitad de varias issues; Claude tomó el relevo desde sus ramas. Lección: tareas pequeñas y commits tempranos.
9. **¿Cómo prueban que funciona?** 268 pruebas unitarias y de integración, 15 e2e con Playwright y una prueba de carga (39 761 solicitudes, 0 errores 5xx), todo en GitHub Actions contra PostGIS real.
10. **¿Qué no hicieron o qué limita el sistema?** No se probó FCM real: sin credenciales el canal push se desactiva sin romper las alertas y no hay pruebas de penetración externas ni de carga alta. Quedó anotado en el ai-log.
11. **¿Está desplegado públicamente? ¿Qué pasa si falla en vivo?** Hay un Blueprint de Render (`render.yaml`, guía en `docs/deploy.md`) con API, web y PostgreSQL en plan gratuito. Limitaciones: el servicio gratuito se duerme y tarda en arrancar en frío (conviene abrirlo antes de presentar) y la base gratuita caduca a los 30 días. Si falla, plan B local: `docker compose up --build`. El despliegue real en Render no se había verificado al escribir esto.
