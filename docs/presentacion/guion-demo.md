# Guion de demo (1 minuto)

Preparación (antes de presentar): `docker compose up --build`, abrir tres ventanas — PWA del operador (celular o ventana angosta), portal del cliente y panel del supervisor — con sesión iniciada con los usuarios del seed ([README](../../README.md#cómo-levantarlo)). Mailpit en `http://localhost:8025`. Envío de prueba: `TC-0001`. Tener a mano el asistente con el servidor MCP configurado ([apps/mcp/README.md](../../apps/mcp/README.md)).

| Tiempo | Qué mostrar | Qué decir |
|---|---|---|
| 0:00–0:12 | **Operador escanea.** En la PWA: Escanear → código `TC-0001` → Registrar estado `EN_ADUANA` en `COL-FZ`, «Capturar GPS» (precisión 10 m) → Confirmar. | «El operador escanea el QR y registra el estado con su GPS.» |
| 0:12–0:24 | **Cliente lo ve en el mapa.** Portal del cliente, detalle de `TC-0001`: aparece el nuevo punto en la línea de tiempo y el mapa (insignia «En vivo», sin recargar). | «El cliente lo ve en menos de un minuto, en vivo, por Socket.IO.» |
| 0:24–0:38 | **Evento incoherente genera alerta.** En la PWA: «Simular 1,6 km lejos (BR-08)» y confirmar. El sistema lo rechaza; en el panel del supervisor → Alertas aparece la alerta (y el correo en Mailpit). | «Si el dato no cuadra con las reglas de negocio, no entra al historial y se crea una alerta.» |
| 0:38–0:50 | **Supervisor exporta informe.** Panel → Informes → descargar PDF (o Excel). Mostrar el dashboard de pasada. | «El supervisor ve dashboards y exporta el informe.» |
| 0:50–1:00 | **MCP responde.** En el asistente: «¿Cuál es el estado del envío TC-0001?» → llama `consultar_envio`. | «Un asistente de IA consulta el sistema por el servidor MCP, sin tocar la base de datos.» |

## Plan B

- Si Docker falla: mostrar las capturas de `docs/evidencias/capturas/` y el reporte de Playwright en `docs/evidencias/pruebas/playwright-report/index.html`.
- Si no hay GPS real: los botones de simulación de la PWA cubren BR-08 y BR-10 sin salir del salón.
- Si el MCP no conecta: mostrar `apps/mcp/README.md` y las 3 herramientas (`consultar_envio`, `listar_alertas`, `generar_informe`).
