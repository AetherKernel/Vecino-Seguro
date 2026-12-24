# 01 · Lógica

> Actualizado: 2026-12-24. Las reglas con su código y sus tests están en el índice
> [docs/ARQUITECTURA.md](../docs/ARQUITECTURA.md) y las reglas de producto vigentes en [CLAUDE.md](../CLAUDE.md).
> Esta pestaña guarda solo las invariantes que ningún archivo concentra.

## Invariantes

- La identidad real nunca se muestra a la red: el alias público se deriva de la cuenta (`src/lib/identidad.ts`).
- El autor, la hora, la zona y el hash de un reporte los fija el servidor desde la sesión; el cliente no los elige.
- La API nunca devuelve direcciones seudónimas: entrega alias, conteos, `esMio` y `corroboradoPorMi`.
- Las coordenadas se redondean a 3 decimales (~110 m) antes de salir del dispositivo y el servidor las vuelve a redondear al entrar (la del aviso y la de quien confirma); la base lo exige con un CHECK (migración 0006) y el repositorio en memoria igual (ADR-115) (`src/lib/geo.ts`, `estaRedondeada`).
- La evidencia pierde sus metadatos y se comprime en el dispositivo antes de subir (ADR-056, `src/lib/imagen.ts`).
- Lo que se escala a la autoridad no lleva identidad: hash, categoría, zona y coordenada truncada.
- Solo un envío real y aceptado se presenta como aviso a la autoridad; si no, la pantalla lo niega y ofrece llamar (ADR-111).
- Para reportar solo son obligatorias la categoría y la ubicación; el texto puede ir vacío (ADR-011).
- Sin GPS no se publica en un punto aproximado: «Usar ubicación de demo» solo existe con los datos de demo activos (`CONFIG.datosDemo`).
- El servidor del círculo solo ve sobres cifrados; la clave viaja en el fragmento del enlace. Escribir y revocar
  exigen un HMAC derivado de esa clave; una invitación sin aceptar caduca en 24 h como máximo (ADR-107).
- Cada sobre de posición del círculo lleva atado su vínculo (AAD de AES-GCM): fuera de su vínculo no se abre (ADR-117).
- El registro por hashes es de solo anexar y no lleva datos personales; borrar un reporte elimina su sal (ADR-105).
- El servidor del círculo solo ve sobres cifrados; la clave viaja en el fragmento del enlace.
- Aceptar compartir la ubicación pide el permiso del navegador en ese mismo toque; la pantalla solo dice «Compartes tu ubicación» si ya salió una posición (`estadoDeCompartir`, `src/lib/circulo-compartir.ts`), y si está bloqueada explica cómo activarla. Un teléfono del Círculo solo se guarda si sirve para llamar (`validarTelefono`).
- «Borrar mis datos» no crea alias ni clave nuevos mientras esa pantalla está abierta (`debeCrearIdentidad`).
- Lo simulado se etiqueta dentro del producto.
- El mapa base lo sirve un tercero que ve la zona que se mira y la IP; los avisos nunca viajan a ese servidor. Si falla, los avisos siguen en la lista (ADR-119).
- Un estilo de la app es solo datos validados (hex estricto, contraste 4.5:1, 7:1 en Alto contraste, lista cerrada de
  mapas base); nunca CSS, HTML ni scripts. Los botones 105/116/106, los colores de las categorías, los textos legales y el
  logo los fija el sistema y ningún estilo los cambia. Un estilo que no valida no se carga y se usa Noche (ADR-118,
  `src/lib/estilos/`).
- La app no ofrece avisar a Serenazgo, Policía o Ambulancia: solo los números 105, 116 y 106. El interruptor
  `AVISO_A_AUTORIDAD_ACTIVO` del backend está en `false` y `/api/escalamiento` responde 410 (ADR-116).
- Un estilo propio (editor de Cuenta → Estilos, tres decisiones y «Ajustes avanzados») pasa el mismo validador y además la paleta del mapa: si sus nombres,
  calles o avisos no se leen en el mapa, no se guarda. Vive solo en el teléfono (máx. 5) y «Borrar mis datos» lo borra
  (ADR-121). No hay galería ni intercambio de estilos.
- La política anti-Sybil la usan el cliente (aviso previo) y el backend (decide) desde las mismas funciones
  (`src/lib/antisybil.ts`).
