# QA del Mapa · versión `70bb72e` · v0.2 (cerrada por la pausa, 26 dic 2026, 00:35)

- **Sigue a la v0.1**, que trae las mejoras 1 a 5. Aquí van los fallos nuevos, las mejoras 6 a 15 y lo que falta.
- **Nada de esto frena el estreno.** Los fallos ya estaban antes de la rama `feat/vs-23-motion-mapa`.
- **Cómo se probó:** `70bb72e` compilada en local, con 60 y 200 avisos inventados, toques y clics reales en Chrome sin ventana, animaciones encendidas.
- **Capturas:** carpeta `2026-12-25_QA-Mapa-70bb72e_capturas`. `F094` es el fallo V2-094; `M06`, la mejora 6.
- **Tiempos:** la PC estuvo al 100 % casi todo el recorrido. Los tiempos y la fluidez de esta nota son orientativos y hay que medirlos otra vez.
- **Tallas:** S, menos de medio día. M, uno o dos días.
- **La rama `feat/vs-23-motion-mapa` no se revisó.** José decidió no esperar esa revisión. Lo que se dice de ella sale de leer su código, no de probarla.

**Cómo leer el estado.** *Repetido*: visto dos veces o más en perfil limpio. *Una vez*: falta repetirlo. *Leído*: sale del código, no de la pantalla.

## Fallos, desde V2-094

| N.º | Gravedad | Qué pasa | Dónde se vio | Estado |
|---|---|---|---|---|
| V2-094 | **Alta**, a confirmar en un celular | El segundo toque de un doble toque cae en la ficha recién abierta: «116», «Reportar este aviso» o «Yo también lo vi» | 390×844, 1024×768, 1440×900 | Repetido |
| V2-095 | Media | Celular echado: el botón de ubicación asoma debajo de «Reportar»; tocarlo abre Reportar | 640×360, 667×375, 740×360 | Repetido |
| V2-096 | Media | GPS apagado con el permiso dado: el botón vuelve a su estado inicial y no dice nada | 360×640, 390×844, 360×740 con letra 20 y 24 | Repetido |
| V2-097 | Media | En una PC sin GPS, el Mapa no dice que la ubicación tiene kilómetros de margen | 1024, 1440 y 1920 | Repetido |
| V2-098 | Media | Ubicación bloqueada: la explicación sale lejos del botón, a veces fuera de la pantalla | 360×640 (se ve 57 %), letra 20 (24 %), letra 24 (0 %), 1024 y 1440 | Repetido |
| V2-106 | Media | Con ratón no se llega al filtro «Sentido», y nada avisa que existe | De 1024 a 1176 px de ancho | Repetido |
| V2-107 | Media | Tocar un grupo tapado activa lo que tiene encima: un filtro o la página de OpenMapTiles | 360×640, 360×740 con letra 20 y 24 | Repetido |
| V2-105 | Media | Mapa caído, celular echado: 105, 116 y 106 quedan debajo de la barra | 740×360, 844×390, 915×412 | Una vez |
| V2-103 | Baja | Doble clic en un punto: abre el aviso, pero al cerrarlo el mapa queda en zoom 15 o 16 y no en la vista de antes (10) | 1440×900 | Repetido |
| V2-100 | Baja | «Ver 10 más» con doble toque abre un aviso que nadie eligió | 390×844, 1440×900 | Repetido a 1440, una vez a 390 |
| V2-101 | Baja | «+» tres veces rápido (menos de 175 ms entre toques) llega a zoom 11,9 y no a 13 | 390×844, 1440×900 | Una vez en cada tamaño |
| V2-099 | Baja | Letra al 200 %, echado: «30 días» tapa «+», y tocar «+» cambia la fecha | 740×360, 844×390, 915×412 | Repetido |
| V2-102 | Baja | Alto contraste: el recuadro blanco lo lleva «Inicio» y no «Mapa», la pestaña elegida | 390×844, 1440×900 | Repetido |
| V2-108 | Baja | Tras buscar un distrito y volver a «Mi ubicación», «Ver el tráfico» sigue abriendo el distrito buscado | 360×640 | Una vez, y leído en el código |
| V2-104 | Baja | Girar el celular con un aviso abierto pierde el sitio de la lista (se corre 242 a 384 px) | 360×740, 390×844, 412×915 | Una vez en cada tamaño |

