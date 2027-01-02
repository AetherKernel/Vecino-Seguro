# 04 · ADRs

> Actualizado: 2026-12-27

Las decisiones viven en [src/data/decisiones.json](../src/data/decisiones.json), validadas por
`scripts/validate-data.mjs` y publicadas en [docs/DECISIONES.md](../docs/DECISIONES.md) (generado). Esta pestaña no las
copia, para que no diverjan: el formato y cuándo registrar una decisión están en [CLAUDE.md](../CLAUDE.md).

Una decisión reemplazada lleva `reemplazada_por` con la que la reemplaza (el validador comprueba que exista y que no sea ella misma); `/arquitectura` y `docs/DECISIONES.md` la muestran así y no la cuentan entre las que esperan una validación humana. Su texto no se reescribe. Las que ADR-104 retiró (012, 030, 031, 033, 034, 038, 049, 050 y 051) apuntan a ella; ADR-002 y ADR-003 siguen vigentes (`src/lib/antisybil.ts` y `src/lib/hash.ts` las cumplen y el backend las importa) aunque su nota hable de un equipo de contratos que ya no existe.

Estas son las que definen la arquitectura actual, con su título tal como está en el registro. Al registrar una nueva que
cambie la arquitectura, se agrega aquí su encabezado `ADR-NNN` (el sync del workspace comprueba que no falten números).

## ADR-101
Círculo de cuidado: aviso cuando pasa algo cerca de alguien de tu familia.

## ADR-102
El círculo es la única parte de la app que exige cuenta.

## ADR-103
El vinculo cifrado de identidad entra como funcion pura, sin conectarlo a la cadena ni a la pantalla.

## ADR-104
Se retira Arbitrum Sepolia: los contratos, Privy, el grifo de gas y el anclaje en cadena salen de la app (VS-01).

## ADR-105
Backend propio en contenedor para Cloud Run, con Postgres y un registro encadenado por hashes que se puede borrar (VS-02).

## ADR-106
Stack del backend: Hono sobre Node 22, node-postgres, migraciones SQL propias y lectura de la cookie con @auth/core.

## ADR-107
El buzon del circulo pasa a Postgres con token de escritura, invitaciones que caducan a las 24 h y revocacion que persiste.

## ADR-108
Consentimiento con casillas separadas y version guardada, borrar la cuenta desde la app y la web, y denuncias que ocultan un aviso.

## ADR-109
El alias pasa a vecino-NNNN-NNNN y se retira la recompensa VSG simulada.

## ADR-110
La app de Android es una Trusted Web Activity de la misma web, empaquetada con Bubblewrap para API 36.

## ADR-111
Solo se dice que la autoridad fue avisada con un envío real aceptado, y siempre se ofrece llamar.

## ADR-112
Las notificaciones del Círculo salen por un service worker mínimo, con caída segura.

## ADR-113
Hospitales cercanos desde un archivo estático y tráfico con un enlace a Google Maps.

## ADR-115
La ubicación de un aviso se redondea a unos 110 m (3 decimales) antes de guardarse, mostrarse o enviarse.

## ADR-116
main no ofrece avisar a Serenazgo, Policía o Ambulancia desde la app y no envía nada a /api/escalamiento.

## ADR-117
Los sobres de posición del Círculo llevan atado su vínculo como dato autenticado (AAD).

## ADR-118
Los estilos de la app son datos validados, nunca código: cinco incluidos, elegidos por el vecino y guardados solo en su teléfono.

## ADR-119
El mapa principal pasa a MapLibre GL con mapas base de OpenFreeMap; Leaflet queda de respaldo sin WebGL2.

## ADR-120
Base UI para la hoja de detalle, el buscador de distritos y los avisos breves: se descarga solo al usarse.

## ADR-121
Editor de estilos propios: tres decisiones y el resto se calcula, se guardan solo en el teléfono, pasan el mismo validador y la paleta del mapa, y no hay galería.

## ADR-122
Movimiento de la interfaz solo con CSS: pocas duraciones con nombre, sin librería, y apagado si el vecino pidió menos movimiento.

## ADR-123
Controles compartidos: chips, interruptor y campos nativos; `Dialogo` con Base UI, para descargarse al usarse.

## ADR-124
El backend de Ensayo corre en Vercel, dentro del mismo proyecto de Next.js; Cloud Run queda para producción.

## ADR-125
Un verde fijo para «hecho», aparte del color de marca (propuesta). Amplía lo que ADR-118 no deja cambiar a ningún estilo.

