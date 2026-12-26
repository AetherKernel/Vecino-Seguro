# QA del Mapa · versión `70bb72e` · v0.1 (primeras cinco)

- **Qué se probó:** `70bb72e`, compilada en local, con 60 y 200 avisos inventados. Toques reales en Chrome sin ventana, animaciones encendidas.
- **Repetición:** cada punto se vio al menos dos veces en un perfil limpio, a 360×640 y a 390×844.
- **Capturas:** carpeta `2026-12-25_QA-Mapa-70bb72e_capturas`, con el número de cada mejora.
- **Nada de esto frena el estreno.** Hasta ahora no hay fallos nuevos; los que salgan irán desde V2-094.
- **Tallas:** S, menos de medio día. M, uno o dos días.

## Toques por tarea (390×844)

| Tarea | Toques | Dónde se pierde el vecino |
|---|---|---|
| Ver lo que pasó cerca, desde Inicio | 4 | La lista de abajo no cambia con tu ubicación |
| Ir a Comas | 2, más escribir | La lista empieza igual, por Miraflores |
| Volver | 1 | El buscador sigue diciendo «Comas» |
| Filtrar por tipo y fecha | 2 | A 390, «Infraestructura» sale cortada y «Sentido» no se ve |
| Quitar los dos filtros | 2 | |
| Abrir un aviso de la lista y cerrarlo | 2 | Vuelve al mismo sitio de la lista: bien |
| Ver en el mapa un aviso de la lista | **no se puede** | Mejora 2 |
| Llegar al tráfico | 3 deslizamientos | Está después de 10 avisos y de «Ver más» |

## 1. Más mapa libre en el celular, y que «Mi ubicación» caiga en esa parte

**Qué pasa.** A 360×640 el vecino toca «Mi ubicación» y los tres avisos más cercanos quedan debajo de «7 días»: parece que cerca no pasó nada. A 390×844 pasa lo mismo tras un «Acercar».

**Medidas.** Mapa sin nada encima, como rectángulo libre más grande:

| Pantalla | Mapa tapado | Libre | Medida del hueco |
|---|---|---|---|
| 320×568 | 73 % | 14 % | 320×40 px |
| 360×640 | 50 % | 25 % | 360×80 px |
| 390×844 | 36 % | 48 % | 332×236 px |
| 740×360 | 62 % | 24 % | 356×68 px |
| 844×390 | 45 % | 32 % | 516×92 px |
| 1440×900 | 14 % | 74 % | 692×716 px |

**Qué cambiar.**
- **Primero (S):** que cada vuelo o salto deje margen para lo que tapa. `Seguir`, en `MapaMapLibre.tsx:34`, puede pasar `padding` a `flyTo` y `jumpTo`: arriba, el alto de los filtros; abajo, el de los créditos.
- **Después (M):** una sola fila de filtros, con la fecha en un botón que abre sus cuatro opciones; un solo control de ubicación (el de texto hasta ubicarte, el redondo después); la brújula solo si el mapa está girado; sin el párrafo de tres líneas del encabezado en celular.
- «+» y «−» se quedan: quien no puede pellizcar los necesita.

**Cómo se comprueba.**
- A 360×640, con la ubicación de prueba en Miraflores (−12.1225, −77.0288), ningún aviso a menos de 400 m queda bajo un control.
- El hueco libre pasa de 25 % a 50 % o más a 360×640, y de 14 % a 40 % o más a 320×568.
- Ningún control baja de 44 px.

**Talla:** S y luego M.

## 2. Ver en el mapa dónde fue un aviso de la lista

**Qué pasa.** Al abrir un aviso desde la lista, el mapa vuela al lugar detrás de la hoja, que ocupa 85 % de la pantalla a 360×640 y 74 % a 390×844. Al cerrarla, el mapa vuelve a la vista de antes. El vecino nunca llega a ver el punto.