### V2-094 · Un toque de más cae en una acción

- **Pasos:** a 1024×768, tocar dos veces seguidas el título de la segunda tarjeta.
- **Pasa:** la ficha ya está abierta con el primer toque. A los 100, 200 y 300 ms, lo que hay bajo el dedo es «116 Bomberos: llamar».
- **En otros tamaños:** a 1440, un doble clic real abrió «Reportar este aviso» (a 120, 250 y 400 ms). A 390×844, en 3 de 15 sitios queda el 116 bajo el dedo a los 250 ms. A 768, el segundo toque cierra la hoja.
- **Medida para comparar versiones:** `ronda2\dobletoque.mjs`. En `70bb72e`, a 1024×768, el 116 queda bajo el dedo desde los 100 hasta los 500 ms; a 390×844 y 360×640, «Yo también lo vi» en 2 de 14 y 2 de 10 sitios; a 1440×900, nada en 8 sitios.
- **No se pulsó ningún teléfono:** se leyó qué había debajo y el doble clic real se hizo en un sitio inofensivo.
- **Qué cambiar:** que la ficha ignore el clic que es el segundo del mismo toque (`event.detail >= 2`, o a menos de 400 ms y 24 px del que la abrió). Quien toque el 116 a propósito no nota nada.
- **Cómo se comprueba:** doble toque a 100, 200, 300 y 400 ms sobre las tres primeras tarjetas, en 390, 768, 1024 y 1440: la ficha queda abierta y no se activa nada. Un solo toque en el 116 sigue funcionando al instante.
- **Captura:** `F094`.

### V2-095 · Echado, «Mi ubicación» abre Reportar

- **Pasos:** a 740×360, abrir el Mapa y tocar la parte visible del botón redondo de ubicación.
- **Pasa:** se abre `/reportar`. El círculo de «Reportar» sobresale 20 px de la barra y tapa el botón.
- **Qué cambiar (S):** con el celular echado, que el círculo no sobresalga, o subir el botón de ubicación por encima de él. La mejora 14 lo resuelve de fondo.
- **Cómo se comprueba:** a 640×360, 667×375 y 740×360, tocar el centro de lo que se ve del botón pide la ubicación.
- **Captura:** `F095`. A 800×360 y 844×390 funciona bien.

### V2-096, V2-097 y V2-098 · La ubicación falla y el Mapa no lo explica

- **V2-096:** «Buscando…» dura 100 ms y el botón vuelve a «Ver mi ubicación». `MapaReportes.tsx:454-484` tiene texto para «denegada» y «buscando», pero no para el error. `TarjetaUbicacion.tsx:90` sí lo trata.
- **V2-097:** con 2 a 5 km de margen, el borde del círculo queda fuera de la pantalla y el vecino cree que el punto es exacto. El texto ya existe en Inicio: «Margen amplio: tu navegador te está ubicando por wifi, no por GPS».
- **V2-098:** en escritorio la explicación sale a 695 px (1024) y a 1085 px (1440) del botón que se tocó, y empuja la lista hacia abajo.
- **Qué cambiar:** ver la mejora 8.
- **Capturas:** `F096-F098` y `F097`.

### V2-106 · «Sentido» no se alcanza con ratón

- **Pasos:** abrir el Mapa a 1024×768 y buscar el filtro de sismos sentidos.
- **Pasa:** a 1024 no se ve nada de él; a 1096, 39 %; a 1152, 86 %; desde 1176 entra completo. La rueda no mueve la fila: solo Mayús + rueda, el panel táctil o la tecla Tab. No hay flecha ni borde difuminado.
- **A quién afecta:** a un portátil de 1366×768 con Windows al 125 %, que da 1093 px.
- **Qué cambiar:** ver la mejora 9.
- **Captura:** `M09`.

### V2-107 · El dedo cae en lo que tapa al grupo

- **Pasos:** a 360×740 con letra 20, tocar el centro de cada grupo que se ve a medias.
- **Pasa:** el grupo de 9 abre openmaptiles.org en otra pestaña; el de 13 pone «24 h»; el de 30 pone «Actividad».
- **Qué cambiar:** se resuelve con la mejora 1 (una fila de filtros y margen en los vuelos) y con los créditos plegables.

