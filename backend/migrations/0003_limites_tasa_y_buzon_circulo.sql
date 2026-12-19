-- Limites de frecuencia globales (cierra R-07) y buzon del circulo con caducidad (reemplaza a Upstash).

CREATE TABLE limites_tasa (
  clave           text    PRIMARY KEY,
  ventana_inicio  bigint  NOT NULL,
  expira_en       bigint  NOT NULL,
  conteo          integer NOT NULL CHECK (conteo >= 0)
);

CREATE INDEX limites_tasa_expira_idx ON limites_tasa (expira_en);

-- El sobre llega cifrado desde el telefono: el servidor guarda bytes que no puede leer.
CREATE TABLE buzon_circulo (
  vinculo_id    text    PRIMARY KEY CHECK (length(vinculo_id) BETWEEN 1 AND 256),
  iv            text    NOT NULL,
  datos         text    NOT NULL,
  publicado_en  bigint  NOT NULL,
  expira_en     bigint  NOT NULL
);

CREATE INDEX buzon_circulo_expira_idx ON buzon_circulo (expira_en);
