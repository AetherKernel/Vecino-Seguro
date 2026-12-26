# 2.1 · Hoja de detalle

**Estado: ya está en la app, no queda nada por poner.** Mi borrador entró en `b231502` y los cambios que siguen (sección b.3), en `cd5ea41`; comparé sus siete archivos con los que probé y son idénticos. Yo no escribí en el repo. Las líneas que cito son de `87a1d11`.

Los cambios de `cd5ea41` salieron de medir el borrador cuadro a cuadro, las dos versiones con la misma página de prueba:

| En `b231502` | Medido | En `cd5ea41` |
|---|---|---|
| Al cerrar, la hoja y el panel salen disparados y casi no se ve | a los 100 ms ya hicieron el 94 % (hoja) y el 89 % (panel) | 50 % y 43 % a los 100 ms; mismos 240 ms en total |
| La cascada de la hoja acaba antes de que la hoja llegue | último bloque al 95 % a los 150 ms; la hoja llega a los 290 | último bloque a los 340 ms |
| El panel entra de golpe | 84 % a los 100 ms | 41 % a los 100 ms, 92 % a los 250 |
| Reabrir mientras el panel sale | 3 saltos de más de 40 px entre cuadros seguidos | ninguno |
| Pasar de un aviso a otro vacía el panel y repite la cascada | el botón «Yo también lo vi» va por el 50 % a los 150 ms | todo a la vez: 50 % a los 60 ms, 95 % a los 120 |
| En Alto contraste el panel y la lista son negros: al moverse no se ve dónde empieza uno | captura en los cinco estilos | borde de 1 px que, quieto, cae sobre el que ya había: 0 píxeles distintos en los cinco |
| Si se activa «menos movimiento» con el panel abierto, al cerrarlo igual se desliza | Motion mira el ajuste solo al montar (`motion-dom/…/VisualElement.mjs:186`) | se va de golpe |
| En escritorio, abrir un aviso antes de 0,5 s de cambiar de pantalla | el contenido entra dos veces: a los 300 ms vuelve a opacidad 0 (medido con la entrada de pantalla de `43f8042`) | entra una vez |

**Comprobado**

- Sobre el árbol del que salió `cd5ea41`: 109 archivos de prueba y 1237 pruebas pasan; `tsc`, 0 errores en 329 archivos; ESLint limpio. Las pruebas nuevas fallan con las 12 roturas que les puse a propósito. Con `87a1d11`, las 201 pruebas de esta pieza y sus vecinas también pasan.
- En la app real (`localhost:3000`, la PC muy cargada), teléfono: abre de 812 a 164 px en 300 ms y se pasa 7,0; cierra en 233 ms y el foco vuelve a la fila; soltarla a los 100 px la devuelve; lanzarla la cierra en 119 ms; el bloque rojo, opaco siempre; sin errores en la consola.
- En la app real, escritorio: el panel sale en 240 ms y en el mismo cuadro la lista queda libre, el foco está en la fila y el panel es `inert`; otro aviso pone `data-cambia` y todo se aclara junto; con «menos movimiento» a medias se va de golpe; abierto recién cambiada la pantalla, entra una vez. La subida se vio con pocos cuadros por la carga: su curva está medida en la página de prueba.
- **Sin comprobar:** un teléfono de verdad, Safari y Firefox. Todo se midió en Edge sin ventana.

---

## (a) Qué ve la persona

Tiempos desde el primer cuadro en que se mueve, en 375 × 812 y 1280 × 800.

### Teléfono, y Cuenta en cualquier ancho (`PanelCuenta.tsx:303`)

