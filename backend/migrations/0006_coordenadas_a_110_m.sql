-- ADR-115 aplicado tambien en la base: las coordenadas de `reportes` se guardan redondeadas a 3 decimales
-- (~110 m), no a 4 (~11 m) como exigia la migracion 0002 (multiplo de 100 microgrados). Ahora el multiplo es de
-- 1000 microgrados. La API ya redondea al entrar (truncarCoordenada); esto hace que la base lo rechace aunque
-- alguien escriba SQL a mano o un cambio futuro se salte la API.
--
-- La restriccion de 0002 (multiplo de 100) queda: todo multiplo de 1000 lo es, asi que no estorba y la
-- migracion aplicada no se edita. Si hubiera filas con 4 decimales esta migracion falla a proposito en lugar de
-- dejarlas pasar: no hay base desplegada ni datos reales, y una fila antigua no se puede redondear porque su
-- `content_hash` y el registro de solo anexar la citan.

ALTER TABLE reportes
  ADD CONSTRAINT reportes_lat_micro_110m CHECK (lat_micro % 1000 = 0),
  ADD CONSTRAINT reportes_lng_micro_110m CHECK (lng_micro % 1000 = 0);