### Causas ya ubicadas de los fallos bajos

- **V2-102:** la regla `.toque[class*="bg-superficie"]:not([class*="border"])` de `globals.css:639` también acierta con `lateral:hover:bg-superficie-alta`, que solo llevan las pestañas no elegidas. Basta con que la regla mire la clase exacta. La rama nueva conserva esa clase, así que el fallo sigue ahí.
- **V2-103:** el segundo clic activa el acercamiento por doble clic de MapLibre y corta el vuelo. `mapa.tsx:196` lo cuenta como un movimiento de la persona y `MapaReportes.tsx:379` guarda esa vista a medias. Basta con que un punto o un grupo no reciba ese doble clic.
- **V2-108:** `ubicarme`, en `MapaReportes.tsx:286`, mueve el mapa pero no borra `centroBuscado`, y el botón de tráfico usa ese centro. En la rama nueva sigue igual.
- **V2-101:** `mapa.tsx:381` llama a `zoomIn`, que suma 1 al zoom del momento, a mitad de la animación. Hay que sumar al zoom de destino.

### Descartado

- «Cercado de Lima no aparece en el buscador»: era la prueba, que no borraba el campo.
- «El mapa abre sin avisos»: era la red lenta. Con el archivo de letra bloqueado, los avisos salen igual (a 1,0 s).

## Lo que se suma a las cinco primeras

