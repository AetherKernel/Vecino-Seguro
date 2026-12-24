# 01 · Lógica

> Actualizado: 2026-12-22. Las reglas con su código y sus tests están en el índice
> [docs/ARQUITECTURA.md](../docs/ARQUITECTURA.md) y las reglas de producto vigentes en [CLAUDE.md](../CLAUDE.md).
> Esta pestaña guarda solo las invariantes que ningún archivo concentra.

## Invariantes

- La identidad real nunca se muestra a la red: el alias público se deriva de la cuenta (`src/lib/identidad.ts`).
- Las coordenadas se redondean a 3 decimales (~110 m) antes de guardarse, mostrarse o enviarse (`src/lib/geo.ts`, ADR-115); el mapa reparte en ~20 m los avisos que comparten celda solo para dibujarlos.
- La evidencia pierde sus metadatos y se comprime en el dispositivo antes de subir (ADR-056, `src/lib/imagen.ts`).
- `main` no ancla en la cadena pública (ADR-114: `CONFIG.modoCadena` es siempre «simulado», NEXT_PUBLIC_CHAIN_MODE no se lee) y no envía avisos a ninguna autoridad (ADR-116: `/api/escalamiento` responde 410). Un test recorre `src/components` y `src/lib` y falla si algo vuelve a llamarla.
- Solo un envío real y aceptado se presenta como aviso a la autoridad; si no, la pantalla lo niega y ofrece llamar (ADR-111).
- El servidor del círculo solo ve sobres cifrados; la clave viaja en el fragmento del enlace.
- Aceptar compartir la ubicación pide el permiso del navegador en ese mismo toque; la pantalla solo dice «Compartes tu ubicación» si ya salió una posición (`estadoDeCompartir`, `src/lib/circulo-compartir.ts`), y si está bloqueada explica cómo activarla. Un teléfono del Círculo solo se guarda si sirve para llamar (`validarTelefono`).
- «Borrar mis datos» no crea alias ni clave nuevos mientras esa pantalla está abierta (`debeCrearIdentidad`).
- Los textos visibles van en español de vecino, con tildes y eñes, sin siglas del equipo (ADR, huella, sobre, 0x…). `src/textos-con-tilde.test.ts` lee los textos del código y falla si vuelve una palabra común sin tilde; una palabra nueva mal escrita se agrega a su lista. Los códigos del registro de un aviso van plegados en «Datos del registro».
- Lo simulado se etiqueta dentro del producto.
- La portada solo promete lo que existe: llamar al 105, 116 y 106, hospitales cerca, sismos del IGP, el Círculo con la app abierta y reportar con el aviso guardado en el teléfono. No promete avisar a la policía, alertas con la app cerrada ni que los vecinos vean tu aviso (eso depende de la red compartida, que no está activa). `src/app/textos-publicos.test.ts` falla si vuelven la cadena, la red de pruebas o cifras sin fuente.
- «Tu zona» cuenta avisos de los últimos 7 días sin calificar la zona: no cuenta los de demostración (`esSemilla`), muestra confirmaciones solo con 3 o más avisos y la tendencia solo con 5 o más en cada semana, y dice que son datos de este teléfono (`src/lib/zona-resumen.ts`). El distrito se elige de una lista y se guarda en el teléfono.
- Decisión de producto de José (2026-12-21): reportar y el Círculo siguen pidiendo entrar con Google. El botón dice «Reportar un aviso» y la puerta explica el motivo; el correo no se publica ni llega a la red (solo se muestra a quien entró, en Cuenta).
- Lo que `/privacidad`, `/acerca` y `/borrar-cuenta` dicen de los datos sale de un solo módulo (`src/lib/privacidad-datos.ts`). Los reportes viven en el teléfono; el Círculo (`/api/circulo`, sobres de 60 a 900 s) pasa por el servidor y las páginas lo dicen. Lo que se envió antes de ADR-114 y ADR-116 (anclaje en Arbitrum Sepolia, envíos a `/api/escalamiento`) no se puede borrar y se declara en `LO_ANTERIOR_A_ESTA_VERSION`. `src/lib/privacidad-datos.test.ts` falla si una pantalla vuelve a decir «no en un servidor nuestro».
- Todo lo que la app guarda en el navegador lleva el prefijo `vecino-seguro:`; «Borrar mis datos» (`/borrar-cuenta`, Cuenta) lo quita por prefijo (`src/lib/datos-locales.ts`).
- La política anti-Sybil se aplica en el cliente y en los contratos con las mismas constantes
  (`src/lib/antisybil-contratos.test.ts`).
- Accesibilidad (QA): la hoja de detalle retiene el foco y lo devuelve al cerrar; el mapa trae botones + y − de 44 px; hay un «Saltar al contenido» (`#contenido`); al cambiar de paso en Reportar el foco va al paso nuevo; quitar un contacto, vaciar el Círculo y dejar de compartir piden confirmar (`BotonConfirmar`); a 200 % de letra la barra de pestañas y las categorías no desbordan. `src/components/qa-estreno.test.ts` lo fija.
- El enlace de tráfico usa el distrito que el vecino eligió en Inicio (`centroParaTrafico(coordenada, distrito)`); sin elección usa el GPS, y sin GPS el centro de Lima.
- Los nombres de `src/data/hospitales.json` llevan tilde: `scripts/tildes-hospitales.mjs` (lo usa `generar-hospitales.mjs`) se la devuelve a las palabras de su lista, porque RENIPRESS los publica sin tildes; `src/textos-con-tilde.test.ts` falla si vuelven «Rimac», «Ancon», «Clinica»… `/reportar`, `/cuenta` y `/circulo` llevan `noindex`.
- Los botones de acciones que no se deshacen (`BotonConfirmar`) no pierden el foco: al preguntar va a «No, volver», al cancelar vuelve al botón y al confirmar pasa al contenido; «Dejar de compartir» dice que se cortó, y el panel del código dice cuándo aceptan la invitación. El chip del mapa para sismos se llama «Sentido por vecinos»: cuenta avisos de vecinos, no los sismos del IGP.
- El aviso «Reporte cerca de…» solo ofrece «Llamar» si el contacto tiene teléfono; si no, dice que se le avise por otro medio. «Borrar mis datos de este teléfono» conserva el foco como `BotonConfirmar`. En los chips del mapa, el de sismos se lee «Sentido» con el nombre completo en su etiqueta accesible.
- Los tres números de emergencia (`TELEFONOS_EMERGENCIA`, vía `LlamadaUrgente`) están al abrir Reportar —en el paso de categoría y, sin sesión, en la puerta de acceso antes del botón de Google— y en `error.tsx` y `not-found.tsx`; `global-error.tsx`, que reemplaza `<html>`, usa enlaces `tel:` con estilos en línea (≥44 px, blanco sobre #d63636). No dicen que la app avise a nadie. `emergencia-en-pantallas.test.ts` lo guarda.