- **Abrir.** La hoja sube: 50 % a los 100 ms, 90 % a los 200, llega a los 290 ms, se pasa 7 px y queda quieta hacia los 450 ms. Debajo no se abre ningún hueco. El fondo se oscurece en 340 ms.
- **Cascada.** La cabecera y el bloque «Si es urgente, llama» van con la hoja, opacos desde el primer cuadro. Los demás bloques aparecen (opacidad y 6 px) en 240 ms cada uno, 35 ms después del anterior y a partir de los 100 ms. Con los cinco bloques normales, el último está al 95 % a los 340 ms; con siete, el máximo, todo termina a los 550 ms.
- **Tocar algo mientras sube** funciona: a media subida «Yo también lo vi» contesta en 16 ms.
- **Arrastrar.** Sigue al dedo y el fondo se aclara con él.
- **Soltar a medias.** Vuelve con el mismo resorte, en unos 300 ms.
- **Lanzarla**, o soltarla pasada la mitad: sigue a la velocidad del dedo y sale en 80 a 340 ms.
- **Tirar hacia arriba.** Resiste (600 px de dedo la mueven 24) y tampoco se ve hueco.
- **Con ratón.** Se arrastra por la franja del asa: 20 px de alto, todo el ancho de la hoja, cursor de mano. Desde el texto no, para poder seleccionarlo.
- **Cerrar** con el botón, Escape o el fondo: baja en 240 ms y el foco vuelve al aviso al terminar.
- **Tocar otro aviso mientras baja.** Da la vuelta desde donde está y sube con el nuevo, desde el principio de su texto. Al cerrar, el foco va a ese.

### Escritorio, desde 1024 px

- **Abrir.** El panel entra por la derecha sobre la lista: 41 % a los 100 ms, 84 % a los 200, 96 % a los 300, sin rebote. La cascada empieza con él. El foco pasa al panel en el mismo cuadro.
- **Pasar a otro aviso.** El panel no se mueve. La cabecera y los números de emergencia cambian al instante; el resto se aclara de una vez en 140 ms.
- **Cerrar.** Sale en 240 ms. En el primer cuadro la lista ya no está `inert`, el foco ya está en el aviso que lo abrió y el panel ya no se lee ni se enfoca; un clic sobre él llega a la lista de debajo.
- **Reabrir mientras sale.** Da la vuelta sin tirón, con la cascada desde el principio.

### Los dos

- **Menos movimiento:** aparece y desaparece en su sitio, con cero animaciones, aunque el ajuste cambie con el detalle abierto.
- **Motion sin descargar, o si falla:** la hoja y la cascada se mueven igual, porque son CSS; el panel aparece y se va de golpe. Si Motion llega con el panel abierto, no salta, y al cerrar ya desliza.

---

## (b) Código

### b.1 Quién mueve qué

| Pieza | Quién | Por qué |
|---|---|---|
| Hoja y fondo | CSS | El arrastre es de Base UI: escribe `transform` en línea y, al soltar, devuelve el mando al CSS (`useSwipeDismiss.mjs:204-232`, `697-701`). Además decide cuándo quitar la hoja con `getAnimations()` del popup (`useAnimationsFinished.mjs:105-110`), y con una transición CSS acierta siempre. Dos dueños del mismo `transform` se pelearían. |
| Curva de la hoja | `spring()` de Motion, escrita en el CSS | `linear()` generado, no a mano; con `@supports`, y `--curva-hoja` como respaldo. |
| Cascada | CSS | No puede dejar nada invisible si falla el JavaScript o Motion. Solo existe con `no-preference`. |
| Panel de escritorio | Motion | Tiene que seguir en la página mientras se va (`AnimatePresence`), `inert` al instante (`PopChild.mjs:151`), y dar la vuelta con su velocidad si se reabre. Corre en WAAPI (`translateX(100%)` → `translateX(0%)`), así que no se traba si React está ocupado. |

Lo que se preguntaba de Base UI:

- **`montada`** (`HojaDetalle.tsx:42-44`, `66`): se queda. Montada ya abierta, Base UI no pone `data-starting-style` y la hoja no subiría.
- **`onOpenChangeComplete`** (`:70-72`): llega al acabar la transición del popup. Al abrir son 650 ms (la cola del resorte), pero ahí nadie lo espera; al cerrar, 240.
- **Detector de fin:** mira solo el popup, no a sus hijos: la cascada no lo retrasa. Cerrada con la cascada a medias, se va igual (220 ms).
- **Fallo de descarga:** en la hoja, la tarjeta fija de siempre, sin animación. En el panel, el mensaje entra con el panel, con «Reintentar» opaco; al llegar el contenido, el panel no se mueve y corre la cascada.

### b.2 Lo que ya traía `b231502` y se quedó igual

- Resorte y respaldo: `globals.css:149-159`, `RESORTE_HOJA` en `movimiento.ts:35-37`.
- Subida, sombra que tapa el hueco y arrastre sin transición: `globals.css:772-799`, salvo las dos curvas y la espera de b.3.
- Asa fuera de `Drawer.Content`: `HojaDetalle.tsx:83-86`. Lo demás sigue dentro a propósito: con la cabecera fuera, el ratón no podría seleccionar su texto y cambiaría el orden del foco.
- `AnimatePresence` y el foco que quedó dentro del panel que sale: `HojaDetalleBajoDemanda.tsx:141-143`, `161-173`.
- `foco-al-cerrar.ts`, `PanelCuenta.tsx` y `baseui.test.ts`: sin cambios.

