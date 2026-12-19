-- Registro encadenado por hashes (ADR-105). Solo se agrega: nunca se edita ni se borra.
-- No guarda datos personales ni coordenadas: solo secuencia, tipo, compromiso, hashes y hora.

CREATE TABLE registro_hashes (
  secuencia      bigint  PRIMARY KEY CHECK (secuencia >= 1),
  tipo           text    NOT NULL CHECK (tipo IN ('reporte', 'corroboracion', 'supresion')),
  compromiso     text    NOT NULL CHECK (compromiso ~ '^0x[0-9a-f]{64}$'),
  hash_anterior  text    NOT NULL CHECK (hash_anterior ~ '^0x[0-9a-f]{64}$'),
  hash_entrada   text    NOT NULL UNIQUE CHECK (hash_entrada ~ '^0x[0-9a-f]{64}$'),
  registrado_en  bigint  NOT NULL CHECK (registrado_en >= 0)
);

COMMENT ON TABLE registro_hashes IS
  'Cadena de hashes publica. hash_entrada = SHA-256(hash_anterior || tipo || compromiso || registrado_en), codificacion en backend/src/db/registro.ts.';

-- Defensa en profundidad: ni siquiera el servidor puede reescribir la cadena por error.
CREATE FUNCTION registro_hashes_solo_anexar() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'registro_hashes es de solo anexar (% no permitido)', TG_OP
    USING ERRCODE = 'integrity_constraint_violation';
END;
$$;

CREATE TRIGGER registro_hashes_sin_cambios
  BEFORE UPDATE OR DELETE ON registro_hashes
  FOR EACH ROW EXECUTE FUNCTION registro_hashes_solo_anexar();

CREATE TRIGGER registro_hashes_sin_vaciado
  BEFORE TRUNCATE ON registro_hashes
  FOR EACH STATEMENT EXECUTE FUNCTION registro_hashes_solo_anexar();