## ADR-126
Asfalto pasa a ser el estilo de fábrica y la marca pasa de verde menta a ámbar (propuesta). Cambia de ADR-118 el estilo por defecto y los tonos de Noche, Día y Asfalto.

## ADR-127
Si falla una navegación, el service worker muestra una página propia con el 105, el 116 y el 106 (propuesta). Amplía el ADR-112.

## ADR-128
Las categorías se reconocen por su icono (puntos del mapa y filtros) y el ámbar relleno queda para actuar; los contactos del Círculo van con el color del texto y «Simulado» y «Solo en tu teléfono», en gris (propuesta).

## ADR-129
El logo de la app es el Hexágono Farola del núcleo de marca, con sus SVG tal cual; el escudo deja de usarse. Reemplaza lo que ADR-126 decía del logo. En Noche y Asfalto, Infraestructura usa #FDE047 (Alto contraste conserva #FFC24D), y lo que se toca lleva el borde en `tenue`.

## ADR-130
Cuenta se ve en cuatro partes (Cuenta, Estilos, Reportes, Datos) y el mapa se abre en el distrito elegido en Inicio (propuesta).

## ADR-131
Desde 1024 px el mapa y su lista van lado a lado y el detalle se abre en el panel; reemplaza esa parte de ADR-028 (propuesta).

## ADR-132
Vercel le dice al backend la IP real, y el backend solo la cree con un secreto compartido (propuesta).

## ADR-133
Cloud Run llega a Cloud SQL por el socket /cloudsql, con un usuario que no administra Terraform (propuesta).

## ADR-134
Con la app oculta, el Círculo solo sigue consultando si puede avisar de un reporte cerca de un contacto (propuesta).

## ADR-135
Bordes de 6 px en controles y 10 px en paneles, espacios de 8 o 16 px y títulos iguales en toda la app, como pide el núcleo; una prueba compara los estilos con sus tokens (propuesta).

## ADR-136
Archivo en títulos, Public Sans en el texto y JetBrains Mono en códigos, servidas por la app desde `src/app/letras`, sin frenar la pantalla ni adelantar ninguna, con respaldo de medidas parecidas (propuesta).

## ADR-137
Al cambiar de pantalla el contenido entra con un fundido corto, puesto por `src/app/template.tsx`; nunca en la primera carga ni en los números de emergencia o el mapa (propuesta). ADR-143 le suma el lado por el que entra.

## ADR-138
Con el GPS apagado, sin permiso o con la app oculta y sin lecturas, el Círculo deja de enviar el último punto (propuesta).

## ADR-139
El Círculo se guarda por cuenta: quien entra después no comparte con los contactos de la persona anterior (propuesta).

## ADR-140
Solo se publica o confirma con un punto leído hace poco, y confirmar exige un margen de 150 m como mucho (propuesta).

## ADR-141
El sismo reciente sale en Inicio como una franja con el lugar ya reservado, para que nada se mueva al llegar el dato; la pregunta se abre al tocarla (propuesta).

## ADR-142
Con menos de 25,5rem de alto (letra al 200 % en los teléfonos comunes, o teléfono echado) «Publicar» deja de ir pegado abajo y queda al final del paso; cambia en parte ADR-029 (propuesta).

## ADR-143
Motion para las pantallas, la hoja de detalle, el Mapa y las listas: se descarga después de abrir, nunca con movimiento reducido, y la app no depende de él; cambia en parte ADR-122 y ADR-137 (propuesta).

## ADR-144
La repetición del toque que abre, cambia o cierra un aviso no activa nada: 500 ms y 24 px (propuesta).

## ADR-145
El Mapa deja ver dónde fue un aviso («Ver en el mapa», grupos hasta el zoom 16, cámara en la parte libre) y recuerda lo que se miraba, solo en memoria (propuesta).

## ADR-146
La lista del Mapa empieza por lo más cercano, o por el distrito elegido, y dice cómo está ordenada; la distancia es aproximada y se calcula en el teléfono (propuesta).

## ADR-147
Con el teléfono echado, el Mapa pone la barra a la izquierda y la lista o la ficha a la derecha; las demás pantallas no cambian (propuesta).

## ADR-148
En Círculo, los avisos van juntos por persona: a la vista el más urgente y cuántos hay detrás (propuesta).

## ADR-149
El Mapa ayuda a volver a los avisos, cada grupo dice qué hay dentro y el aviso abierto se muestra como un lugar aproximado (propuesta).