### b.3 De `b231502` a `cd5ea41`

#### `src/lib/movimiento.ts`

La curva de lo que se va. Su pendiente al arrancar es 1: si dura lo que tardaría el dedo, sale a su velocidad.

1. Antes:

```ts
/** Son `--curva` (dentro de una pantalla) y `--curva-hoja` (lo que cruza la pantalla). */
```

Después:

```ts
/** Son `--curva` (dentro de una pantalla), `--curva-hoja` (lo que cruza la pantalla) y `--curva-salida`. */
```

2. Antes:

```ts
  hoja: [0.32, 0.72, 0, 1],
} as const;
```

Después:

```ts
  hoja: [0.32, 0.72, 0, 1],
  /** La hoja y el panel al irse: arranca a la velocidad que traía el dedo, sin salir disparada. */
  salida: [0.4, 0.4, 0.7, 1],
} as const;
```

#### `src/components/movimiento/PanelLateral.tsx`

Archivo entero. Entra con el resorte de la casa sin rebote y sale con la curva nueva; si se pidió menos movimiento, no hay salida.

```tsx
"use client";

import * as m from "motion/react-m";
import type { ComponentProps } from "react";
import { CURVA, DURACION, RESORTE } from "@/lib/movimiento";
import { useEntrada, useMovimiento } from "./ProveedorMovimiento";

const FUERA = { x: "100%" };
/** Un resorte: al reabrirlo mientras sale, da la vuelta sin tirón. Sin rebote, que dejaría una franja vacía. */
const LLEGA = { ...RESORTE, bounce: 0 };
const SE_VA = { ...FUERA, transition: { duration: DURACION.media, ease: CURVA.salida } };

/**
 * Una sección que entra y sale por la derecha. Va dentro de `AnimatePresence` y se monta al abrirse:
 * ahí decide de dónde parte (`useEntrada`).
 */
export function PanelLateral(props: ComponentProps<typeof m.section>) {
  const desde = useEntrada(FUERA);
  // Motion mira el ajuste de menos movimiento solo al montar: si cambia con el panel abierto, se va de golpe.
  const seMueve = useMovimiento();
  return (
    <m.section
      {...props}
      initial={desde}
      animate={{ x: 0 }}
      exit={seMueve ? SE_VA : undefined}
      transition={LLEGA}
    />
  );
}
```

#### `src/components/reportes/HojaDetalleBajoDemanda.tsx`

Una línea en el efecto que ya existe. Va antes de marcarlo abierto y antes de pintar, así que el contenido nuevo nace con la animación que toca.

Antes:

```tsx
        origen.current = activo === document.body ? null : activo;
      }
      abierto.current = true;
```

Después:

```tsx
        origen.current = activo === document.body ? null : activo;
      }
      // Si ya estaba abierto, el otro aviso solo se aclara: la cascada es para cuando llega el panel.
      panel.current?.toggleAttribute("data-cambia", abierto.current);
      abierto.current = true;
```

#### `src/components/mapa/MapaReportes.tsx`

Solo la clase del panel. `-ml-px` pone su borde encima del `border-r` de la columna del mapa (`:355`).

Antes:

```tsx
          onCerrar={cerrarDetalle}
          className="z-10 lg:col-start-2 lg:row-span-2 lg:row-start-1"
```

Después:

```tsx
          onCerrar={cerrarDetalle}
          // Su borde cae sobre el de la columna del mapa: quieto no cambia nada y, al moverse, marca el canto.
          className="z-10 lg:-ml-px lg:border-l lg:border-borde lg:col-start-2 lg:row-span-2 lg:row-start-1"
```

#### `src/app/globals.css`

Cinco fragmentos: la curva; la cascada fuera de la entrada de pantalla; la cascada con turno y espera, y el cambio de aviso; la espera de la hoja; las curvas al bajar.

1. Antes:

```css
  --curva-hoja: cubic-bezier(0.32, 0.72, 0, 1);
```

Después:

