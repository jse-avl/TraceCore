# AC-44 · docker compose up desde cero

Fecha: 2026-12-08. Puertos del host alternativos (DB_PORT=55434, API_PORT=3099, WEB_PORT=5199, MAILPIT_PORT=18026, SMTP_PORT=11026) porque los predeterminados estaban ocupados por otros contenedores.

## docker compose down -v && up -d --build --wait
```
 Network ac44_default Created 
 Network ac44_default Created 
 Container ac44-mailpit-1 Creating 
 Container ac44-db-1 Creating 
 Container ac44-mailpit-1 Created 
 Container ac44-db-1 Created 
 Container ac44-api-1 Creating 
 Container ac44-api-1 Created 
 Container ac44-web-1 Creating 
 Container ac44-web-1 Created 
 Container ac44-db-1 Starting 
 Container ac44-mailpit-1 Starting 
 Container ac44-db-1 Started 
 Container ac44-db-1 Waiting 
 Container ac44-mailpit-1 Started 
 Container ac44-db-1 Healthy 
 Container ac44-api-1 Starting 
 Container ac44-api-1 Started 
 Container ac44-api-1 Waiting 
 Container ac44-api-1 Healthy 
 Container ac44-web-1 Starting 
 Container ac44-web-1 Started 
 Container ac44-mailpit-1 Waiting 
 Container ac44-api-1 Waiting 
 Container ac44-web-1 Waiting 
 Container ac44-db-1 Waiting 
 Container ac44-mailpit-1 Healthy 
 Container ac44-web-1 Healthy 
 Container ac44-db-1 Healthy 
 Container ac44-api-1 Healthy 
```

## docker compose ps
```
SERVICE   STATUS                    PORTS
api       Up 26 seconds (healthy)   0.0.0.0:3099->3000/tcp, [::]:3099->3000/tcp
db        Up 52 seconds (healthy)   0.0.0.0:55434->5432/tcp, [::]:55434->5432/tcp
mailpit   Up 49 seconds (healthy)   0.0.0.0:11026->1025/tcp, [::]:11026->1025/tcp, 0.0.0.0:18026->8025/tcp, [::]:18026->8025/tcp
web       Up 14 seconds             0.0.0.0:5199->5173/tcp, [::]:5199->5173/tcp
```

## Base migrada con datos de demo
```
 usuarios | puntos | rutas | envios | postgis 
----------+--------+-------+--------+---------
        3 |      8 |     3 |      3 | 3.4.3
(1 row)

```

## Accesos HTTP
```
api   /health -> {"status":"ok","servicio":"tracecore-api"}
web   / -> HTTP 200
mailpit UI -> HTTP 200
```
