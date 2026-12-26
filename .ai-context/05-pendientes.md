# 05 · Pendientes y riesgos

> Actualizado: 2026-12-25

## Pendientes

Los pasos, próximos pasos y responsables están en el Project
[PY-Vecino-Seguro](https://github.com/orgs/AetherKernel/projects/3). Este repo no mantiene una lista propia.

## Riesgos vigentes

"Vigente" = confirmado leyendo el código. "Verificar" = falta comprobarlo en ejecución.

| ID | Riesgo | Estado |
|---|---|---|
| R-01 | El anti-Sybil es un límite de frecuencia más corroboración: con varios dispositivos se puede confirmar a uno mismo | Vigente |
| R-02 | La revelación selectiva es una demostración: no hay custodio legal ni firmas reales | Vigente |
| R-06 | Claves del círculo en `localStorage`: un XSS se las llevaría. La CSP permite scripts inline (`'unsafe-inline'`) y no frena un XSS; solo aporta `object-src 'none'`, `base-uri` y `form-action` (ADR de CSP sin nonces). Cerrarlo exige nonces por middleware, que vuelve dinámicas las rutas estáticas | Vigente |
| R-11 | Sin backend desplegado, producción no tendría círculo, escalamiento ni sismos: no fusionar a `main` antes | Vigente |
| R-12 | El Terraform no se ha aplicado nunca: la infraestructura de Cloud Run y Cloud SQL no existe. El CI solo comprueba formato y esquema (job «Terraform»); el `docker compose` levanta la API y la recorre el job «Docker compose» | Verificar |
| R-13 | El límite por IP toma el primer salto de `x-forwarded-for`: quien llame a Cloud Run sin pasar por Vercel puede falsearlo. En Vercel la cabecera la sobrescribe la plataforma; `www.vecinoseguro.tech` pasa por el proxy de Cloudflare, así que en producción contaría la IP de Cloudflare y muchos vecinos compartirían un cupo (`docs/DIA-26.md`). El código para cerrarlo está escrito y apagado: exige el mismo `PROXY_SECRET` en Vercel y en el backend (ADR-132) | Vigente |
| R-14 | La cola de moderación no tiene pantalla: rehabilitar un aviso oculto es SQL manual | Vigente |
| R-15 | Quien administre la base podría reescribir la cadena de hashes entera: su último eslabón no se publica fuera | Vigente |
| R-16 | Los términos y la política son borradores sin revisión legal; el banco de datos no está inscrito (Ley 29733) | Vigente |
| R-17 | Ninguna autoridad recibe avisos sin `ESCALATION_WEBHOOK_URL`. Los textos dicen que el aviso está en preparación; al conectar un canal real hay que actualizarlos (pantallas, portada, landing y `arquitectura.json`) | Vigente |
| R-20 | `src/data/hospitales.json` envejece y es parcial: se regenera a mano con `scripts/generar-hospitales.mjs` (RENIPRESS del 2026-11-30, licencia ODC-By, y OpenStreetMap del 2026-12-20); 281 de 317 establecimientos con camas o I-4 o superior tienen coordenadas en RENIPRESS, el horario es texto libre a veces cortado, y Dos de Mayo y Carrión usan datos del RENIPRESS de 2025: hay que regenerar con el archivo completo cuando se tenga (ADR-113) | Vigente |
| R-23 | Con datos de demostración encendidos, el Círculo de ejemplo se vuelve a sembrar al cargar `/borrar-cuenta?listo=1`, así que tras «Listo» queda `vecino-seguro:circulo:v1` con contactos demo. Sin demo no pasa; detalle leve | Vigente |
| R-25 | Clínica Maison de Santé (`osm-way-476226205`) y Clínica Limatambo San Juan de Lurigancho (`osm-way-437364307`) salen sin teléfono. La revisión del 2026-12-24 encontró el 619 6000 (Maison) y el 415-1600 (Limatambo) en listas de prestadores de aseguradoras (Sanitas y Rímac, 2026), que no son fuente de la clínica: no se publican hasta confirmarlos y pasarlos a `scripts/telefonos-hospitales.mjs` con motivo, fuente y fecha | Verificar |
| R-26 | El Hospital PNP «Augusto B. Leguía» (`renipress-00016094`, Rímac) se muestra como cualquier hospital y es el más cercano a donde estaba el Policlínico Francisco Pizarro (225 m), quitado el 2026-12-24. Falta confirmar si atiende emergencias del público general o solo a policías y sus familias | Verificar |
| R-28 | Con la caché vacía, si el Mapa queda en segundo plano antes de cargar y se vuelve pasados 15 s, sale «No pudimos cargar el mapa» y se quita solo en 1 a 3 s: el plazo del primer dibujo corre también con la página oculta (`src/components/mapa/mapcn/mapa.tsx`; V2-069, medido por QA el 2026-12-24) | Vigente |
| R-29 | Una consulta de sesión en camino puede reponer la cookie justo después de cerrar sesión en otra ventana: Auth.js la vuelve a firmar en cada consulta y `src/lib/plazo.ts` no cancela el `fetch`. Nadie lo reprodujo; cancelar la consulta de `preguntarSesion` al vencer el plazo y al parar lo reduce, sin quitar el cruce que ya trae next-auth | Verificar |
| R-30 | «Borrar mi cuenta» no quita los contactos guardados sin cuenta que otra cuenta del mismo teléfono ya sumó con «Sí»: figuran como de ella (`src/lib/circulo-repositorio.ts`, ADR-139). `/borrar-cuenta` explica cómo quitar lo de otras cuentas | Vigente |
| R-31 | Con la sesión sin comprobar, «Borrar solo lo de este teléfono» borra también el Círculo de otras cuentas: `haySesionAbierta` toma «sin respuesta» como «no hay» (`src/lib/borrado-cuenta.ts`). La confirmación lo advierte; falta decir que no se pudo comprobar la sesión y pedir otra confirmación | Vigente |
| R-32 | «Descargar mis datos» no dice si en el teléfono hay permisos del Círculo guardados sin cuenta (ADR-139): el archivo lleva solo los de la cuenta que entró (`archivoDeMisDatos`, `src/lib/mis-datos.ts`) | Vigente |
| R-33 | Con un permiso de ubicación temporal ya vencido, la lectura suelta del Círculo podría abrir la ventana del permiso, y mientras nadie responda se sigue enviando el último punto: `comprobar()` no tiene tope propio si no llega ni lectura ni error (`src/lib/seguidor-ubicacion.ts`) | Verificar |
| R-34 | La hora de una lectura del GPS es la de llegada, no la del punto (`pos.timestamp`): una que el navegador entregue atrasada saldría al Círculo como actual, hasta la siguiente (`src/lib/seguidor-ubicacion.ts`) | Vigente |
| R-35 | Si el GPS falló con la app oculta hace más de un minuto, al volver sale «No pudimos saber dónde estás» en vez de «Enviando…» hasta que llega la lectura. No se envía ningún punto equivocado (`estadoDeCompartir`) | Vigente |
| R-36 | Tras un Instant Rollback, si una cuenta que había dicho «No» responde «Sí» por un contacto nuevo, recibe también los que había dicho que no eran suyos (`unirContactosSinCuenta`). Corregirlo antes de volver a publicar si hubo vuelta atrás | Vigente |
| R-37 | Publicar con un margen grande también confirma avisos ajenos a menos de 300 m: el servidor no recibe el margen (`backend/src/app.ts`, ADR-140) | Vigente |
| R-38 | Si la sesión se cae y vuelve mientras se envía un aviso, Reportar vuelve a mostrarlo listo para publicar en vez de «Publicando…»; el límite de 15 minutos por zona frena el repetido (`src/components/reportar/FlujoReporte.tsx`) | Vigente |
| R-39 | La foto recién tomada puede perderse si la sesión se cae antes de que el navegador la entregue: `PuertaAcceso` quita Reportar con su selector de archivo. El texto, la categoría y una foto ya elegida se conservan. Nadie lo reprodujo; falta probarlo en un teléfono | Verificar |
| R-40 | Quien borra su cuenta sin haber respondido «¿Son tuyos?» se lleva los contactos guardados sin cuenta, aunque otra cuenta del mismo teléfono haya dicho que no eran suyos y la app le prometiera guardarlos para su dueño: `dejarSoloContactosAjenos` solo mira el «No» de quien borra (`src/lib/circulo-repositorio.ts`, ADR-139). Lo mismo si la sesión no se pudo cerrar y se recarga la página antes de repetir el borrado | Vigente |
| R-42 | Con teclado, los filtros del Mapa reciben el foco cortados o fuera de la tira que se arrastra (`src/components/ui/GrupoChips.tsx`; V2-085, medido por QA el 2026-12-25). Arreglo sin fusionar: rama local `fix/vs-20-mapa-foco`, 93d224a | Vigente |
| R-43 | En la ficha de un aviso sin red, el primer «Reintentar» pierde el foco: `bajoDemanda` desmonta el botón mientras vuelve a pedirla (`src/components/ui/bajoDemanda.tsx`; V2-086, medido por QA el 2026-12-25). Arreglo sin fusionar: rama local `fix/vs-20-mapa-foco`, 93d224a; falta probarlo en el buscador y los dos mapas | Vigente |
| R-44 | Con letra al 200 %, los filtros de tiempo del Mapa tapan «+», «−» y la brújula a 320×568 (V2-087, medido por QA el 2026-12-25) y con el teléfono echado a 640×360 (`src/components/mapa/MapaReportes.tsx`). Arreglo sin fusionar solo para el primero: rama local `fix/vs-20-mapa-foco`, 93d224a | Vigente |
| R-45 | Al girar una tablet que cruza 1024 px, la ficha del aviso que se acaba de ocultar pierde el mensaje y vuelve a ofrecer «Reportar este aviso»: la respuesta vive en el componente, que se monta de nuevo (`src/components/reportes/ReportarAviso.tsx`) | Vigente |
| R-46 | En modo local, «Yo también lo vi» en la ficha de un aviso ya oculto guarda la confirmación sin mostrarlo (`src/lib/registro/simulado.ts`, `src/components/reportes/HojaDetalle.tsx`) | Vigente |
| R-47 | No se comprobó en un iPhone real si el Círculo sigue enviando la ubicación con el teléfono quieto. Safari puede no responder a la lectura suelta de `src/lib/seguidor-ubicacion.ts`, y entonces la app deja de compartir y lo dice. Arreglo preparado, sin probar en teléfono: rama local `fix/vs-11-gps-reinicio`, dd06350 (ADR-138) | Vigente |
| R-48 | En el Mapa, si la lista de avisos nunca llegó, los filtros y el título siguen mostrando 0 («Todo (0)», «Avisos (0)», «0 reportes»), aunque el mensaje de error sale en la misma lista y no dice que no haya avisos (`src/components/mapa/MapaReportes.tsx`; mismo origen que V2-092) | Vigente |

Lo resuelto se borra de esta pestaña: su registro es el commit que lo resolvió (`git log`).