```css
  --curva-hoja: cubic-bezier(0.32, 0.72, 0, 1);
  --curva-salida: cubic-bezier(0.4, 0.4, 0.7, 1);
```

2. Antes:

```css
, .aparecer, [class*="animate-"]) {
```

Después:

```css
, .aparecer, .cascada > *, [class*="animate-"]) {
```

3. Antes:

```css
  /* Contenido que llega con su contenedor (hoja o panel de detalle): cada bloque, 35 ms después del anterior.
     Es `retrasoEscalonado` de src/lib/movimiento.ts. Los números de emergencia no entran en la cascada. */
  .cascada > :not(.accion-inmediata, [href^="tel:"], :has(.accion-inmediata, [href^="tel:"])) {
    animation: aparecer var(--dur-media) var(--curva) backwards;
  }
  .cascada > :nth-child(2) {
    animation-delay: 35ms;
  }
  .cascada > :nth-child(3) {
    animation-delay: 70ms;
  }
  .cascada > :nth-child(4) {
    animation-delay: 105ms;
  }
  .cascada > :nth-child(5) {
    animation-delay: 140ms;
  }
  .cascada > :nth-child(6) {
    animation-delay: 175ms;
  }
  .cascada > :nth-child(n + 7) {
    animation-delay: 210ms;
  }
```

Después:

```css
  /* Contenido que llega con su contenedor (hoja o panel de detalle): cada bloque, 35 ms después del anterior.
     Es `retrasoEscalonado` de src/lib/movimiento.ts. Los números de emergencia no entran en la cascada.
     --espera la pone quien tarda en llegar a la vista. */
  .cascada > :not(.accion-inmediata, [href^="tel:"], :has(.accion-inmediata, [href^="tel:"])) {
    animation: aparecer var(--dur-media) var(--curva) calc(var(--espera, 0ms) + var(--turno, 0) * 35ms) backwards;
  }
  .cascada > :nth-child(2) {
    --turno: 1;
  }
  .cascada > :nth-child(3) {
    --turno: 2;
  }
  .cascada > :nth-child(4) {
    --turno: 3;
  }
  .cascada > :nth-child(5) {
    --turno: 4;
  }
  .cascada > :nth-child(6) {
    --turno: 5;
  }
  .cascada > :nth-child(n + 7) {
    --turno: 6;
  }
  /* Otro aviso en el panel que ya estaba abierto: el contenido solo se aclara, todo a la vez. */
  [data-cambia] > .cascada > :not(.accion-inmediata, [href^="tel:"], :has(.accion-inmediata, [href^="tel:"])) {
    animation: fundido var(--dur-rapida) var(--curva);
  }
```

4. Antes:

```css
.hoja-popup {
  transform: translateY(var(--drawer-swipe-movement-y, 0px));
```

Después:

```css
.hoja-popup {
  /* La cascada empieza con la hoja a medio subir: antes no se vería. */
  --espera: 100ms;
  transform: translateY(var(--drawer-swipe-movement-y, 0px));
```

5. Antes:

```css
/* Baja más rápido y sin rebote: el foco vuelve al aviso cuando termina. */
:is(.hoja-popup, .hoja-fondo)[data-ending-style] {
  transition-duration: var(--dur-media);
  transition-timing-function: var(--curva-hoja);
}
/* Lanzada con el dedo sigue a su velocidad: Base UI da lo que tardaría, de 80 a 360 ms, como un número de
   0,1 a 1 (`--drawer-swipe-strength`), y la curva arranca con esa misma pendiente. */
:is(.hoja-popup, .hoja-fondo)[data-swipe-dismiss] {
  transition-duration: min(var(--dur-hoja), 80ms + (var(--drawer-swipe-strength, 1) - 0.1) * 311ms);
  transition-timing-function: cubic-bezier(0.4, 0.5, 0.6, 1);
}
```

Después:

```css
/* Baja más rápido y sin rebote: el foco vuelve al aviso cuando termina. */
:is(.hoja-popup, .hoja-fondo)[data-ending-style] {
  transition-duration: var(--dur-media);
  transition-timing-function: var(--curva-salida);
}
/* Lanzada con el dedo sigue a su velocidad: Base UI da lo que tardaría, de 80 a 360 ms, como un número de
   0,1 a 1 (`--drawer-swipe-strength`), y `--curva-salida` arranca con esa misma pendiente. */
:is(.hoja-popup, .hoja-fondo)[data-swipe-dismiss] {
  transition-duration: min(var(--dur-hoja), 80ms + (var(--drawer-swipe-strength, 1) - 0.1) * 311ms);
}
```

