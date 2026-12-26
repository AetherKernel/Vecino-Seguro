# Motion y Mapa · cómo retomarlo · v0.1 (pausa del 26 dic 2026)

> Las ramas `feat/vs-23-motion-mapa` y `wip/vs-23-motion-resto` no están en GitHub: todo su contenido está en `JoseFlores`.

## Dónde está cada cosa

| Rama | Commit | Qué trae | Estado |
|---|---|---|---|
| `staging` (PR 71) | `0caa508` | Base de Motion, hoja de detalle, cambio de pantalla, foco tras «Reintentar», Mapa sin ceros falsos | Publicado en Ensayo. 1238 pruebas en verde |
| `feat/vs-23-motion-mapa` | `eba3151` | Lo anterior, más los filtros que se deslizan y la lista que se reacomoda | 1245 en verde. Visto en la app a 360 y 375 px |
| `wip/vs-23-motion-resto` | `6c12a5d` | Lo anterior, más listas y tarjetas, pasos de Reportar y capas del Mapa | 1264 en verde. **Nadie lo ha visto en la app** |

Cada rama contiene a la de arriba. La decisión es el ADR-143, en estado «propuesta».

## Por dónde seguir

1. **Mirar `wip/vs-23-motion-resto` en pantalla,** pieza por pieza y en este orden: Mapa, listas, Reportar. Un build con peso por ruta antes de publicarla.
2. **V2-094 de QA:** el segundo toque de un doble toque cae en el 116 o en «Reportar este aviso». Va primero de los fallos.
3. **Mapa, lo decidido y sin escribir:**
   - Grupos hasta zoom 16 (`clusterMaxZoom`, hoy 14).
   - Margen de cámara con `padding` de MapLibre: arriba el alto real de los filtros, abajo el de los créditos (unos 36 px), y otra vez al cambiar de tamaño. Con `offset` no sirve: al saltar después de arrastrar, el mapa se movería.
   - «Ver en el mapa» en la hoja: la cierra, sube al mapa y deja el aviso marcado en zoom 16.
   - Lista y mapa que se responden: anillo en el punto de la fila que se señala. `ListaPorPartes` ya acepta `onSenalar`; falta conectarlo en `MapaReportes`, `MapaMapLibre` y `MapaLeaflet`.
4. **La lista de QA** (`qa-mapa-1-a-5.md` y `qa-mapa-6-a-15.md`). Lo que cambie qué ve el vecino va como ADR-144. Orden y límites que fijó la sesión General:
   - **Primero:** la 4 completa y las partes cortas de la 1, la 2 y la 5. **Después:** la 3 y las partes grandes de la 1, la 2 y la 5.
   - **La 2** es la misma pieza que «lista y mapa se responden»: se hace una sola vez. Al cerrar la hoja, la cámara no vuelve atrás.
   - **La 4,** solo en memoria mientras la app está abierta. La ubicación o la zona que alguien mira no se guarda en el teléfono ni se envía.
   - **La 5:** que se note cuántos avisos hay en la esquina, sin separar los puntos como si fueran lugares distintos. La ubicación está redondeada a propósito.
   - **La 3:** la distancia se calcula en el teléfono y se dice como aproximada.
   - Los números de emergencia no pierden sitio al liberar mapa.

## Qué falta comprobar

- **Para ver el movimiento** el sistema tiene que tener encendidos los efectos de animación. Si no, la app recibe `prefers-reduced-motion: reduce` y no se mueve nada, como está pensado.
- **En Ensayo:** la hoja en teléfono y escritorio (tabla en `motion-herramientas/hoja-que-mirar.md`, sección e). En Inicio a 1280 × 720, que el 105 se pueda tocar mientras entra la pantalla.
- **Filtros y lista:** a 1280 px, con 200 avisos y con movimiento reducido.
- **Capas del Mapa:** el fundido entre filtros con 200 avisos, el punto elegido en los cinco estilos y el mapa de respaldo (Leaflet).
- **Nunca probado:** teléfono real, Safari, Firefox y lector de pantalla.
- **`npm run backend:check`:** el CI lo pasó para lo que está en `staging` (PR 71). En las otras dos ramas falta correrlo: tocan `src/lib`, que el backend importa.

## Peso

- Con la base de Motion, cada ruta sube entre 1,1 y 1,2 kB comprimidos.
- Aparte van 42,9 kB que se descargan una vez, después de abrir, y nunca con movimiento reducido.
- Con los filtros estimé unos 9 kB más en `/mapa`. **Falta medirlo** (`kb.mjs`).

## Lo aprendido, para no repetirlo

- **El estado visible no depende de Motion.** `m` pinta su `initial` tal cual, también en el servidor. Por eso `initial` sale siempre de `useEntrada`, y hay una prueba que prohíbe escribirlo a mano.
- **`mode="popLayout"` no:** agrega una hoja de estilos y obliga a recalcular toda la página. Se usa `useAlSalir`.
- **`inert` en lo que sale:** Motion no llega a ponerlo si `exit` aparece justo al salir. Lo pone `useAlSalir` (en la rama `wip`).
- **`reducedMotion="user"` mira el ajuste solo al montar** y no apaga la opacidad. Por eso `exit` va condicionado con `useMovimiento()`.
- **Cambio de pantalla y barra van con CSS:** `layout` usa el hilo principal, que en ese momento está montando la pantalla.
- **`:has()` anidado o dentro de `:is()`** se evalúa en toda la página en cada toque. Va en selectores enteros que empiezan por la clase.
- **Los marcadores no se animan uno por uno.** En MapLibre se funden dos juegos de capas. En Leaflet, con 200 marcadores, no vale la pena.
- **Hoja a media altura (idea de QA):** Base UI 1.10 trae `snapPoints`. Con ellos el popup pide otro `transform`: `translateY(calc(var(--drawer-snap-point-offset, 0px) + var(--drawer-swipe-movement-y, 0px)))`.

## Herramientas

En `motion-herramientas/` (93 kB). Manejan un navegador sin ventana y sacan tiras de cuadros y posiciones.

- Necesitan dos variables: `REPO` (carpeta del repositorio, con `node_modules`) y `NAVEGADOR` (ejecutable de Chrome, Chromium o Edge).
- La app tiene que estar corriendo en el puerto 3000 con `NEXT_PUBLIC_DATOS_DEMO=1`.
- `filtros.mjs 360 640`, `hoja.mjs`, `comprobar22.mjs`: una por pieza. `kb.mjs .next salida.json`: peso por ruta.
- Las copié sin las rutas de esta PC y no las volví a ejecutar así.
