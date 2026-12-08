-- TraceCore: esquema inicial (ver docs/specs/data-model.md)
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE rol_usuario   AS ENUM ('operador', 'supervisor', 'cliente');
CREATE TYPE estado_envio  AS ENUM ('CREADO','RECOLECTADO','EN_TRANSITO','EN_ADUANA','EN_DISTRIBUCION','ENTREGADO');
CREATE TYPE tipo_alerta   AS ENUM ('RETRASO','DESVIO','INCONSISTENCIA');
CREATE TYPE severidad     AS ENUM ('baja','media','alta');
CREATE TYPE estado_alerta AS ENUM ('abierta','reconocida','resuelta');

CREATE TABLE usuarios (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre        text NOT NULL,
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  rol           rol_usuario NOT NULL,
  activo        boolean NOT NULL DEFAULT true,
  creado_en     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE puntos_control (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo    text NOT NULL UNIQUE,
  nombre    text NOT NULL,
  ubicacion geometry(Point, 4326) NOT NULL,
  radio_m   integer NOT NULL DEFAULT 200 CHECK (radio_m > 0),
  activo    boolean NOT NULL DEFAULT true
);
CREATE INDEX puntos_control_ubicacion_gix ON puntos_control USING gist (ubicacion);

CREATE TABLE rutas (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre        text NOT NULL,
  internacional boolean NOT NULL DEFAULT false,
  trayecto      geometry(LineString, 4326)
);
CREATE INDEX rutas_trayecto_gix ON rutas USING gist (trayecto);

CREATE TABLE ruta_puntos (
  ruta_id            uuid NOT NULL REFERENCES rutas(id) ON DELETE CASCADE,
  orden              integer NOT NULL CHECK (orden >= 1),
  punto_control_id   uuid NOT NULL REFERENCES puntos_control(id),
  tiempo_estimado_min integer NOT NULL DEFAULT 0 CHECK (tiempo_estimado_min >= 0),
  PRIMARY KEY (ruta_id, orden),
  UNIQUE (ruta_id, punto_control_id)
);

CREATE TABLE envios (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo     text NOT NULL UNIQUE,
  cliente_id uuid NOT NULL REFERENCES usuarios(id),
  ruta_id    uuid NOT NULL REFERENCES rutas(id),
  estado     estado_envio NOT NULL DEFAULT 'CREADO',
  eta        timestamptz,
  creado_en  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX envios_cliente_idx ON envios (cliente_id);
CREATE INDEX envios_estado_idx ON envios (estado);

CREATE TABLE eventos (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  envio_id         uuid NOT NULL REFERENCES envios(id) ON DELETE CASCADE,
  punto_control_id uuid NOT NULL REFERENCES puntos_control(id),
  operador_id      uuid NOT NULL REFERENCES usuarios(id),
  estado           estado_envio NOT NULL,
  ubicacion        geometry(Point, 4326) NOT NULL,
  precision_m      real,
  registrado_en    timestamptz NOT NULL,
  recibido_en      timestamptz NOT NULL DEFAULT now(),
  notas            text
);
CREATE INDEX eventos_envio_tiempo_idx ON eventos (envio_id, registrado_en);
CREATE INDEX eventos_ubicacion_gix ON eventos USING gist (ubicacion);

CREATE TABLE alertas (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  envio_id    uuid NOT NULL REFERENCES envios(id) ON DELETE CASCADE,
  evento_id   uuid REFERENCES eventos(id) ON DELETE SET NULL,
  tipo        tipo_alerta NOT NULL,
  severidad   severidad NOT NULL DEFAULT 'media',
  regla       text NOT NULL CHECK (regla ~ '^BR-[0-9]{2}$'),
  mensaje     text NOT NULL,
  estado      estado_alerta NOT NULL DEFAULT 'abierta',
  creada_en   timestamptz NOT NULL DEFAULT now(),
  resuelta_en timestamptz,
  notificada_correo_en timestamptz,   -- RNF-02 / AC-34
  notificada_push_en   timestamptz,   -- RNF-02 / AC-64
  intentos_notificacion integer NOT NULL DEFAULT 0
);
CREATE INDEX alertas_estado_idx ON alertas (estado, creada_en DESC);
CREATE INDEX alertas_envio_idx ON alertas (envio_id);

CREATE TABLE suscripciones_push (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  fcm_token  text NOT NULL UNIQUE,
  plataforma text NOT NULL DEFAULT 'web',
  creada_en  timestamptz NOT NULL DEFAULT now()
);