#### `src/components/movimiento/movimiento.test.ts`

Prueba.

Antes:

```ts
    expect(CSS).toContain(`--curva-hoja: cubic-bezier(${CURVA.hoja.join(", ")});`);
```

Después:

```ts
    expect(CSS).toContain(`--curva-hoja: cubic-bezier(${CURVA.hoja.join(", ")});`);
    expect(CSS).toContain(`--curva-salida: cubic-bezier(${CURVA.salida.join(", ")});`);
```

#### `src/components/reportes/hoja-movimiento.test.ts`

Pruebas.

1. Antes:

```ts
import { DURACION, PASO_ESCALONADO, RESORTE_HOJA, TOPE_ESCALONADO } from "@/lib/movimiento";
```

Después:

```ts
import { CURVA, DURACION, PASO_ESCALONADO, RESORTE_HOJA, TOPE_ESCALONADO } from "@/lib/movimiento";
```

2. Antes:

```ts
    expect(regla(":is(.hoja-popup, .hoja-fondo)[data-ending-style]")).toContain("transition-duration: var(--dur-media);");
    expect(regla(":is(.hoja-popup, .hoja-fondo)[data-swipe-dismiss]")).toContain("var(--drawer-swipe-strength, 1)");
    expect(regla(":is(.hoja-popup, .hoja-fondo)[data-swiping]")).toContain("transition-duration: 0s;");
  });
```

Después:

```ts
    expect(regla(":is(.hoja-popup, .hoja-fondo)[data-ending-style]")).toContain(
      "transition-duration: var(--dur-media);\n  transition-timing-function: var(--curva-salida);",
    );
    expect(regla(":is(.hoja-popup, .hoja-fondo)[data-swiping]")).toContain("transition-duration: 0s;");
  });

  it("al lanzarla no da un tirón: dura lo que tardaría el dedo y la curva arranca con esa pendiente", () => {
    const lanzada = regla(":is(.hoja-popup, .hoja-fondo)[data-swipe-dismiss]");
    const [, base, tramo] = /(\d+)ms \+ \(var\(--drawer-swipe-strength, 1\) - 0\.1\) \* (\d+)ms/.exec(lanzada) ?? [];
    // Los límites son de Base UI y no están en su guía: si los cambia, esta cuenta también cambia.
    const viewport = leer("node_modules/@base-ui/react/drawer/viewport/DrawerViewport.mjs");
    const limite = (nombre: string) => Number(new RegExp(`const ${nombre} = ([\\d.]+);`).exec(viewport)?.[1]);
    expect(limite("MIN_SWIPE_RELEASE_SCALAR")).toBe(0.1);
    expect(limite("MAX_SWIPE_RELEASE_SCALAR")).toBe(1);
    expect(Number(base)).toBe(limite("MIN_SWIPE_RELEASE_DURATION_MS"));
    expect(Number(base) + 0.9 * Number(tramo)).toBeCloseTo(limite("MAX_SWIPE_RELEASE_DURATION_MS"), 0);
    // Con otra curva, la primera pendiente no sería la del dedo.
    expect(lanzada).not.toContain("timing-function");
    expect(CURVA.salida[1] / CURVA.salida[0]).toBeCloseTo(1, 1);
  });
```

3. Antes:

```ts
    expect(leer("src/components/mapa/MapaReportes.tsx")).toMatch(/data-pantalla-ancha=""\s+className="[^"]*\blg:overflow-x-clip\b/);
  });
```

Después:

```ts
    expect(leer("src/components/mapa/MapaReportes.tsx")).toMatch(/data-pantalla-ancha=""\s+className="[^"]*\blg:overflow-x-clip\b/);
    // Un rebote dejaría una franja vacía a su derecha.
    expect(panel).toContain("const LLEGA = { ...RESORTE, bounce: 0 };");
  });

  it("si se pide menos movimiento con el panel abierto, se va de golpe", () => {
    expect(panel).toContain("exit={seMueve ? SE_VA : undefined}");
  });

  it("otro aviso con el panel ya abierto solo se aclara, sin cascada ni moverse", () => {
    // Antes de `abierto.current = true`: al abrirse el panel todavía es falso.
    expect(f).toMatch(/toggleAttribute\("data-cambia", abierto\.current\);\s*abierto\.current = true;/);
    expect(cascada).toMatch(/\n  \[data-cambia\] > \.cascada > :not\([^{]*\{\s*animation: fundido var\(--dur-rapida\) var\(--curva\);/);
  });
```