- Revisión de QA (grupos B–D, portada desde el estreno): `src/textos-con-tilde.test.ts` falla si vuelven palabras comunes sin tilde; `/arquitectura` no se enlaza, es `noindex` y no está en el sitemap; hay «Saltar al contenido»; Reportar mueve el foco al paso nuevo; quitar un contacto, vaciar el Círculo y dejar de compartir piden confirmar (`BotonConfirmar`); un contacto agregado a mano se muestra como simulado; el enlace de tráfico usa el distrito elegido en Inicio. `src/components/qa-estreno.test.ts` lo fija.
- Los nombres de `src/data/hospitales.json` llevan tilde: `scripts/tildes-hospitales.mjs` (lo usa `generar-hospitales.mjs`) se la devuelve a las palabras de su lista, porque RENIPRESS los publica sin tildes; `src/textos-con-tilde.test.ts` falla si vuelven. `/reportar`, `/cuenta` y `/circulo` llevan `noindex`.
- Los botones de acciones que no se deshacen (`BotonConfirmar`) no pierden el foco: al preguntar va a «No, volver», al cancelar vuelve al botón y al confirmar pasa al contenido; «Dejar de compartir» dice que se cortó, y el panel del código dice cuándo aceptan la invitación. El chip del mapa para sismos se llama «Sentido por vecinos»: cuenta avisos de vecinos, no los sismos del IGP.
- «Borrar mi cuenta» borra además todo lo que la app guardó en el teléfono (claves `vecino-seguro:`: alias, clave, Círculo, estilo) y no crea otra identidad mientras se está en `/borrar-cuenta`, pero sí carga la que ya exista (`cargarIdentidadExistente`) para saber de quién son los datos aunque la pantalla se abra de una vez (V2-030). Si no hay nada guardado ni sesión (`hayDatosLocales`, que no cuenta las listas vacías `[]`), la pantalla lo dice en vez de dejar el botón apagado; si el navegador no deja mirar, deja el botón. La confirmación cambia con el modo y nombra el Círculo y el alias (`textoConfirmarBorrado`). «Reiniciar datos de demostración» solo aparece con datos de demostración. El recuadro del mapa muestra «Cargando mapa…» hasta que el estilo dibuja; el mapa ligero (Leaflet) tiene +/− de 44 px. El comprobante del reporte guardado va plegado en «Datos del registro».
- El aviso «Reporte cerca de…» solo ofrece «Llamar» si el contacto tiene teléfono; si no, dice que se le avise por otro medio. «Borrar mi cuenta» conserva el foco como `BotonConfirmar`. En los chips del mapa, el de sismos se lee «Sentido» con el nombre completo en su etiqueta accesible.
- Mapa: la tarjeta «No pudimos cargar el mapa» se quita sola si el mapa termina de dibujar y deja libres los botones +/−; el enlace de tráfico sigue al distrito buscado en el propio mapa. En el mapa ligero (Leaflet) los avisos y los enlaces de atribución tienen 44 px de área de toque.
- Círculo sin canal: al abrir «Mostrar mi código» se consulta `/api/salud`; si no hay backend (404) el aviso informativo va arriba y «Generar código» queda desactivado con su motivo, para no dejar contactos «Esperando» sin fin. Mapa: enlace «Ir a la lista de avisos» (visible al enfocar) y región nombrada, porque los avisos del canvas no son enfocables y la lista es la alternativa completa; en pantallas bajas (≤500 px de alto) los dos renglones de filtros van lado a lado; los textos de MapLibre (`locale`), la atribución («Datos de») y el botón oculto de Base UI están en español.
- Cortar un vínculo no pasa inadvertido: el consentimiento y la pregunta de «Dejar de compartir» dicen que la otra persona verá que se dejó de compartir (un test impide «sin avisar» en el código). Si el mapa base falla, la capa «Cargando mapa…» deja de anunciarse y los controles +/−/norte no se ofrecen hasta que el mapa dibuja; los enlaces de la atribución de MapLibre miden 44 px.
- Mapa en pantallas bajas (≤500 px de alto): los filtros y los controles +/−/norte van en fila y no se montan sobre «Mostrar mi ubicación» ni salen del recuadro.
- Los tres números de emergencia (`TELEFONOS_EMERGENCIA`, vía `LlamadaUrgente`) están al abrir Reportar —en el paso de categoría y, sin sesión, en la puerta de acceso antes del botón de Google— y en `error.tsx` y `not-found.tsx`; `global-error.tsx`, que reemplaza `<html>`, usa enlaces `tel:` con estilos en línea (≥44 px, blanco sobre #b3261e con borde #ffd0cc, los colores de emergencia fijos de todos los estilos). No dicen que la app avise a nadie. `emergencia-en-pantallas.test.ts` lo guarda. Con letra grande la rejilla baja de 3 columnas a 2 (`auto-fit`, mínimo 4,25 rem) en vez de desbordar «Bomberos»; en el error y la 404 los números van justo después del título; `global-error` lleva `viewport` y `title` (V2-024, 025, 027).
- `/privacidad`, `/terminos` y `/borrar-cuenta` salen de `src/lib/privacidad-datos.ts`: hechos (no texto legal) según `CONFIG.modoRegistro` —sin backend los avisos se quedan en el teléfono; con `api` van al servidor y se nombra al servidor y al IGP—, lo que no se borra, «Lo que pasó antes de esta versión» (Arbitrum Sepolia y `/api/escalamiento`, que no se pueden borrar) y las fuentes/licencias de los hospitales en Términos. Las dos páginas legales siguen marcadas «Borrador en revisión legal». Landing, Inicio, Tu zona y la pantalla de error no afirman dónde viven los avisos sin mirar el modo (`src/app/textos-por-modo.test.ts`); `sin-recompensas.test.ts` vigila que la UI no hable de recompensas.
- Los controles del mapa (zoom y brújula) van en columna (`top-28`) y pasan a una fila anclada abajo, justo encima de «Mostrar mi ubicación», cuando la columna no cabe: `controlesEnFila(alto del mapa, rem)` en `src/lib/mapa/controles.ts` (teléfono acostado o letra al 200 %; V2-022). La atribución del mapa se traduce en el propio control (`observarAtribucion`), y un estilo precargado que falló no se guarda en la caché, así «Reintentar» vuelve a precargar (V2-023).
- Con letra al 200 % el chip «Ubicación bloqueada» tiene ancho máximo y baja de renglón (no pisa el botón de ubicación) y la cabecera del detalle deja bajar la categoría y la zona en vez de cortarlas. Si el tamaño de letra cambia con el mapa abierto, los controles +/−/norte se recolocan: una sonda de 1 rem fuera de la vista avisa a `ControlesMapa` (V2-022).
- Una variable `NEXT_PUBLIC_*` cuyo nombre parezca un secreto hace fallar el preflight, también en español (`CLAVE`, `CONTRASENA`, además de `SECRET`, `PASSWORD`, `_TOKEN`…): una clave que de verdad deba ir en el navegador es una excepción explícita que aprueba una persona, no un nombre que esquiva el patrón (`scripts/reglas-env.mjs`).
