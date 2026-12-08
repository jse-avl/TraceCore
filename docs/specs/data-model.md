# Modelo de datos

PostgreSQL 16 + PostGIS. Migración: `apps/api/db/migrations/001_init.sql`. Seed: `apps/api/db/seeds/001_demo.sql`.

```mermaid
erDiagram
  usuarios ||--o{ envios : "cliente_id"
  usuarios ||--o{ eventos : "operador_id"
  usuarios ||--o{ suscripciones_push : tiene
  rutas ||--o{ ruta_puntos : contiene
  puntos_control ||--o{ ruta_puntos : "forma parte"
  rutas ||--o{ envios : "ruta_id"
  envios ||--o{ eventos : registra
  puntos_control ||--o{ eventos : "en"
  envios ||--o{ alertas : genera
  eventos ||--o{ alertas : origina

  usuarios {
    uuid id PK
    text nombre
    text email UK
    text password_hash
    rol_usuario rol
    boolean activo
    timestamptz creado_en
  }
  puntos_control {
    uuid id PK
    text codigo UK
    text nombre
    geometry ubicacion "Point 4326"
    int radio_m
    boolean activo
  }
  rutas {
    uuid id PK
    text nombre
    boolean internacional
    geometry trayecto "LineString 4326"
  }
  ruta_puntos {
    uuid ruta_id PK_FK
    int orden PK
    uuid punto_control_id FK
    int tiempo_estimado_min
  }
  envios {
    uuid id PK
    text codigo UK "contenido del QR"
    uuid cliente_id FK
    uuid ruta_id FK
    estado_envio estado
    timestamptz eta
    timestamptz creado_en
  }
  eventos {
    uuid id PK
    uuid envio_id FK
    uuid punto_control_id FK
    uuid operador_id FK
    estado_envio estado
    geometry ubicacion "Point 4326"
    real precision_m
    timestamptz registrado_en
    timestamptz recibido_en
    text notas
  }
  alertas {
    uuid id PK
    uuid envio_id FK
    uuid evento_id FK
    tipo_alerta tipo
    severidad severidad
    text regla "BR-xx"
    text mensaje
    estado_alerta estado
    timestamptz creada_en
    timestamptz resuelta_en
    timestamptz notificada_correo_en "RNF-02"
    timestamptz notificada_push_en "RNF-02"
    int intentos_notificacion
  }
  suscripciones_push {
    uuid id PK
    uuid usuario_id FK
    text fcm_token UK
    text plataforma
    timestamptz creada_en
  }
```

## Notas

- `eventos` solo contiene eventos **aceptados** (BR-12/BR-16); los rechazos quedan como `alertas` con `evento_id` nulo y la regla que los originó.
- `envios.estado` es el estado actual denormalizado, actualizado con cada evento aceptado.
- Índices GiST sobre las columnas de geometría; índice `(envio_id, registrado_en)` para el historial.