4. Antes:

```ts
  it("el bloque con el 105, el 116 y el 106 no entra en ella", () => {
    expect(cascada).toContain(
      '.cascada > :not(.accion-inmediata, [href^="tel:"], :has(.accion-inmediata, [href^="tel:"])) {\n    animation: aparecer var(--dur-media) var(--curva) backwards;',
    );
```

Después:

```ts
  it("el bloque con el 105, el 116 y el 106 no entra en ella", () => {
    // Lo mismo al abrir que al cambiar de aviso.
    const sinEmergencia = '.cascada > :not(.accion-inmediata, [href^="tel:"], :has(.accion-inmediata, [href^="tel:"])) {';
    expect(cascada.split(sinEmergencia)).toHaveLength(3);
    expect(cascada.match(/animation: /g)).toHaveLength(2);
```

5. Antes:

```ts
    const retrasos = [...cascada.matchAll(/:nth-child\((?:n \+ )?(\d+)\) \{\s*animation-delay: (\d+)ms;/g)].map((m) => [
      Number(m[1]),
      Number(m[2]),
    ]);
    expect(retrasos).toEqual(
      Array.from({ length: TOPE_ESCALONADO }, (_, i) => [i + 2, Math.round((i + 1) * PASO_ESCALONADO * 1000)]),
    );
    expect(cascada).toContain(`:nth-child(n + ${TOPE_ESCALONADO + 1})`);
    // Todo termina antes que la hoja, más un respiro.
    expect(TOPE_ESCALONADO * PASO_ESCALONADO + DURACION.media).toBeLessThan(0.5);
  });
```

Después:

```ts
    const turnos = [...cascada.matchAll(/:nth-child\((?:n \+ )?(\d+)\) \{\s*--turno: (\d+);/g)].map((m) => [
      Number(m[1]),
      Number(m[2]),
    ]);
    expect(turnos).toEqual(Array.from({ length: TOPE_ESCALONADO }, (_, i) => [i + 2, i + 1]));
    expect(cascada).toContain(`:nth-child(n + ${TOPE_ESCALONADO + 1})`);
    expect(cascada).toContain(
      `aparecer var(--dur-media) var(--curva) calc(var(--espera, 0ms) + var(--turno, 0) * ${Math.round(PASO_ESCALONADO * 1000)}ms) backwards;`,
    );
    // Todo termina antes de que la hoja deje de asentarse.
    const espera = Number(/--espera: (\d+)ms;/.exec(regla(".hoja-popup"))?.[1]) / 1000;
    const asentada = Number(/--dur-resorte-hoja: (\d+)ms;/.exec(CSS)?.[1]) / 1000;
    expect(espera + TOPE_ESCALONADO * PASO_ESCALONADO + DURACION.media).toBeLessThan(asentada);
  });
```

6. Antes:

```ts
    expect(permitido.slice(0, permitido.indexOf("\n}\n"))).toContain(".cascada >");
    expect(CSS.match(/\.cascada >/g)).toHaveLength(TOPE_ESCALONADO + 1);
  });
```

Después:

```ts
    expect(permitido.slice(0, permitido.indexOf("\n}\n"))).toContain(".cascada >");
    expect(CSS.match(/\n  (?:\[data-cambia\] > )?\.cascada >/g)).toHaveLength(TOPE_ESCALONADO + 2);
  });

  it("si el aviso se abre recién cambiada la pantalla, el contenido no entra dos veces", () => {
    // Al quitarse `pantalla-entra` cambiaría de animación y volvería a empezar.
    expect(CSS).toMatch(/\.pantalla-entra[^{]*\.aparecer, \.cascada > \*, \[class\*="animate-"\]\) \{/);
  });
```

### b.4 Documentación

`.ai-context/01-logica.md`, al final del punto de la hoja de detalle, ya dice que otro aviso con el panel abierto solo se aclara. El ADR-143 no cambia: ya dice que las curvas viven en `movimiento.ts` y son iguales en `globals.css`.

---

## (c) Pruebas

