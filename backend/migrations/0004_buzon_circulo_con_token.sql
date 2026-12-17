-- Buzon del circulo con invitacion, token de escritura y revocacion persistente (ADR-107).
-- Reemplaza la tabla de la 0003: aun no se habia desplegado en ningun entorno, asi que no hay datos que conservar.
--
-- Una fila nace al registrar la invitacion de quien observa. La primera escritura valida "reclama" el buzon
-- guardando el SHA-256 (hex) del token de escritura; el token en claro nunca llega a la base. La revocacion
-- borra el sobre y deja `revocado = true`, que sobrevive a la caducidad del sobre. La fila entera se borra
-- tras 30 dias sin actividad (la limpieza la hace el servidor).

DROP TABLE buzon_circulo;

CREATE TABLE buzon_circulo (
  vinculo_id            text     PRIMARY KEY CHECK (length(vinculo_id) BETWEEN 1 AND 256),
  token_hash            text     CHECK (token_hash IS NULL OR token_hash ~ '^[0-9a-f]{64}$'),
  invitacion_expira_en  bigint   NOT NULL,
  revocado              boolean  NOT NULL DEFAULT false,
  -- El sobre llega cifrado desde el telefono: el servidor guarda bytes que no puede leer.
  iv                    text,
  datos                 text,
  publicado_en          bigint,
  sobre_expira_en       bigint,
  ultima_actividad      bigint   NOT NULL,
  CHECK ((iv IS NULL) = (datos IS NULL) AND (iv IS NULL) = (publicado_en IS NULL) AND (iv IS NULL) = (sobre_expira_en IS NULL)),
  CHECK (revocado = false OR iv IS NULL)
);

CREATE INDEX buzon_circulo_actividad_idx ON buzon_circulo (ultima_actividad);
