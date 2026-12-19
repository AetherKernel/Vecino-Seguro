-- Reportes y corroboraciones (ADR-105).
-- Coordenadas en microgrados enteros y SIEMPRE truncadas a 4 decimales (~11 m): un multiplo de
-- 100 microgrados. La base rechaza cualquier valor mas preciso (nunca se guarda una coordenada exacta).
-- La sal del compromiso vive en la fila: al borrar la fila, el compromiso del registro queda inasociable.

CREATE TABLE reportes (
  id               text     PRIMARY KEY CHECK (length(id) BETWEEN 1 AND 128),
  categoria        text     NOT NULL CHECK (categoria IN ('actividad_sospechosa', 'infraestructura', 'sismo_sentido')),
  descripcion      text     NOT NULL,
  lat_micro        integer  NOT NULL CHECK (lat_micro BETWEEN -90000000 AND 90000000 AND lat_micro % 100 = 0),
  lng_micro        integer  NOT NULL CHECK (lng_micro BETWEEN -180000000 AND 180000000 AND lng_micro % 100 = 0),
  zona_id          text     NOT NULL,
  zona_nombre      text     NOT NULL,
  creado_en        bigint   NOT NULL CHECK (creado_en >= 0),
  autor_direccion  text     NOT NULL,
  autor_seudonimo  text     NOT NULL,
  content_hash     text     NOT NULL CHECK (content_hash ~ '^0x[0-9a-f]{64}$'),
  evidencia_cid    text,
  evidencia_bytes  bigint   CHECK (evidencia_bytes IS NULL OR evidencia_bytes >= 0),
  sal              bytea    NOT NULL CHECK (octet_length(sal) = 32),
  secuencia        bigint   NOT NULL UNIQUE REFERENCES registro_hashes (secuencia),
  CHECK ((evidencia_cid IS NULL) = (evidencia_bytes IS NULL))
);

CREATE INDEX reportes_creado_en_idx ON reportes (creado_en DESC, id);
CREATE INDEX reportes_autor_idx ON reportes (autor_direccion);

CREATE TABLE corroboraciones (
  reporte_id    text    NOT NULL REFERENCES reportes (id) ON DELETE CASCADE,
  corroborador  text    NOT NULL,
  creado_en     bigint  NOT NULL CHECK (creado_en >= 0),
  sal           bytea   NOT NULL CHECK (octet_length(sal) = 32),
  secuencia     bigint  NOT NULL UNIQUE REFERENCES registro_hashes (secuencia),
  PRIMARY KEY (reporte_id, corroborador)
);

CREATE INDEX corroboraciones_corroborador_idx ON corroboraciones (corroborador);