**Se rompían con estos cambios** (todas de `hoja-movimiento.test.ts`; el texto nuevo está en b.3):

| Prueba | Por qué | Qué sigue protegiendo |
|---|---|---|
| «el bloque con el 105, el 116 y el 106 no entra en ella» | la `animation` lleva ahora la espera y el turno | el selector que excluye esos números, ahora en las **dos** animaciones (abrir y cambiar de aviso), y que no haya una tercera |
| «los retrasos son los de Motion, y los últimos entran juntos» | los `animation-delay` pasan a `--turno` | turnos 1 a 6, paso de 35 ms igual a `PASO_ESCALONADO`, y que todo termine antes de que la hoja se asiente |
| «vive donde el movimiento está permitido» | hay una regla `.cascada` más | lo mismo, con una regla más |

**Amplían lo que comprueban:** «Motion y el CSS usan las mismas» suma `--curva-salida`; «baja sin rebote…» exige esa curva; «entra y sale por la derecha…» exige `bounce: 0`.

**Nuevas:**

1. *Al lanzarla no da un tirón.* La cuenta del CSS coincide con los límites de Base UI (80 ms, 360 ms, 0,1 y 1), leídos de `node_modules`: no están en su guía, así que un cambio de versión la hace fallar. Y la curva arranca con pendiente 1, la del dedo.
2. *Si se pide menos movimiento con el panel abierto, se va de golpe.*
3. *Otro aviso con el panel ya abierto solo se aclara.* Fija el orden: `data-cambia` antes de marcarlo abierto.
4. *Si el aviso se abre recién cambiada la pantalla, el contenido no entra dos veces.*

La que compara el resorte del CSS con `spring()` (`hoja-movimiento.test.ts:16-22`) no cambia.

---

## (d) Riesgos

- **Interrumpir la hoja no conserva la velocidad.** Es CSS: parte de donde está, pero con el arranque de su curva. El navegador acorta la vuelta (cerrada a media subida tardó 159 ms). El panel, con Motion, sí la conserva.
- **Lanzada despacio, acelera un poco.** Base UI no da más de 360 ms y aquí se recorta a 340: con 480 px por delante, un dedo a 1,1 px/ms la suelta a 1,5. En `b231502` el arranque era un 25 % más brusco por la curva; antes del borrador, de 1,3 a 3,4 px/ms.
- **Navegadores sin `linear()`** (Chrome y Edge anteriores a 113, Safari a 17.2, Firefox a 112): la hoja sube en 340 ms con `--curva-hoja`, sin rebote.
- **Navegadores sin `:has()`:** no hay cascada y el contenido se ve desde el principio. El minificador junta la regla de `data-cambia` con la de `details[open]` y `.desplegado`, así que ahí tampoco se fundiría lo desplegado. Nada queda oculto.
- **Coste de `:has()`:** la regla empieza por `.cascada`, así que con el detalle cerrado el navegador la descarta sin mirar dentro (309 de 309 veces al tocar un filtro, 13 µs en la app real). Con la hoja abierta, 0,8 ms al pulsar un botón, en una PC cargada.
- **Minificación:** `linear()`, `@supports`, `min()` y las variables salen intactas de Tailwind y de `cssnano-simple`, que es lo que usa `next build`.
- **`.hoja-fondo` es también el fondo de `Dialogo`** (`Dialogo.tsx:38`): al cerrar baja a 240 ms, lo mismo que dura su ventana. Hoy ninguna pantalla lo usa.
- **Peso:** los componentes `m` y `AnimatePresence` suman unos 9 kB (gzip) al Mapa y a Cuenta. Los comparte cualquier otra pieza que use `m`.
- **Desborde:** el ancho de la página no cambia en ningún cuadro a 1280, 375, 360 ni 320 px.
- **Ventana que pasa de ancha a angosta con el detalle abierto:** el panel se quita de golpe y sube la hoja.
- **Quien toque `MapaReportes.tsx`:** la clase de `DetalleEnPanel` (`:645-646`) depende del `lg:border-r` de la columna del mapa (`:355`). Si esa línea se va, sobra también el borde del panel.

**Para decidir, sin prisa:**

- `lg:overflow-x-clip` (`MapaReportes.tsx:335`) ya sobra: `layout.tsx:106` recorta ahora toda la página. Se la quité a la app en marcha y el ancho siguió en 1280 px con el panel entrando y saliendo. Quitarla pide que `hoja-movimiento.test.ts:73` mire `layout.tsx`.
- Si falla la descarga de la hoja, se reintenta, se abre y se cierra, el foco va al primer control de la pantalla y no al aviso. Pasaba igual antes de esta pieza.