## ADR-150
El aviso abierto en el Mapa va en la dirección (`/mapa?aviso=ID`): «Atrás» lo cierra y, con la red compartida, se puede compartir (propuesta).

## ADR-151
Leer varios avisos sin perder el mapa: un grupo de una sola esquina muestra una lista corta, la ficha de escritorio tiene «Anterior» y «Siguiente», el mapa no vuela a lo que ya se ve y en el teléfono la ficha se abre a media altura (propuesta).

## ADR-152
Los sismos del IGP se ofrecen cuando hay servidor, aunque los avisos sigan en cada teléfono (propuesta).

## ADR-153
Cinco conexiones por instancia, y lo que el servidor no alcanza a atender recibe enseguida un mensaje claro (propuesta).

## ADR-154
Los filtros del Mapa van en una sola fila, con la fecha en un botón; cambia ADR-043 en ese punto, que José aprobó (propuesta).

## ADR-155
Leer se cuenta por persona y no por dirección de internet; avisos y sismos salen de la memoria (propuesta).

## ADR-156
Un contacto guardado solo con su teléfono no tiene ubicación, y una posición inventada no suena en el teléfono (propuesta).

## ADR-157
Al reintentar un envío sin respuesta, la app recibe el aviso que ya se publicó y no crea otro (propuesta).

## ADR-158
Enviar otro código del Círculo usa el mismo contacto y anula el enlace anterior (propuesta).

## ADR-159
Con una ubicación imprecisa se dice el margen y no se afirma la distancia a una persona (propuesta).

## ADR-160
«Atrás» en el paso 2 de Reportar vuelve al paso 1 sin perder lo escrito (propuesta).

## ADR-161
Los nombres de distrito esquivan los grupos del Mapa sin salir de su zona (propuesta).

## ADR-162
El canal dice por qué un código del Círculo ya no sirve y la app deja de insistir (propuesta).

## ADR-163
El aviso y todas sus confirmaciones se guardan en una sola escritura (propuesta).

## ADR-164
La lista de avisos solo viaja cuando cambió: versión por persona, consulta corta a la base, solo se releen los grupos que cambiaron y gzip (propuesta).

## ADR-165
Un permiso del Círculo que sirve no se reemplaza con otra clave (propuesta).

## ADR-166
Los límites y las coincidencias entre avisos se deciden con el turno de escritura tomado (propuesta).

## ADR-167
El Mapa promete solo lo que muestra: con el servidor no hay «Siempre», la tarjeta dice el tipo y la brújula sale al girar (propuesta).

## ADR-168
Sin cuenta, la ficha del aviso ofrece entrar con Google y vuelve al mismo aviso, sin confirmar sola (propuesta).

## ADR-169
Inicio dice qué se ve cerca de casa y sube «Tu zona»; de los hospitales se ven siempre la fuente y su licencia, y el detalle se pliega (propuesta).

## ADR-170
La lista de avisos trae los 500 más nuevos de cada categoría y dice desde cuándo está completa; sin los hashes del registro (propuesta).

## ADR-172
Antes de publicar un aviso sin texto se pregunta una vez qué se vio, y siempre se puede publicar así (propuesta).

## ADR-173
El plazo del Círculo se mide con la hora del servidor en los dos teléfonos y, al terminar, se borra el punto guardado (propuesta).

## ADR-174
Los créditos del mapa abren completos y se pliegan en un botón «i»; reemplaza la parte de ADR-119 que los dejaba siempre visibles (propuesta).

## ADR-175
Con una ubicación que falla por más de 5 km, los hospitales salen del centro del distrito de «Tu zona» y «Tu zona» no toma distrito de ese punto; completa ADR-113 y ADR-159 (aceptada: la aprobó José el 31/12/2026; falta que confirme lo de «Tu zona»).

## ADR-176
Lo que cruza la entrada con Google se guarda en `localStorage`, con 10 minutos de vida y un solo uso, y se borra al cerrar sesión (propuesta).

## ADR-177
Por qué sismos ya vibró el teléfono se guarda en `localStorage`, con la hora del sismo, mientras pueda volver a sonar (propuesta).

## ADR-179
«Hospitales cerca» va debajo de los tres números de Inicio, y la advertencia y las fuentes acompañan a la lista de hospitales; cambia esa parte de ADR-169 (propuesta).

## ADR-178
El aviso a medio llenar sigue en memoria hasta 30 minutos fuera de Reportar; completa ADR-160 (propuesta).