- **A la 1 (más mapa libre).** Al abrir, el 45 % de los avisos queda tapado a 360×640 y el 40 % a 390×844 (medido dos veces). Con «Sentido» y «24 h», los dos avisos que hay quedan bajo los filtros y el mapa parece vacío.
- **A la 1 (margen en los vuelos), echado.** Con el margen puesto, los avisos cercanos a la vista pasan de 0 a 3 de 4 a 844×390 y de 2 a 3 de 4 a 915×412. A 740×360 solo se ve 1 de 3: ahí hace falta la mejora 14. Hoy, echado, abrir un aviso cercano cuesta 5 o 6 toques.
- **A la 2 (ver el punto).** A 768×1024 el punto abierto queda bajo la hoja, a 18 px de su borde; centrarlo 114 px más arriba lo deja a la vista. Si se abre desde la lista, queda 90 px por encima de la pantalla.
- **A la 2 (cerrar la hoja).** Hoy un arrastre de 150 px en 300 ms no la cierra, y a 390×844 tampoco uno de 280 px en 500 ms. Solo cierra pasando la mitad o con un lanzamiento rápido. Conviene probarlo en la hoja nueva.
- **A la 3 (la lista sigue al lugar).** El título puede decir «12 avisos en esta zona», con «Ver los 60» al lado. En la prueba de Baymard, el 75 % de quienes acercaron el mapa y volvieron a la lista encontró una que no reflejaba ese cambio ([fuente](https://baymard.com/blog/accommodations-split-view)).
- **A la 5 (varios en una esquina).** Llegar a un aviso concreto tocando grupos cuesta 3 toques en Miraflores, 4 en San Juan de Lurigancho y 5 en Comas o Callao.

## 6. Volver a los avisos cuando el mapa se pierde

**Qué pasa.** A 390×844, quien desliza el pulgar para bajar a la lista mueve el mapa. Con dos deslizamientos pasa de 187 avisos a 0 y solo ve mar. Tocar otra vez «Mapa» o «Todo» no lo arregla: hay que alejar tres veces. En PC pasa lo contrario: abre demasiado lejos y los avisos ocupan el 17 % del mapa a 1440 y el 9 % a 1920.

**Qué cambiar.**
- Si no queda ningún aviso a la vista, mostrar sobre el mapa «No hay avisos aquí · Ver todos». El botón encuadra todos.
- Tocar «Mapa» estando en Mapa sube al inicio y vuelve al primer encuadre.
- Calcular ese encuadre con el tamaño real del mapa: hoy usa una medida fija de 320×300. A 1440 abriría en zoom 11, con los avisos en el 70 % del mapa.

**Cómo se comprueba.** Dos deslizamientos de 338 px a 390×844: aparece «Ver todos» y un toque devuelve los 187 avisos. A 1440 y 1920, los 60 avisos caben y ocupan un tercio del mapa o más.

**Estado:** repetido el encuadre; el mapa perdido, una vez en tres tamaños. **Talla:** S. **Capturas:** `M06` (dos).

## 7. Grupos que dicen qué hay dentro, y tu ubicación distinta de un sismo

**Qué pasa.** Un grupo es un círculo casi del color del suelo (contraste de 1,08 a 1,24 en los cinco estilos) y no dice si son 8 robos o 8 focos apagados. Tu punto azul tapa el número del grupo donde estás, y es casi igual al azul de «sismo». Un grupo pequeño mide 36 px.

**Qué cambiar.**
- Un aro alrededor del número, con un arco por tipo, en proporción y con los colores de los filtros. Da un contraste de 6,6 a 14,9.
- Otra opción probada: el círculo en el color del texto y una insignia con el tipo que más hay. Se distingue bien en los cinco estilos.
- «Tu ubicación» como un anillo que rodea al grupo, no como un punto encima.
- Si los círculos crecen, subir `clusterRadius` de 44 a 60 px (`mapcn/mapa.tsx:476`) para que no se encimen: calculado con 60 y 200 avisos.
- 44 px de zona de toque en todos los grupos: uno pequeño responde hasta 17 px del centro; uno de 44 px, hasta 22.
- Que los nombres de distrito esquiven a los grupos: hoy tapan 2 de 12.

**Cómo se comprueba.** En los cinco estilos, el aro da 3:1 o más contra el mapa. Con la ubicación de prueba, el número del grupo se lee. Un toque a 20 px del centro de un grupo pequeño lo abre.

**Estado:** medido en los cinco estilos; la propuesta se probó inyectada en el navegador. **Talla:** S el aro y el toque, M con los nombres. **Capturas:** `M07` (Asfalto, Día y la insignia en los cinco estilos).

## 8. La ubicación explica lo que pasa, junto al botón

Resuelve V2-096, V2-097 y V2-098.

**Qué cambiar.**
- Un solo lugar para el estado, sobre el mapa y pegado al botón: «Buscando…», «No pudimos ubicarte. Revisa que el GPS esté encendido · Reintentar», «Ubicación bloqueada · Cómo activarla».
- Con un margen de más de 500 m, decirlo («Ubicación aproximada, unos 5 km») y encuadrar el círculo entero.
- Reusar los textos que ya tiene `TarjetaUbicacion.tsx`.

**Cómo se comprueba.** A 360×640 y con letra 24, el mensaje se ve completo sin bajar, en los tres casos. Con ±5000 m a 1440, el círculo cabe entero: abriendo en zoom 12,3 se logra. Hoy se ven 4 avisos y dentro del margen real hay 10.

**Talla:** S.

## 9. Filtros que se ven todos y se entienden

**Qué pasa.** A 360 px, «Infraestructura» se ve al 40 % y «Sentido» no se ve; a 390, 58 % y 0 %. De 1024 a 1176 px pasa V2-106. «Sentido» no se entiende como sismo. Con el servidor, «30 días» y «Siempre» muestran lo mismo, porque la API entrega 30 días.

**Qué cambiar.**
- La fecha en un botón con menú; los tipos, en una sola fila (toca ADR-043).
- Un borde difuminado cuando la fila sigue, y que la rueda la mueva.
- «Sismos» en vez de «Sentido», y quitar «Siempre» o «30 días».
- A 1024, la barra lateral en 72 px deja ver los cuatro filtros.

**Cómo se comprueba.** A 360, 390, 1024 y 1093 px, cada tipo se alcanza en un gesto y se nota que hay más. Elegir fecha: dos toques.

**Talla:** M. **Captura:** `M09`.

## 10. Un toque de más no activa nada

Resuelve V2-094, V2-100 y V2-101. Es corta y evita llamadas y denuncias por accidente, así que **conviene hacerla primero**. **Talla:** S.

## 11. El aviso elegido se reconoce, y dice que el lugar es aproximado

**Qué pasa.** El punto elegido solo crece de 27 a 37 px: mismo color y forma que los de al lado. Parece marcar una puerta exacta, pero el lugar puede estar hasta 78 m más allá. Eso solo se dice dentro de «Datos del registro», que está plegado.

**Qué cambiar.** Un aro de 3 px y un círculo suave de 80 m (`circuloAPoligono` ya existe); los demás puntos, atenuados. En la ficha, junto al distrito: «lugar aproximado».

**Cómo se comprueba.** Con tres avisos en la misma esquina, solo el abierto lleva aro, con 3:1 o más en los cinco estilos.

**Talla:** S. **Captura:** `M11`.

## 12. Escritorio: leer varios avisos seguidos y unir lista y mapa

**Qué pasa.** Leer cinco avisos cuesta 10 clics y 10 vuelos, porque hay que cerrar cada uno. Pasar el ratón por una tarjeta no señala su punto, ni al revés. La rueda no hace nada en el 25 % del panel. Ir de la ciudad a la calle son 33 golpes de rueda.

**Qué cambiar.**
- «Anterior» y «Siguiente» en la ficha, y flechas del teclado. Sin volar si el punto ya se ve.
- Resaltar el punto al pasar por su tarjeta, y la tarjeta al pasar por el punto.
- Rueda más ágil: con `setWheelZoomRate(1/150)` son 13 golpes en vez de 33.
- Que la rueda baje la lista desde cualquier parte del panel.

**Cómo se comprueba.** A 1440, leer cinco avisos: 6 clics y ningún vuelo si están a la vista.

**Estado:** repetido. **Talla:** M.

## 13. «Atrás» en todos los equipos, y un enlace por aviso

**Qué pasa.** En iPhone, Firefox y escritorio, «Atrás» con un aviso abierto sale del Mapa. No se puede mandar un aviso a un familiar. Después de publicar, «Ver en el mapa» abre la red entera y no el aviso nuevo.

**Qué cambiar.** Abrir un aviso pone `/mapa?aviso=ID`, con una sola entrada en el historial. «Atrás» lo cierra. En la ficha, «Compartir». Un enlace a un aviso borrado lo dice con claridad.

**Cómo se comprueba.** Abrir cinco avisos seguidos y tocar «Atrás» una vez: queda el mapa como estaba. El enlace pegado en otra ventana abre ese aviso.

**Estado:** repetido con el historial del navegador; falta un iPhone real. **Talla:** M.

## 14. Celular echado: mapa y lista lado a lado

**Qué pasa.** A 740×360 el mapa libre es el 14 % de la pantalla, y con letra grande baja a 10, 4 y 0 %. Encabezado, buscador y barra se llevan el resto. De ahí salen V2-095, V2-099, V2-104 y V2-105.

**Qué cambiar.** La barra a la izquierda, el mapa al centro y la lista o la ficha a la derecha, como en escritorio. Se probó como maqueta en el navegador:

| Pantalla | Mapa libre hoy | Lado a lado |
|---|---|---|
| 740×360 | 14 % | 27 a 30 % |
| 844×390 | 25 % | 34 % |
| 915×412 | 26 % | 39 % |

Ver un aviso en el mapa pasa a costar un toque.

**Cómo se comprueba.** A 640×360, 740×360 y 844×390: nada tapa los controles, y 105, 116 y 106 se ven o están a un solo gesto.

**Estado:** maqueta vista una vez en tres tamaños. **Talla:** M; el arreglo corto de V2-095, S. **Captura:** `M14`.

## 15. Encabezado y tarjetas con lo que el vecino usa, y cambios que se noten

**Qué pasa.**
- La primera tarjeta empieza a 724 px de 844: solo asoma. Sin el párrafo sube a 653 y se ve entera.
- Las diez tarjetas dicen «Registrado» y ninguna dice el tipo en palabras.
- Filtrar, pasar de Avisos a Sismos y «Ver más» cambian de golpe: no se nota qué cambió.

**Qué cambiar.**
- El párrafo en una línea y «Entrar» arriba.
- En la tarjeta, el tipo («Actividad», «Infraestructura», «Sismo») en lugar de «Registrado». El registro queda en la ficha.
- Al filtrar, un cambio corto de la lista (120 a 200 ms) y el número anunciado. Con movimiento reducido, sin animación.

**Cómo se comprueba.** A 390×844, la primera tarjeta entera sin bajar. Las tarjetas no crecen: pasan de 121 a 117 px.

**Estado:** medido en los cinco estilos. **Talla:** S. **Captura:** `M15`.

## Arreglos cortos que caben en cualquier entrega

- **Primera entrada al Mapa:** queda en blanco hasta 0,8 s mientras comprueba los gráficos del equipo. Recordar esa comprobación entre pantallas lo baja a 0,3 s (tres pruebas con la PC cargada). Al salir del Mapa hacia Inicio también hay un vacío, de 0,3 a 0,6 s.
- **Créditos plegables:** la norma de OpenStreetMap lo permite si se ven al abrir ([guía](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines)). Devuelve 44 px. Toca ADR-119 y necesita el visto bueno de una persona.
- **Nombres de calle a 13 px** en los estilos oscuros; hoy van a 10. A zoom 16 se ven los mismos. Captura `otra-calles-13px_Noche`.
- **Buscador:** un botón para borrar, y que se limpie al alejar el mapa.
- **Tráfico:** está después de diez avisos y de «Ver más»: cinco deslizamientos a 360×640. Ver los 200 avisos cuesta 19 toques en «Ver más».

**Ya está bien:** con movimiento reducido, ni el mapa, ni la hoja, ni las pantallas pasan por posiciones intermedias (390 y 1440). Los filtros a toques rápidos dejan la misma lista que con calma (390, medido a medias).

## Primeros datos de las otras pantallas

390×844, con sesión inventada, una sola vez. Sin errores ni desborde.

| Pantalla | Alto | En pantallas | Palabras |
|---|---|---|---|
| Inicio | 3765 px | 4,5 | 487 |
| Reportar, paso 1 | 965 px | 1,1 | 90 |
| Reportar, paso 2 | 1499 px | 1,8 | 218 |
| Círculo | 1410 px | 1,7 | 192 |
| Cuenta | 1443 px | 1,7 | 179 |
| Cuenta, Reportes | 875 px | 1,0 | 101 |
| Cuenta, Estilos | 1416 px | 1,7 | 184 |
| Cuenta, Datos | 984 px | 1,2 | 113 |

- Inicio es la primera candidata: 4,5 pantallas y 25 textos de 12 px.
- Con una cuenta nueva, «Antes de seguir» reemplaza Inicio unos segundos después de cargar.

## Qué quedó sin probar

1. **La rama `feat/vs-23-motion-mapa`, entera.** Lo último que vi fue `eba3151` (00:25). No se compiló ni se abrió. Antes de llevarla a producción conviene pasarle `corta.sh`.
2. **Mapa, segunda pasada** de lo marcado «una vez»: V2-101, V2-104, V2-105, V2-108 y el mapa que se queda sin avisos.
3. **Sin aclarar:** con letra 24 a 360×740, catorce deslizamientos no movieron la página; puede que el dedo cayera siempre en el mapa. Y a 360×640 un toque en «Sismos» no cambió la lista; parece un error de la prueba.
4. **Tiempos y fluidez** con la PC libre.
5. **Inicio, Reportar, Círculo y Cuenta:** solo están los datos de arriba.
6. **Fuera de mi alcance aquí:** celular real, app instalada, entrar con Google, Safari, Firefox y lector de pantalla real.

## Cómo retomarlo

- El banco de pruebas y los servidores de demo viven en una carpeta de la PC de José. **Desde la nube no se ven:** habría que copiarlos a una rama o empezar de nuevo.
- **Revisión corta de una versión nueva:** compilar en D:, levantar con `levanta24.sh` y correr `pruebas\m24\ronda2\corta.sh <puerto> <etiqueta>`. La línea base de `70bb72e` está en `ronda2\sal-base` y `ronda2\peso-base.txt`. `D:\qa-vecino-seguro\m23a` tiene `8a4923d` extraído, sin compilar.
- **Las otras pantallas:** `pruebas\m24\otras\flujo-otras.js`, escrito y sin lanzar.
- **Registros de los cinco recorridos:** `pruebas\m24\parcial3`.