---

## (e) Cómo comprobarlo en el navegador

Con `cine.mjs`: `sembrar(p, 30)`, `p.ir("/mapa")` y esperar a que exista `#lista-avisos li:nth-child(4) button` (con la PC cargada, un tiempo fijo no basta). Abrir y cerrar una vez antes de medir, para que el detalle ya esté descargado. En escritorio conviene ocultar los `canvas`: sin tarjeta gráfica, el mapa deja unos 8 cuadros por segundo.

**Teléfono, 375 × 812.** Fila: `#lista-avisos li:nth-child(2) button`.

| Paso | Qué mirar | Esperado |
|---|---|---|
| Abrir | `.hoja-popup` → `getBoundingClientRect().top` | baja del alto de la pantalla a su sitio en unos 290 ms, se pasa 5 a 8 px y vuelve |
| | `.hoja-popup .bg-emergencia` y todos sus padres → `opacity` | 1 en todos los cuadros |
| | `.hoja-popup .cascada > *` → `opacity` | con la hoja a medio subir, el primer bloque apenas empieza; el último llega cuando la hoja ya está |
| `.hoja-popup button[aria-label="Cerrar"]` | posición a los 100 ms | la mitad del recorrido |
| | `document.activeElement` a los 300 ms | la fila que se tocó, y ya no hay `.hoja-popup` |
| Arrastrar 110 px, parar y soltar | `.hoja-popup` | vuelve a su sitio, sin tirón al soltar |
| Arrastrar 180 px en unos 100 ms | `getAnimations()` del popup | dura menos de 340 ms y no arranca más rápido que el dedo |
| Tirar hacia arriba | captura del borde de abajo | sin franja oscura |

**Con ratón, 900 × 700:** `mousePressed` en `top + 9` del popup, `mouseMoved` con `buttons: 1`: baja con el puntero. Lo mismo en `top + 140`: no se mueve.

**Escritorio, 1280 × 800.** Panel: `section[aria-label="Detalle del reporte"]`.

| Paso | Qué mirar | Esperado |
|---|---|---|
| Abrir | `getBoundingClientRect().left` | de 1280 a 927, sin pasar nunca de 927 (antes de esta pieza, 928: es el píxel del borde) |
| | `document.documentElement.scrollWidth` | 1280 en todos los cuadros |
| `button[aria-label="Volver a la lista"]` o Escape | el primer cuadro en que `document.querySelector("#lista-avisos").closest("[inert]")` es `null` | el foco ya está en la fila y el panel tiene `inert` |
| Con el panel abierto, tocar otro marcador del mapa (o `.click()` a otra fila por código) | `section[data-cambia]` | existe; `left` no cambia; las opacidades de `.cascada > *` suben juntas |
| Escape y, a los 90 ms, otra fila | `left` cuadro a cuadro | da la vuelta sin saltos; `data-cambia` ya no está |
| `p.medios(true)` con el panel abierto, y Escape | el panel | desaparece en el siguiente cuadro |
| Cambiar de pestaña al Mapa y abrir una fila antes de 0,5 s | opacidades de `.cascada > *` | suben una sola vez |
| Cuenta → Estilos → Alto contraste | captura a media entrada | se ve la línea del canto |

**Guiones listos**, en `diseno/hoja-lab/`:

- En la app real: `node real.mjs telefono`, `node real.mjs escritorio`, `node real-choque.mjs` (abrir recién cambiada la pantalla) y `node selectores.mjs` (coste de las reglas).
- Sin la app: `node armar.mjs hoy nuevo.html` arma una página suelta con el código que haya en el repo y `node final.mjs nuevo.html` imprime las cifras de arriba en unos 40 s. Los casos raros: `p7.mjs` (velocidades del dedo), `p8.mjs` (interrupciones), `p9.mjs` (ratón y menos movimiento), `p13.mjs` (panel), `p14.mjs` (fallos de descarga, 360 y 320 px) y `p18.mjs` (tocar a media entrada).
- `cambios.mjs` es la fuente de b.3 y `poner.mjs <ruta de src>` la pone en otra copia; si algún «antes» no aparece exactamente una vez, no escribe nada.