**Qué cambiar.**
- **Primero (S):** un botón «Ver en el mapa» en la hoja. La cierra, sube al mapa y deja el aviso marcado, en zoom 16.
- **Con Motion (M):** la hoja se abre a media altura (45 %), sin oscurecer el mapa, y sube a completa al arrastrarla. El mapa mide 50 % del alto, así que cabe entero encima. Base UI 1.10 ya trae `snapPoints` para esto.

**Cómo se comprueba.** A 360×640, abrir el tercer aviso y tocar «Ver en el mapa»: el punto está dentro de la pantalla, sin nada encima y más grande que los demás. Al cerrar la hoja sin ese botón, la lista sigue donde estaba.

**Talla:** S y luego M.

## 3. Que la lista siga al lugar que miras

**Qué pasa.** Con la ubicación en Miraflores o con «Comas» en el buscador, la lista es la misma: del más reciente al más antiguo de toda Lima. Tras dos avisos de Miraflores sigue San Juan de Lurigancho. Ninguna tarjeta dice a qué distancia está.

**Qué cambiar.** Con ubicación o distrito elegido, ordenar por cercanía y decirlo en el título: «Cerca de ti» o «En Comas». Agregar «Más cerca / Más recientes» para volver al orden de hoy. En cada tarjeta, la distancia redondeada a 100 m («a unos 300 m»): los avisos se guardan con unos 110 m de margen y un dato más fino sería falso. `distanciaMetros` ya existe en `lib/geo.ts`.

**Cómo se comprueba.** Con la ubicación de prueba, las distancias de la lista nunca bajan de una tarjeta a la siguiente y la primera es de Miraflores. Al buscar Comas, la primera es de Comas. Sin ubicación ni distrito, el orden es el de hoy.

**Talla:** M.

## 4. Que el Mapa recuerde lo que estabas haciendo

**Qué pasa.** Con un filtro puesto y el mapa en tu cuadra, ir a Inicio y volver lo borra todo: otra vez «Todo», «Siempre» y Lima entera.

**«Atrás» con un aviso abierto:**
- En Chrome de Android ya cierra la hoja: Base UI lo hace con `CloseWatcher` (`DrawerRoot.js:204`). Lo comprobé emulando Android; falta un celular real.
- En iPhone, Firefox y el escritorio sale del Mapa, y ahí se pierde lo mismo.

**Qué cambiar.** Guardar en memoria, no en el disco, el filtro, la fecha, la vista del mapa, la lista elegida y su desplazamiento. Al volver, el Mapa abre así, sin vuelo. El distrito de Inicio manda solo la primera vez, o si el vecino lo cambió.

**Ojo al cambiar la hoja por una de Motion:** hoy Base UI aporta ese «Atrás», el foco atrapado, Escape y arrastrar para cerrar. No deben perderse.

**Cómo se comprueba.** Elegir «Infraestructura», tocar «Mi ubicación», ir a Inicio y volver: mismo filtro, mismo centro (±0,001) y mismo zoom.

**Talla:** S.

## 5. Varios avisos en la misma esquina se ven como uno

**Qué pasa.** Los avisos de una misma manzana comparten coordenada y se separan unos 20 m solo en pantalla. «Mi ubicación» deja el mapa en zoom 15, donde quedan a 16 px entre sí y cada punto mide 27 px: tres avisos parecen una mancha. En zoom 16 ya se separan (33 px), pero con cinco o más volverían a encimarse.

**Qué cambiar.** Mantenerlos en un grupo con su número mientras no quepan separados: `clusterMaxZoom`, en `mapcn/mapa.tsx:475`, de 14 a 16. Si al tocar el grupo todos están en la misma manzana, abrir una lista corta: «3 avisos en esta esquina».

**Cómo se comprueba.** En la manzana de prueba (−12.121, −77.03), que tiene tres avisos, no hay dos puntos sueltos a menos de 28 px en ningún zoom. Los tres se abren en dos toques como mucho.

**Talla:** S el grupo, M la lista corta.
