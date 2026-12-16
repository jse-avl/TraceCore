# Log: ruta por calles en el mapa del portal (#58)

- Agente: claude (Claude Sonnet 5.5), despachado por el coordinador de Orca. Dirigido por José Avila.
- Se agregó `leaflet-routing-machine` y `apps/web/src/services/rutaCalles.js` (OSRM público, timeout 4 s, carga perezosa de LRM, que exige `L` global).
- `MapaEnvio.jsx`: dibuja la línea recta y la reemplaza por la ruta por calles si OSRM responde; ignora respuestas tardías tras un cambio de GeoJSON.
- Pruebas: `apps/web/src/test/rutaCalles.test.jsx` (ruta OSRM mockeada, error, timeout con timers falsos, 1 solo punto, y el componente).
- Problema: la primera captura «después» salió recta porque había otro Vite en el puerto 5199 (otro worktree); el mío quedó en 5200. Se repitió bien.
- Captura en modo demo con TC-0003 (3 puntos GPS); «antes» bloqueando OSRM en Playwright (cae a recta). No se usó docker compose.
- `npm run lint`, `npm test -w apps/web`, `vite build` en verde.
