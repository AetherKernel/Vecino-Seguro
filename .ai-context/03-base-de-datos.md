# 03 · Base de datos

> Actualizado: 2026-12-29

## Motor y migraciones

Postgres 16 (SQL estándar). Migraciones en `backend/migrations/` (archivos numerados), solo avanzan; las aplica
`backend/src/db/migraciones.ts` con candado y suma SHA-256 (editar una aplicada aborta). No hay ninguna base desplegada:
en local se usa `docker compose` o un Postgres propio.

Conexión (ADR-124): la API no usa nada que dependa de la sesión de Postgres (candados de sesión, `SET`, `LISTEN`), así
que funciona detrás de PgBouncer en modo transacción. Migrar y sembrar usan la dirección directa y rechazan la agrupada
de Neon (`backend/src/db/conexion-directa.ts`). Pool en el contenedor (`POOL_CONTENEDOR`, ADR-153): 5
conexiones por instancia, 3 s de espera por una libre y 5 s por consulta. `db-g1-small` admite 50 y 3 son de superusuarios;
al desplegar conviven dos revisiones, así que el tope de instancias (4 en Terraform, 3 en `prod`) lo comprueba
`backend/src/conexiones.test.ts`. En funciones (`POOL_FUNCIONES`): 4 por instancia, con 10 s de espera máxima.

Pruebas de integración: con `DATABASE_URL_PRUEBAS` (local y CI) o, contra una rama temporal de Neon,
`backend/scripts/pruebas-bd.mjs`. `exigirBaseDePruebas` rechaza la base de Ensayo.

## Tablas

| Tabla | Qué guarda | Privacidad |
|---|---|---|
| `reportes` | reporte, coordenada en microgrados, alias y dirección seudónima, `content_hash`, sal, `oculto` | solo coordenadas redondeadas a 3 decimales, ~110 m (CHECK de las migraciones 0002 y 0006, ADR-115); se borra de verdad |
| `corroboraciones` | quién confirmó, cuándo, sal | una por persona y reporte; cascada |
| `registro_hashes` | secuencia, tipo, compromiso, hashAnterior, hashEntrada, hora | sin datos personales ni coordenadas; solo anexar (triggers) |
| `consentimientos` | versión aceptada, fecha y dos casillas opcionales (ADR-108) | se borra con la cuenta |
| `denuncias` | quién denunció, motivo, detalle, fecha; 3 denunciantes distintos ocultan el reporte | cascada con el reporte; las hechas se borran con la cuenta |
| `limites_tasa` | contadores de frecuencia globales, salvo los topes de lectura por IP, que van en memoria (ADR-155) | la IP solo como huella |
| `buzon_circulo` | invitación, hash del token de escritura, sobre cifrado con caducidad, revocado (ADR-107) | el servidor no puede leer el sobre; fila borrada a los 30 días sin actividad |
| `schema_migrations` | versiones aplicadas | la crea el runner |

## Registro encadenado (ADR-105)

`compromiso = SHA-256(sal‖contenido)` y `hashEntrada = SHA-256(hashAnterior‖tipo‖compromiso‖registradoEn)`, con campos
de largo fijo; la primera entrada usa 0x y 64 ceros. Codificación exacta y verificador: `backend/src/db/registro.ts`.
Borrar un reporte o una cuenta elimina filas y sales y anexa una sola entrada `supresion`. Las escrituras del registro van
de una en una (candado de transacción), también entre instancias: un aviso y todas sus confirmaciones automáticas entran
juntos (ADR-163). Los límites y las coincidencias se deciden con ese candado ya tomado, con la regla de `src/lib/antisybil.ts` (ADR-166).

## Fuera de la base

| Dónde | Qué guarda |
|---|---|
| `localStorage` | vínculos y claves del círculo, por cuenta (`vecino-seguro:circulo:v1:<dirección>`, `…circulo-otorgados:v1:<dirección>`, `…circulo-avisados:v1:<dirección>`; sin dirección son de antes de ADR-139 o, los contactos y avisos, de cuando no hay login; `…circulo-ajenos:v1:<dirección>` guarda los ids de los contactos sin cuenta que esa cuenta dijo que no son suyos), las frases del Mapa ya cerradas (`vecino-seguro:mapa-plazos-cerrados:v1`: hora de fin del plazo y código interno del contacto), preferencias (estilo elegido y estilos propios: `vecino-seguro:estilo:v1`, `vecino-seguro:estilos-propios:v1`); en modo `simulado`, también los reportes (`vecino-seguro:registro-local:v2`; la versión anterior usaba `vecino-seguro:reportes:v1`, y `src/lib/registro/local.ts` une a v2 lo que encuentre ahí, por si un Instant Rollback a esa versión publicó algo) |
| `localStorage`, unos minutos | lo que cruza la entrada con Google (ADR-176): `vecino-seguro:codigo-por-crear` (nombre y teléfono de un contacto, con su cuenta), `…aviso-antes-de-google` (id de un aviso) e `…invitacion-pendiente` (el enlace de invitación y, leído con sesión, la dirección seudónima de la cuenta). Si vence sin decidirse queda `…invitacion-vencida` (su hora y esa dirección, sin el enlace), como mucho una hora. Valen 10 minutos y un solo uso (la invitación, hasta aceptar los Términos y leerla, o decidir); las vencidas se quitan al cargar la app y todas al cerrar sesión |
| `localStorage`, una hora | por qué sismos ya vibró el teléfono, `vecino-seguro:sismos-alarmados:v2` (ADR-177): id y hora de cada sismo. Deja de valer una hora después del sismo y se borra al abrir Inicio |
| Cookie de Auth.js | sesión de Google (cifrada) |
| IPFS | evidencia sin metadatos (hoy simulado) |
