-- Consentimiento y denuncias (ADR-108). Ninguno de los dos entra en registro_hashes.
-- La cola de moderacion es la tabla `denuncias`; la revision es manual.

ALTER TABLE reportes ADD COLUMN oculto boolean NOT NULL DEFAULT false;

-- Una fila por persona: la ultima version aceptada y sus dos casillas opcionales.
CREATE TABLE consentimientos (
  autor_direccion   text     PRIMARY KEY,
  version_terminos  text     NOT NULL,
  aceptado_en       bigint   NOT NULL CHECK (aceptado_en >= 0),
  notificaciones    boolean  NOT NULL DEFAULT false,
  correo_novedades  boolean  NOT NULL DEFAULT false
);

-- El CHECK del motivo repite MOTIVOS_DENUNCIA de src/lib/api/contrato.ts (hay una prueba que los compara).
CREATE TABLE denuncias (
  reporte_id   text    NOT NULL REFERENCES reportes (id) ON DELETE CASCADE,
  denunciante  text    NOT NULL,
  motivo       text    NOT NULL CHECK (motivo IN ('falso_o_enganoso', 'datos_personales', 'ofensivo_o_violento', 'spam', 'otro')),
  detalle      text    CHECK (detalle IS NULL OR char_length(detalle) <= 280),
  creado_en    bigint  NOT NULL CHECK (creado_en >= 0),
  PRIMARY KEY (reporte_id, denunciante)
);

CREATE INDEX denuncias_denunciante_idx ON denuncias (denunciante);
