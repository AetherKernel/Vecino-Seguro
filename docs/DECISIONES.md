<!-- GENERADO AUTOMATICAMENTE desde src/data/decisiones.json — no editar a mano. Corre `npm run docs`. -->

# Bitacora de decisiones — Vecino Seguro

Bitácora auditable de decisiones. Toda decisión no trivial tomada por la IA o por el equipo se registra aquí ANTES o AL MOMENTO de escribir el código que la implementa. `docs/DECISIONES.md` se genera desde este archivo (npm run docs) y la pestaña Arquitectura de la app lo renderiza.

**133 decisiones registradas · 78 esperan validacion humana**

## Esperan que una persona decida

| ID | Decision | Que hay que confirmar |
| --- | --- | --- |
| ADR-002 | Las reglas anti-Sybil viven en TypeScript puro y son la especificación del contrato | El equipo de contratos debe confirmar que los límites (3 reportes/hora, 1 por zona cada 15 min) son los que se codifican en TokenReward.sol. |
| ADR-003 | El hash on-chain es SHA-256 sobre JSON canónico | Confirmar con el equipo de contratos: ¿SHA-256 o keccak256 en ReportRegistry.sol? |
| ADR-014 | Prueba de presencia: la beta mide corroboración, no tiempo de app abierta | Decidir con el equipo si la recompensa se mintea al reportar (optimista) o solo tras corroborarse (conservador). La beta implementa el conservador. |
| ADR-017 | Sin analítica de terceros, aunque Vercel la ofrezca en un clic | Confirmar que el equipo está de acuerdo en renunciar a métricas de uso de la demo a cambio de coherencia con la promesa de privacidad. |
| ADR-019 | Tercera categoría: sismo sentido, como agregado comunitario y no como detector | Confirmar con el equipo de contratos que `uint8 category` acepta el índice 2 y que ReportRegistry no valida un máximo de 2 categorías. |
| ADR-020 | La detección de distrito afirmaba con seguridad un distrito equivocado | Verificar en el celular, desde tu distrito real, que ahora aparece el correcto y que el margen de precisión que muestra es razonable. Si sigue fallando con ±20 m de precisión, avísame el distrito y la coordenada para ajustar el centroide. |
| ADR-025 | El círculo de cuidado sale del laboratorio y entra a producción | Decidir cómo se presenta el círculo en el pitch. Si se muestra, hay que poder responder la pregunta de control vs cuidado delante del jurado; si no se responde bien, es la funcionalidad que más fácil se vuelve en contra. La alternativa es tenerla en la app pero no demostrarla. |
| ADR-035 | El acceso vuelve a ser mixto: navegar es libre, reportar exige cuenta real | ADR-027 ya habia pasado por validacion humana con la advertencia explicita de que se perdia el argumento de 'reportar sin registro'. Esta decision lo recupera a medias (navegar si, reportar no) — confirmar que el equipo esta de acuerdo con el punto medio y no esperaba una reversion total. |
| ADR-036 | Renombrar el repositorio y el proyecto de Vercel a Vecino Seguro | Quedan tres pasos manuales que la IA no puede hacer y que rompen la demo si se olvidan. 1) Redeploy en Vercel: los metadatos de Open Graph se congelan en el build y el deploy actual todavia anuncia red-vecinal-chi.vercel.app, que ya da 404. 2) Antes del Redeploy, revisar que NEXT_PUBLIC_SITE_URL no este fijada al dominio viejo en las variables de Vercel: tiene prioridad sobre la deteccion automatica y sobrevivria al Redeploy. 3) Anadir https://vecino-seguro.vercel.app/api/auth/callback/google como URI de redireccion autorizada en Google Cloud Console. |
| ADR-039 | La vista agregada de eventos se abre al visitante sin cuenta, como gancho de registro | Confirmar donde queda la linea entre lo abierto y lo de pago. Hoy se abre: conteo de reportes, numero de zonas activas, corroborados, ranking de las 4 zonas mas activas y los 5 ultimos avisos con categoria, zona y antiguedad. Se mantiene cerrado: descripcion, coordenada exacta, autor, quien corroboro, historico mas alla de 24 h y cualquier exportacion. Si el plan comercial para aseguradoras y juntas necesita que el ranking por zona sea de pago, hay que recortar esta vista antes de hablar con el primer cliente. |
| ADR-041 | Confirmar el reporte de otro exige estar a menos de 300 m del hecho | El equipo de contratos debe replicar esta regla en TokenReward.corroborate(): sin la comprobacion on-chain, el limite del cliente se salta llamando al contrato directo. Ver evaluarCorroboracion() y sus tests como especificacion. |
| ADR-042 | Los sismos llegan del IGP y el vecino responde la intensidad, en vez de reportarlos | Dos cosas a validar. 1) El IGP es un servicio publico sin SLA ni terminos de uso publicados para este endpoint: confirmar que el equipo acepta esa dependencia para la demo (la app se degrada con aviso si falla). 2) El umbral de alerta (M3.5) y los radios por magnitud son criterio nuestro, no del IGP: revisarlos con alguien que sepa sismologia antes de presumirlos delante del jurado. |
| ADR-043 | Sin sesion, la app es la vitrina: historia en Inicio y mapa de incidentes con filtros | Decision de producto que conviene confirmar antes del 12: la pestana Arquitectura queda detras del login. Es la pantalla que mas puntua con el jurado tecnico — si un juez explora la app por su cuenta sin entrar, no la va a ver. Alternativa barata si molesta: sacar /arquitectura de RUTAS_PROTEGIDAS (una linea con test). RESUELTO: el equipo decidio mantenerla publica — ver ADR-044. |
| ADR-046 | El circulo se vincula por QR o enlace, con consentimiento, plazo y revocacion, cifrado de extremo a extremo | Dos cosas. 1) Para que el canal funcione entre telefonos EN VERCEL hay que provisionar un Redis de Upstash (gratis) y cargar UPSTASH_REDIS_REST_URL y UPSTASH_REDIS_REST_TOKEN como variables Sensitive; sin eso cada telefono puede caer en una instancia distinta y los sobres no se encuentran (la API responde efimero:true como sintoma). Coordinarlo con TI segun la regla de la organizacion sobre servicios nuevos. 2) Esto matiza la regla 'sin base de datos': es un buzon efimero de sobres cifrados con TTL de minutos, no un registro de datos — confirmar que el equipo lo acepta asi para poder defenderlo ante el jurado. |
| ADR-101 | Círculo de cuidado: aviso cuando pasa algo cerca de alguien de tu familia | Dos preguntas que SIGUEN ABIERTAS aunque la funcionalidad ya esté en producción (ver ADR-025). (1) Producto: ¿cómo se evita que se use para controlar a una pareja o a un hijo adolescente en vez de para cuidarlos? Sin una respuesta, la funcionalidad puede hacer más daño que bien. (2) Técnica: el tiempo real de verdad necesita servidor, y eso rompe la promesa de 'no hay servidor con tus datos'. Hay que decidir si se acepta ese costo o si se busca algo peer-to-peer. |
| ADR-102 | El círculo es la única parte de la app que exige cuenta | Decidir si al cerrar sesión se borran los contactos del dispositivo. Hoy se conservan y reaparecen al volver a entrar, que es cómodo pero deja teléfonos de terceros guardados en un equipo donde ya nadie inició sesión. |
| ADR-103 | El vinculo cifrado de identidad entra como funcion pura, sin conectarlo a la cadena ni a la pantalla | Definir la custodia de la clave de descifrado (por ejemplo un servicio de claves con umbral 2-de-3) y la regla de inmutabilidad del vinculo antes de conectar esta funcion al backend o a la pantalla. |
| ADR-104 | Se retira Arbitrum Sepolia: los contratos, Privy, el grifo de gas y el anclaje en cadena salen de la app (VS-01) | Validar con Alexis (responsable de backend) y Kiara (privacidad): (1) que los ADR reemplazados sean 012, 030, 031, 033, 034, 038, 049, 050 y 051, y no el 052 que cita el Plan Inicial, porque el 052 de main es Vercel Analytics; (2) que el codigo de contratos quede solo en la rama archive/arbitrum-hardhat; (3) que la Politica de Privacidad (LEG-002) deje de mencionar blockchain. Cerrar el PR #1 y publicar la rama de archivo en GitHub los hace una persona del equipo. |
| ADR-105 | Backend propio en contenedor para Cloud Run, con Postgres y un registro encadenado por hashes que se puede borrar (VS-02) | Validar con Alexis: el esquema del registro con compromiso y sal, que AUTH_SECRET se comparta con Cloud Run y la region southamerica-east1. Con Kiara: que la base cuenta como banco de datos personales y requiere la inscripcion y la declaracion del flujo transfronterizo antes de la beta. Activar la facturacion, crear los proyectos de Google Cloud y encender el workflow lo hace una persona del equipo en la Fase 2. |
| ADR-107 | El buzon del circulo pasa a Postgres con token de escritura, invitaciones que caducan a las 24 h y revocacion que persiste | Confirmar con Kiara (privacidad) que conservar 30 dias la fecha de ultima actividad de un vinculo, sin su contenido, es aceptable y que 24 h es un plazo razonable para aceptar una invitacion. |
| ADR-108 | Consentimiento con casillas separadas y version guardada, borrar la cuenta desde la app y la web, y denuncias que ocultan un aviso | Kiara y el abogado: confirmar (1) que borrar de inmediato cumple el art. 82.3 sin bloqueo previo; (2) si la prueba del consentimiento debe conservarse tras borrar la cuenta; (3) el umbral de tres denuncias; (4) quien revisa la cola de moderacion y en que plazo. |
| ADR-110 | La app de Android es una Trusted Web Activity de la misma web, empaquetada con Bubblewrap para API 36 | Decidir el id del paquete Android (propuesta: pe.vecinoseguro.app) y el dominio definitivo antes de generar el AAB; abrir Play Console y obtener la huella SHA-256 de Play App Signing. |
| ADR-111 | Solo se dice que la autoridad fue avisada con un envío real aceptado, y siempre se ofrece llamar | Revisar los textos y los tres números. Si hay un municipio con canal real, probar que su respuesta marque el aviso como entregado. |
| ADR-112 | Las notificaciones del Círculo salen por un service worker mínimo, con caída segura | Probar en un Android real: conceder el permiso, hacer que aparezca un aviso de cercanía y tocar la notificación. Confirmar que no aparece la pantalla de error. |
| ADR-113 | Hospitales cercanos desde un archivo estático y tráfico con un enlace a Google Maps | Aceptar que la cobertura es parcial, y probar en un teléfono real que 'Mostrar los más cercanos', 'Llamar' y 'Cómo llegar' funcionan. La licencia de RENIPRESS ya está confirmada en la ficha del conjunto de datos (ODC-By, el 2026-12-21). |
| ADR-115 | La ubicación de un aviso se redondea a unos 110 m (3 decimales) antes de guardarse, mostrarse o enviarse | Confirmar que 110 m es suficiente para el mapa y la corroboración, y alinear la constante con staging y el backend antes de fusionarlos: cambia los hashes que se calculan allí. En staging el backend importa DECIMALES_PRECISION de src/lib/geo.ts: frontend y backend redondean igual (3 decimales). |
| ADR-116 | main no ofrece avisar a Serenazgo, Policía o Ambulancia desde la app y no envía nada a /api/escalamiento | Quitar ESCALATION_WEBHOOK_URL de Vercel y decidir si hay que revisar o borrar registros de envíos anteriores. |
| ADR-117 | Los sobres de posición del Círculo llevan atado su vínculo como dato autenticado (AAD) | Privacidad: confirmar que el cambio de formato (sin compatibilidad con clientes anteriores) es aceptable durante un despliegue; con el backend aún sin desplegar no hay usuarios afectados. |
| ADR-118 | Los estilos de la app son datos validados, nunca código: cinco incluidos, elegidos por el vecino y guardados solo en su teléfono | Confirmar los cinco estilos viendo las capturas, el cambio mínimo de Noche (tenue y alerta) y los nuevos colores de categoría. La venta o la galería de estilos de terceros no se construyen: harían falta backend, revisión previa, reporte y bloqueo de autores, y una decisión sobre cobros que este ADR no toma. |
| ADR-119 | El mapa principal pasa a MapLibre GL con mapas base de OpenFreeMap; Leaflet queda de respaldo sin WebGL2 | Decidir si el mapa vectorial va a producción: en una primera visita directa con 4G lenta tarda casi el doble que Leaflet (5,3 s frente a 2,7 s), y en conexiones lentas ya se abre el mapa ligero; no entra en el estreno del 26 de diciembre; y confirmar que OpenFreeMap (sin garantía de servicio, atribución obligatoria) es el proveedor. El plan B (alojar teselas propias) no está construido. |
| ADR-120 | Base UI para la hoja de detalle, el buscador de distritos y los avisos breves: se descarga solo al usarse | Confirmar la dependencia nueva (@base-ui/react, MIT). Probado en Chrome de escritorio con emulación móvil; falta probar el gesto de arrastre y el buscador con un lector de pantalla y en un teléfono real. |
| ADR-121 | Editor de estilos propios: se guardan solo en el teléfono, pasan el mismo validador y la paleta del mapa, y no hay galería | Confirmar el límite de 5 estilos y que la galería de terceros queda sin construir. El editor se probó en Chrome (romper un color, aceptar la sugerencia, guardar, recargar, borrar); falta probar con un lector de pantalla y en un teléfono real. |
| ADR-122 | Movimiento de la interfaz solo con CSS: pocas duraciones con nombre, sin librería, y apagado si el vecino pidió menos movimiento | Las duraciones son criterio de diseño: confirmarlas en un teléfono real de gama baja, con y sin «Reducir movimiento». |
| ADR-123 | Controles compartidos: chips, interruptor y campos con elementos nativos; el diálogo, con Base UI para descargarse al usarse | Confirmar que los controles que se ven al abrir la pantalla vayan con elementos nativos y que Base UI quede solo para lo que se descarga al usarse. Probado en Chrome de escritorio a 360 px, con letra al 100 % y al 200 %; falta un teléfono real y un lector de pantalla. |
| ADR-124 | El backend de Ensayo corre en Vercel, dentro del mismo proyecto de Next.js; Cloud Run queda para producción | Falta la validación de Alexis: matiza el ADR-105, solo para staging. Falta comprobar en el despliegue real la base de Neon, la región y que Vercel sobrescribe x-forwarded-for. |
| ADR-125 | Un verde fijo para «hecho», aparte del color de marca | Confirmar que lo hecho sea verde en los cinco estilos aunque la marca sea otra, y si el editor debe rechazar un estilo propio en el que ese verde no se lea. |
| ADR-126 | Asfalto pasa a ser el estilo de fábrica y la marca pasa de verde menta a ámbar | Confirmar Asfalto como estilo de fábrica y ver en pantalla Noche y Día en ámbar, los parques del mapa en pardo y el parecido entre la marca, los avisos e Infraestructura. Confirmar también que quien tocó Noche sin cambiar antes de estilo pase a Asfalto. |
| ADR-127 | Si falla una navegación, el service worker muestra una página propia con el 105, el 116 y el 106 | Probar en un Android y un iPhone reales: abrir la app con red, activar el modo avión, tocar una pestaña, llamar desde la página y volver con «Reintentar». Confirmar también que entrar con Google sigue igual. |
| ADR-128 | Las categorías se reconocen por su icono, y el ámbar relleno queda para actuar | Confirmar en pantalla el tamaño de los puntos con icono y que «Simulado» en gris siga notándose lo suficiente. |
| ADR-129 | La app usa el logotipo del núcleo de marca, el Hexágono Farola, y ajusta dos tonos de su paleta | José: mirar el logo en Ensayo, en un teléfono y con la app instalada. La regla de logo del núcleo sigue marcada como borrador. Kiara mantiene el Design System y tiene que enterarse de que su copia del repo se actualizó. El amarillo #FDE047 no está en el núcleo: falta decidir si se agrega allí. |
| ADR-130 | Cuenta se ve en cuatro partes y el mapa se abre en el distrito elegido | José: confirmar que el mapa debe abrirse en el distrito elegido aunque la persona esté en otro sitio. |
| ADR-131 | En pantalla ancha, el mapa y su lista van lado a lado | Mirar en un portátil si 22rem de panel a 1024 px deja suficiente mapa, y si se prefiere que el detalle tape la lista o que se abra en una tercera columna en monitores grandes. |
| ADR-132 | Vercel le dice al backend la IP real, y el backend solo la cree con un secreto compartido | Decide cómo se trata la IP, que es dato personal, y agrega un secreto entre Vercel y el backend. Confirmar que se prefiere a la opción «solo DNS», y comprobar en el despliegue real que las IP que ve Vercel en el dominio propio son de Cloudflare. |
| ADR-133 | Cloud Run llega a Cloud SQL por el socket /cloudsql, con un usuario que no administra Terraform | Toca credenciales y la forma de entrar a la base de producción. Confirmar que el usuario se crea a mano con gcloud (y no en Terraform) y que el webhook de la autoridad queda apagado. Confirmar el orden de PROXY_SECRET: Vercel primero, Secret Manager después. |
| ADR-134 | Con la app oculta, el Círculo solo sigue consultando si puede avisar de un reporte cerca de un contacto | José: confirmar los 60 s con la app oculta y que se acepta el límite: si el teléfono congela la página, el aviso no sale hasta volver a abrirla. |
| ADR-138 | Con el GPS apagado, sin permiso o con la app oculta y sin lecturas, el Círculo deja de enviar el último punto | José: confirmar el minuto de espera antes de dejar de enviar cuando el GPS solo da errores, y el mismo minuto para dar por vieja una lectura con la app oculta. |
| ADR-139 | El Círculo se guarda por cuenta: quien entra después no comparte con los contactos de la persona anterior | José: confirmar que los permisos sin cuenta se vuelvan a aceptar y que por los contactos sin cuenta se pregunte «¿Son tuyos?» a cada cuenta que entre. |
| ADR-140 | Solo se publica o confirma con un punto leído hace poco, y confirmar exige un margen de 150 m como mucho | José: confirmar los 3 minutos, los 150 m de margen para confirmar y que publicar con un margen mayor espere la búsqueda o pida aceptarlo. |
| ADR-142 | Con poco alto para el tamaño de la letra, «Publicar» deja de ir pegado abajo y queda al final del paso | Confirmar en un teléfono, con la letra al máximo, que se entiende que hay que bajar para publicar. Cambia en parte ADR-029. |
| ADR-135 | La app toma del núcleo los bordes, los espacios y los títulos, y una prueba la compara con sus tokens | José: mirar en Ensayo si te gustan las esquinas más cerradas y los títulos más gruesos, y que «Rectos», «Suaves» y «Redondos» se distingan en Crear mi estilo. |
| ADR-136 | La app usa las tres letras del núcleo, servidas por ella misma y sin adelantar ninguna | José: mirar en Ensayo, en un teléfono Android y en un iPhone, si te gustan los títulos con Archivo y si se nota el cambio de letra al abrir la app por primera vez. |
| ADR-141 | El sismo reciente sale en Inicio como una franja con el lugar ya reservado, y la pregunta se abre al tocarla | José: confirmar que está bien que la pregunta «¿Cómo lo sentiste?» quede a un toque y que la franja reemplace la frase de presentación mientras dura la alerta (una hora). |
| ADR-143 | Motion para las pantallas, la hoja de detalle, el Mapa y las listas: se descarga después de abrir y la app no depende de él | José: ver la app en un teléfono y decir si el movimiento se nota lo suficiente y no cansa. En una PC con los efectos de animación de Windows apagados no se verá ninguno. |
| ADR-144 | La repetición del toque que abre, cambia o cierra un aviso no activa nada: 500 ms y 24 px | José: tocar dos veces seguidas varios avisos en un teléfono real y comprobar que la ficha queda abierta y que el 105 responde. |
| ADR-145 | El Mapa deja ver dónde fue un aviso y recuerda lo que se estaba mirando | José: en un teléfono real, abrir un aviso de la lista, tocar «Ver en el mapa» y comprobar que el punto se ve. Después ir a Inicio y volver: el Mapa debe seguir igual. Decidir si conviene que, al cerrar un aviso, el mapa se quede ahí. |
| ADR-146 | La lista del Mapa empieza por lo más cercano y dice cómo está ordenada | José: tocar «Mi ubicación» en el Mapa y mirar si el orden y las distancias tienen sentido en tu zona. Decidir si conviene que lo cercano vaya antes que lo reciente. |
| ADR-147 | Con el teléfono echado, el Mapa pone la barra a la izquierda y la lista o la ficha a la derecha | José: abrir el Mapa con tu teléfono echado, abrir un aviso, girarlo y decidir si la barra a la izquierda se siente bien. Falta probarlo en un teléfono real y en Safari. |
| ADR-148 | En Círculo, los avisos van juntos por persona: a la vista el más urgente y cuántos hay detrás | José: acepta tu propio código entre dos cuentas de prueba con varios avisos recientes y decide si el aviso que queda a la vista es el que querrías ver primero (hoy manda la categoría sobre la distancia) y si los tres números deben ir arriba de las tarjetas. |
| ADR-149 | El Mapa ayuda a volver a los avisos, cada grupo dice qué hay dentro y el aviso abierto se muestra como un lugar aproximado | José: en Ensayo y con tu teléfono, decidir si los iconos dentro de cada grupo se entienden, si el anillo de tu ubicación no resulta demasiado grande, si atenuar los demás avisos y el círculo de 80 m ayudan o estorban, y si tocar «Mapa» debe devolver el primer encuadre. Falta probarlo en un teléfono real, en Safari y con lector de pantalla. |
| ADR-150 | El aviso abierto en el Mapa va en la dirección: «Atrás» lo cierra y, con la red compartida, se puede compartir | José: decidir si está bien que un aviso se pueda mandar por WhatsApp y que el historial del navegador guarde cuáles se abrieron. En un iPhone y un Android reales, abrir cinco avisos y tocar «Atrás» una vez: debe quedar el Mapa. Falta probarlo en Safari, en Firefox y con la app instalada. |
| ADR-151 | Leer varios avisos sin perder el mapa: lista por esquina, «Anterior» y «Siguiente», sin vuelos de más y ficha a media altura | José: en un teléfono real, tocar un grupo de una sola esquina y decidir si la lista se entiende y si está bien que tape parte del mapa. Abrir un aviso desde la lista y decidir si la media altura basta o si «Yo también lo vi» debe quedar siempre a la vista. En la computadora, leer cinco avisos con «Siguiente» y decidir si el mapa se mueve cuando debe. Falta probarlo en Safari y con lector de pantalla. |
| ADR-152 | Los sismos del IGP se ofrecen cuando hay servidor, aunque los avisos sigan en cada teléfono | José: confirmar que al publicar el paso 8 los vecinos deben seguir viendo la alarma de sismos de Inicio, aunque los avisos compartidos se enciendan después. |
| ADR-153 | Cinco conexiones por instancia, y lo que el servidor no alcanza a atender recibe enseguida un mensaje claro | José: decidir si te parece bien que, con el servicio lleno, la app pida reintentar en vez de dejar esperando, y si el texto se entiende. Al abrir al público, mirar en Cloud Run cuántas respuestas 503 salen: si son frecuentes en días normales, toca una base con procesador propio. |
| ADR-154 | Los filtros del Mapa van en una sola fila, con la fecha en un botón | José: ya aprobaste la fila única con la fecha en un botón. Falta que la pruebes en un teléfono real y decidas si se nota que hay más tipos hacia la derecha. Siguen sin decidir los créditos plegables, que son lo que falta para la meta a 320×568, y dejar un solo control de ubicación, que a 360×640 daría 58 % también antes de ubicarse. |
| ADR-155 | Leer se cuenta por persona y no por dirección de internet; avisos y sismos salen de la memoria | José: decidir si 30 publicaciones por minuto por dirección alcanza cuando muchos vecinos la comparten. No se subió porque ese tope frena avisos falsos. Al abrir al público, mirar cuántas respuestas 429 salen y en qué rutas. |
| ADR-159 | Con una ubicación imprecisa se dice el margen y no se afirma la distancia a una persona | José: revisar la frase que se lee antes de aceptar compartir («verá tu ubicación sin redondear, tan precisa como la dé tu teléfono»). La privacidad sigue diciendo «ubicación exacta»; no se tocó. |
| ADR-162 | El canal dice por qué un código del Círculo ya no sirve y la app deja de insistir | Cambia la respuesta de la API: el servidor y la app deben desplegarse con este campo para que se note. |
| ADR-165 | Un permiso del Círculo que sirve no se reemplaza con otra clave | Regla de seguridad del Círculo: confirmar que rechazar el código es lo que se quiere. |
| ADR-167 | El Mapa promete solo lo que muestra: fechas según el servidor, el tipo en cada tarjeta y brújula solo al girar | Confirmar que con el servidor se ofrezcan tres fechas, sin «Siempre». |
| ADR-169 | Inicio dice qué se ve cerca de casa y sube «Tu zona»; las fuentes de hospitales quedan a la vista y su detalle se pliega | Validar que se quite «Tres toques. Tu nombre no se muestra.» de Inicio, y que basta con ver el nombre de cada fuente y su licencia corta: es una lectura del texto de las licencias, no una opinión legal. |
| ADR-172 | Antes de publicar un aviso sin texto se pregunta una vez qué se vio | Confirmar las dos opciones reescritas, los textos de la tarjeta «Actividad sospechosa» y que, durante la pregunta, tocar una opción publique sin otro toque. |
| ADR-173 | El plazo del Círculo se mide con la hora del servidor y al terminar se borra el punto | Confirmar que, sin conexión desde que se abre la app, sea mejor no mostrar la última ubicación conocida de un familiar. |
| ADR-174 | Los créditos del mapa abren completos y se pliegan en un botón «i» | Leer la versión final de la guía de atribución de OpenStreetMap y confirmar que permite plegarlos así; lo leído es un borrador de 2021. |
| ADR-175 | Con una ubicación muy imprecisa, los hospitales salen del distrito elegido | José aprobó el 31/12 los 5 km y el distrito para los hospitales. Confirmar la extensión: con más de 5 km «Tu zona» tampoco propone ni guarda un distrito, después de esperar hasta 10 segundos. |
| ADR-176 | Lo que cruza la entrada con Google se guarda en localStorage, por minutos | Confirmar que un nombre, un teléfono o un enlace de invitación puedan quedar hasta 10 minutos en el teléfono aunque se cierre la pestaña, y que quien cancela en Google conserve la invitación para volver a intentarlo. Confirmar también la marca de hasta una hora de que una invitación venció. |
| ADR-177 | Por qué sismos ya vibró el teléfono se recuerda en localStorage, por una hora | Confirmar que el id de un sismo pueda quedar en el teléfono aunque se cierre la pestaña. Vale una hora. |
| ADR-179 | «Hospitales cerca» va debajo de los tres números de Inicio, y la advertencia y las fuentes acompañan a la lista | Confirmar que basta con mostrar las fuentes y licencias junto a la lista de hospitales: es una lectura del texto de las licencias, no una opinión legal. |
| ADR-178 | El aviso a medio llenar sigue en memoria hasta 30 minutos fuera de Reportar | Confirmar los 30 minutos: es el tiempo en que alguien con el teléfono desbloqueado y la app abierta podría ver el texto y la foto de un aviso sin publicar. Confirmar también que el punto redondeado de un envío sin respuesta siga en memoria hasta 15 minutos después del último intento. |

## Indice

| ID | Decision | Autor | Estado | Reversibilidad | Rubrica |
| --- | --- | --- | --- | --- | --- |
| [ADR-001](#adr-001) | La beta se construye como app Next.js sin dependencia de red blockchain | IA | aceptada | alta | Implementacion tecnica, Ecosistema del hackathon, Pitch y demo |
| [ADR-002](#adr-002) | Las reglas anti-Sybil viven en TypeScript puro y son la especificación del contrato | IA | aceptada | alta | Implementacion tecnica, Ecosistema del hackathon |
| [ADR-003](#adr-003) | El hash on-chain es SHA-256 sobre JSON canónico | IA | aceptada | media | Implementacion tecnica, Ecosistema del hackathon |
| [ADR-004](#adr-004) | Mapa con Leaflet + OpenStreetMap, sin API key | IA | aceptada | alta | Producto y UX, Pitch y demo |
| [ADR-005](#adr-005) | Identidad pseudónima local en la beta; wallet abstraction queda como costura | IA | aceptada | alta | Producto y UX, Implementacion tecnica |
| [ADR-006](#adr-006) | La arquitectura es un dato, no un dibujo | IA | aceptada | alta | Implementacion tecnica, Pitch y demo |
| [ADR-007](#adr-007) | Los estados simulados se etiquetan como simulados dentro del producto | IA | aceptada | alta | Pitch y demo, Problema e impacto |
| [ADR-008](#adr-008) | Dos categorías de reporte, ni una más | IA+Humano | reemplazada | alta | Producto y UX, Problema e impacto |
| [ADR-009](#adr-009) | Persistencia local en el dispositivo, sin base de datos | IA | reemplazada | media | Implementacion tecnica, Producto y UX |
| [ADR-010](#adr-010) | El escalamiento a autoridad es una ruta API real con destino simulado | IA | aceptada | alta | Problema e impacto, Implementacion tecnica |
| [ADR-011](#adr-011) | Interfaz en español peruano y diseño mobile-first oscuro | IA | aceptada | alta | Producto y UX |
| [ADR-012](#adr-012) | Arbitrum como capa de asentamiento, no como adorno | IA | reemplazada por [ADR-104](#adr-104) | baja | Ecosistema del hackathon, Pitch y demo, Implementacion tecnica |
| [ADR-013](#adr-013) | Toda decisión de la IA queda registrada aquí antes de escribir el código | IA | aceptada | alta | Implementacion tecnica, Pitch y demo |
| [ADR-014](#adr-014) | Prueba de presencia: la beta mide corroboración, no tiempo de app abierta | IA | aceptada | alta | Implementacion tecnica, Problema e impacto, Ecosistema del hackathon |
| [ADR-015](#adr-015) | El nombre del distrito se resuelve en el dispositivo, sin servicio de geocoding | IA | aceptada | alta | Producto y UX, Implementacion tecnica, Problema e impacto |
| [ADR-016](#adr-016) | Cabeceras de seguridad en next.config.ts, con una CSP honesta sobre lo que no protege | IA | aceptada | alta | Implementacion tecnica, Producto y UX |
| [ADR-017](#adr-017) | Sin analítica de terceros, aunque Vercel la ofrezca en un clic | IA | aceptada | alta | Problema e impacto, Pitch y demo, Implementacion tecnica |
| [ADR-018](#adr-018) | Vercel se configura solo; lo que sí bloquea el build es un secreto expuesto | IA | aceptada | alta | Implementacion tecnica, Pitch y demo |
| [ADR-019](#adr-019) | Tercera categoría: sismo sentido, como agregado comunitario y no como detector | IA+Humano | aceptada | alta | Problema e impacto, Producto y UX, Implementacion tecnica, Pitch y demo |
| [ADR-020](#adr-020) | La detección de distrito afirmaba con seguridad un distrito equivocado | IA+Humano | aceptada | alta | Producto y UX, Problema e impacto, Implementacion tecnica |
| [ADR-021](#adr-021) | Login con Google opcional: da continuidad entre dispositivos, no identidad pública | IA+Humano | reemplazada | alta | Producto y UX, Implementacion tecnica, Problema e impacto |
| [ADR-022](#adr-022) | Pantalla de bienvenida en el primer arranque, no una barrera de login | IA+Humano | reemplazada | alta | Producto y UX, Pitch y demo |
| [ADR-023](#adr-023) | Tu ubicación actual es visible siempre, con cuenta o sin ella | IA+Humano | aceptada | alta | Producto y UX, Problema e impacto |
| [ADR-024](#adr-024) | El mapa se aísla del resto de la interfaz y la app fija su escala de z-index | IA+Humano | aceptada | alta | Producto y UX, Implementacion tecnica |
| [ADR-025](#adr-025) | El círculo de cuidado sale del laboratorio y entra a producción | IA+Humano | aceptada | media | Producto y UX, Problema e impacto, Pitch y demo |
| [ADR-026](#adr-026) | El acceso deja de depender de la pantalla de bienvenida | IA+Humano | reemplazada | alta | Producto y UX, Pitch y demo |
| [ADR-027](#adr-027) | El acceso pasa a ser una puerta: sin cuenta no se entra | IA+Humano | reemplazada | alta | Producto y UX, Pitch y demo, Problema e impacto |
| [ADR-028](#adr-028) | Version de escritorio: la misma app con barra lateral, no un rediseño | IA+Humano | aceptada | alta | Producto y UX, Pitch y demo |
| [ADR-029](#adr-029) | Ronda de mejoras de experiencia guiada por auditoria | IA+Humano | aceptada | alta | Producto y UX, Problema e impacto |
| [ADR-030](#adr-030) | ArbitrumChainAdapter se construye ahora, firmando con wallet inyectada como paso intermedio | IA | reemplazada por [ADR-104](#adr-104) | alta | Implementacion tecnica, Ecosistema del hackathon |
| [ADR-031](#adr-031) | El evento ReportSubmitted necesita llevar el CID: el ABI esperado original no lo tenia | IA | reemplazada por [ADR-104](#adr-104) | alta | Implementacion tecnica, Ecosistema del hackathon |
| [ADR-032](#adr-032) | El indice compartido fusiona lo local completo con lo remoto best-effort, por contentHash | IA | reemplazada | alta | Implementacion tecnica, Ecosistema del hackathon, Producto y UX |
| [ADR-033](#adr-033) | Los tres contratos se escriben ahora, con Hardhat 3 aislado en contracts/ como proyecto propio | IA | reemplazada por [ADR-104](#adr-104) | alta | Implementacion tecnica, Ecosistema del hackathon |
| [ADR-034](#adr-034) | Donde vive el limite de frecuencia, y por que corroborate() no revalida geometria on-chain | IA | reemplazada por [ADR-104](#adr-104) | media | Implementacion tecnica, Ecosistema del hackathon, Problema e impacto |
| [ADR-035](#adr-035) | El acceso vuelve a ser mixto: navegar es libre, reportar exige cuenta real | IA+Humano | aceptada | alta | Producto y UX, Problema e impacto, Pitch y demo |
| [ADR-036](#adr-036) | Renombrar el repositorio y el proyecto de Vercel a Vecino Seguro | IA+Humano | aceptada | alta | Pitch y demo, Implementacion tecnica |
| [ADR-037](#adr-037) | Una landing auto explicativa en /landing, fuera de la barra de pestanas | IA+Humano | aceptada | alta | Pitch y demo, Problema e impacto, Producto y UX |
| [ADR-038](#adr-038) | El despliegue guardado en chain-421614 es de un nodo local, no de Arbitrum Sepolia | IA+Humano | reemplazada por [ADR-104](#adr-104) | alta | Ecosistema del hackathon, Pitch y demo, Implementacion tecnica |
| [ADR-039](#adr-039) | La vista agregada de eventos se abre al visitante sin cuenta, como gancho de registro | IA+Humano | aceptada | alta | Producto y UX, Problema e impacto, Pitch y demo |
| [ADR-040](#adr-040) | Los datos de demostracion quedan detras de NEXT_PUBLIC_DATOS_DEMO, apagados por defecto | IA+Humano | aceptada | alta | Producto y UX, Implementacion tecnica |
| [ADR-041](#adr-041) | Confirmar el reporte de otro exige estar a menos de 300 m del hecho | IA+Humano | aceptada | media | Implementacion tecnica, Ecosistema del hackathon, Problema e impacto |
| [ADR-042](#adr-042) | Los sismos llegan del IGP y el vecino responde la intensidad, en vez de reportarlos | IA+Humano | aceptada | media | Problema e impacto, Producto y UX, Implementacion tecnica |
| [ADR-043](#adr-043) | Sin sesion, la app es la vitrina: historia en Inicio y mapa de incidentes con filtros | IA+Humano | aceptada | alta | Producto y UX, Pitch y demo, Problema e impacto |
| [ADR-044](#adr-044) | La pestana Arquitectura vuelve a ser publica, sin sesion | Humano | aceptada | alta | Pitch y demo, Implementacion tecnica, Producto y UX |
| [ADR-045](#adr-045) | Cerrar sesion vuelve a la home y la pantalla-porton de login desaparece | Humano | reemplazada | alta | Producto y UX |
| [ADR-046](#adr-046) | El circulo se vincula por QR o enlace, con consentimiento, plazo y revocacion, cifrado de extremo a extremo | IA+Humano | aceptada | media | Producto y UX, Problema e impacto, Implementacion tecnica |
| [ADR-047](#adr-047) | Dependencia nueva: qrcode para generar el codigo del vinculo | IA+Humano | aceptada | alta | Implementacion tecnica, Producto y UX |
| [ADR-048](#adr-048) | La ruta protegida sin sesion muestra un aviso con boton de entrar, no un rebote mudo | IA+Humano | aceptada | alta | Producto y UX |
| [ADR-049](#adr-049) | Sin wallet inyectada, el modo arbitrum ancla con comprobante simulado en vez de romper el reporte | IA+Humano | reemplazada por [ADR-104](#adr-104) | alta | Ecosistema del hackathon, Producto y UX, Implementacion tecnica |
| [ADR-050](#adr-050) | Privy con wallet embebida cierra el hueco de firma: quien entra con Google ancla de verdad | IA+Humano | reemplazada por [ADR-104](#adr-104) | media | Ecosistema del hackathon, Producto y UX, Implementacion tecnica |
| [ADR-051](#adr-051) | Grifo automatico de gas de testnet: la app deposita sola la primera carga al activar la firma | IA+Humano | reemplazada por [ADR-104](#adr-104) | alta | Producto y UX, Ecosistema del hackathon, Implementacion tecnica |
| [ADR-052](#adr-052) | Medicion de trafico con Vercel Analytics, sin cookies | IA+Humano | aceptada | alta | Implementacion tecnica, Pitch y demo |
| [ADR-053](#adr-053) | Cloudflare delante del despliegue en Vercel | Humano | aceptada | alta | Implementacion tecnica |
| [ADR-054](#adr-054) | La red publica solo muestra reportes de personas: purga de semillas persistidas y recompensa etiquetada como simulacion | IA+Humano | aceptada | alta | Problema e impacto, Producto y UX, Pitch y demo |
| [ADR-055](#adr-055) | Campania de votos del hackathon y redes sociales visibles en la app | Humano | aceptada | alta | Pitch y demo |
| [ADR-056](#adr-056) | La evidencia fotografica se limpia de metadatos y se comprime en el dispositivo antes de subir | IA+Humano | aceptada | alta | Problema e impacto, Implementacion tecnica, Producto y UX |
| [ADR-101](#adr-101) | Círculo de cuidado: aviso cuando pasa algo cerca de alguien de tu familia | IA+Humano | aceptada | alta | Problema e impacto, Producto y UX, Implementacion tecnica |
| [ADR-102](#adr-102) | El círculo es la única parte de la app que exige cuenta | IA+Humano | aceptada | alta | Producto y UX, Problema e impacto, Implementacion tecnica |
| [ADR-103](#adr-103) | El vinculo cifrado de identidad entra como funcion pura, sin conectarlo a la cadena ni a la pantalla | IA+Humano | aceptada | alta | Implementacion tecnica |
| [ADR-104](#adr-104) | Se retira Arbitrum Sepolia: los contratos, Privy, el grifo de gas y el anclaje en cadena salen de la app (VS-01) | IA+Humano | aceptada | media | Implementacion tecnica, Ecosistema del hackathon, Problema e impacto |
| [ADR-105](#adr-105) | Backend propio en contenedor para Cloud Run, con Postgres y un registro encadenado por hashes que se puede borrar (VS-02) | IA+Humano | aceptada | media | Implementacion tecnica, Problema e impacto |
| [ADR-106](#adr-106) | Stack del backend: Hono sobre Node 22, node-postgres, migraciones SQL propias y lectura de la cookie con @auth/core | IA | aceptada | alta | Implementacion tecnica |
| [ADR-107](#adr-107) | El buzon del circulo pasa a Postgres con token de escritura, invitaciones que caducan a las 24 h y revocacion que persiste | IA | aceptada | alta | Implementacion tecnica, Producto y UX |
| [ADR-108](#adr-108) | Consentimiento con casillas separadas y version guardada, borrar la cuenta desde la app y la web, y denuncias que ocultan un aviso | IA+Humano | aceptada | media | Problema e impacto, Producto y UX, Implementacion tecnica |
| [ADR-109](#adr-109) | El alias pasa a vecino-NNNN-NNNN y se retira la recompensa VSG simulada | IA+Humano | aceptada | alta | Producto y UX, Problema e impacto |
| [ADR-110](#adr-110) | La app de Android es una Trusted Web Activity de la misma web, empaquetada con Bubblewrap para API 36 | IA+Humano | aceptada | alta | Producto y UX, Implementacion tecnica |
| [ADR-111](#adr-111) | Solo se dice que la autoridad fue avisada con un envío real aceptado, y siempre se ofrece llamar | IA | aceptada | alta | Producto y UX, Implementacion tecnica |
| [ADR-112](#adr-112) | Las notificaciones del Círculo salen por un service worker mínimo, con caída segura | IA | aceptada | alta | Producto y UX, Implementacion tecnica |
| [ADR-113](#adr-113) | Hospitales cercanos desde un archivo estático y tráfico con un enlace a Google Maps | IA+Humano | aceptada | alta | Producto y UX, Problema e impacto |
| [ADR-115](#adr-115) | La ubicación de un aviso se redondea a unos 110 m (3 decimales) antes de guardarse, mostrarse o enviarse | IA+Humano | aceptada | alta | Problema e impacto, Producto y UX |
| [ADR-116](#adr-116) | main no ofrece avisar a Serenazgo, Policía o Ambulancia desde la app y no envía nada a /api/escalamiento | IA+Humano | aceptada | alta | Problema e impacto, Producto y UX |
| [ADR-117](#adr-117) | Los sobres de posición del Círculo llevan atado su vínculo como dato autenticado (AAD) | IA | aceptada | alta | Implementacion tecnica |
| [ADR-118](#adr-118) | Los estilos de la app son datos validados, nunca código: cinco incluidos, elegidos por el vecino y guardados solo en su teléfono | IA+Humano | aceptada | alta | Problema e impacto, Producto y UX, Implementacion tecnica |
| [ADR-119](#adr-119) | El mapa principal pasa a MapLibre GL con mapas base de OpenFreeMap; Leaflet queda de respaldo sin WebGL2 | IA+Humano | propuesta | alta | Producto y UX, Implementacion tecnica |
| [ADR-120](#adr-120) | Base UI para la hoja de detalle, el buscador de distritos y los avisos breves: se descarga solo al usarse | IA+Humano | propuesta | alta | Producto y UX, Implementacion tecnica |
| [ADR-121](#adr-121) | Editor de estilos propios: se guardan solo en el teléfono, pasan el mismo validador y la paleta del mapa, y no hay galería | IA+Humano | propuesta | alta | Producto y UX, Implementacion tecnica |
| [ADR-122](#adr-122) | Movimiento de la interfaz solo con CSS: pocas duraciones con nombre, sin librería, y apagado si el vecino pidió menos movimiento | IA+Humano | propuesta | alta | Producto y UX, Implementacion tecnica |
| [ADR-123](#adr-123) | Controles compartidos: chips, interruptor y campos con elementos nativos; el diálogo, con Base UI para descargarse al usarse | IA+Humano | propuesta | alta | Producto y UX, Implementacion tecnica |
| [ADR-124](#adr-124) | El backend de Ensayo corre en Vercel, dentro del mismo proyecto de Next.js; Cloud Run queda para producción | IA+Humano | propuesta | alta | Implementacion tecnica |
| [ADR-125](#adr-125) | Un verde fijo para «hecho», aparte del color de marca | IA+Humano | propuesta | alta | Producto y UX, Implementacion tecnica |
| [ADR-126](#adr-126) | Asfalto pasa a ser el estilo de fábrica y la marca pasa de verde menta a ámbar | IA+Humano | propuesta | alta | Producto y UX, Implementacion tecnica |
| [ADR-127](#adr-127) | Si falla una navegación, el service worker muestra una página propia con el 105, el 116 y el 106 | IA+Humano | propuesta | alta | Producto y UX, Implementacion tecnica |
| [ADR-128](#adr-128) | Las categorías se reconocen por su icono, y el ámbar relleno queda para actuar | IA+Humano | propuesta | alta | Producto y UX, Implementacion tecnica |
| [ADR-129](#adr-129) | La app usa el logotipo del núcleo de marca, el Hexágono Farola, y ajusta dos tonos de su paleta | IA+Humano | aceptada | alta | Producto y UX |
| [ADR-130](#adr-130) | Cuenta se ve en cuatro partes y el mapa se abre en el distrito elegido | IA+Humano | propuesta | alta | Producto y UX |
| [ADR-131](#adr-131) | En pantalla ancha, el mapa y su lista van lado a lado | IA+Humano | propuesta | alta | Producto y UX |
| [ADR-132](#adr-132) | Vercel le dice al backend la IP real, y el backend solo la cree con un secreto compartido | IA+Humano | propuesta | alta | Implementacion tecnica, Problema e impacto |
| [ADR-133](#adr-133) | Cloud Run llega a Cloud SQL por el socket /cloudsql, con un usuario que no administra Terraform | IA+Humano | propuesta | alta | Implementacion tecnica, Problema e impacto |
| [ADR-134](#adr-134) | Con la app oculta, el Círculo solo sigue consultando si puede avisar de un reporte cerca de un contacto | IA | propuesta | alta | Producto y UX |
| [ADR-138](#adr-138) | Con el GPS apagado, sin permiso o con la app oculta y sin lecturas, el Círculo deja de enviar el último punto | IA | propuesta | alta | Producto y UX |
| [ADR-139](#adr-139) | El Círculo se guarda por cuenta: quien entra después no comparte con los contactos de la persona anterior | IA | propuesta | media | Producto y UX |
| [ADR-140](#adr-140) | Solo se publica o confirma con un punto leído hace poco, y confirmar exige un margen de 150 m como mucho | IA | propuesta | alta | Producto y UX |
| [ADR-142](#adr-142) | Con poco alto para el tamaño de la letra, «Publicar» deja de ir pegado abajo y queda al final del paso | IA+Humano | propuesta | alta | Producto y UX |
| [ADR-135](#adr-135) | La app toma del núcleo los bordes, los espacios y los títulos, y una prueba la compara con sus tokens | IA+Humano | propuesta | alta | Producto y UX |
| [ADR-136](#adr-136) | La app usa las tres letras del núcleo, servidas por ella misma y sin adelantar ninguna | IA+Humano | propuesta | alta | Producto y UX |
| [ADR-137](#adr-137) | Al cambiar de pantalla el contenido entra con un fundido corto, puesto por una plantilla de Next | IA+Humano | propuesta | alta | Producto y UX |
| [ADR-141](#adr-141) | El sismo reciente sale en Inicio como una franja con el lugar ya reservado, y la pregunta se abre al tocarla | IA+Humano | propuesta | alta | Producto y UX |
| [ADR-143](#adr-143) | Motion para las pantallas, la hoja de detalle, el Mapa y las listas: se descarga después de abrir y la app no depende de él | IA+Humano | propuesta | media | Producto y UX, Implementacion tecnica |
| [ADR-144](#adr-144) | La repetición del toque que abre, cambia o cierra un aviso no activa nada: 500 ms y 24 px | IA | propuesta | alta | Producto y UX |
| [ADR-145](#adr-145) | El Mapa deja ver dónde fue un aviso y recuerda lo que se estaba mirando | IA | propuesta | alta | Producto y UX |
| [ADR-146](#adr-146) | La lista del Mapa empieza por lo más cercano y dice cómo está ordenada | IA | propuesta | alta | Producto y UX |
| [ADR-147](#adr-147) | Con el teléfono echado, el Mapa pone la barra a la izquierda y la lista o la ficha a la derecha | IA | propuesta | alta | Producto y UX |
| [ADR-148](#adr-148) | En Círculo, los avisos van juntos por persona: a la vista el más urgente y cuántos hay detrás | IA | propuesta | alta | Producto y UX, Problema e impacto |
| [ADR-149](#adr-149) | El Mapa ayuda a volver a los avisos, cada grupo dice qué hay dentro y el aviso abierto se muestra como un lugar aproximado | IA | propuesta | alta | Producto y UX, Problema e impacto |
| [ADR-150](#adr-150) | El aviso abierto en el Mapa va en la dirección: «Atrás» lo cierra y, con la red compartida, se puede compartir | IA | propuesta | alta | Producto y UX, Problema e impacto |
| [ADR-151](#adr-151) | Leer varios avisos sin perder el mapa: lista por esquina, «Anterior» y «Siguiente», sin vuelos de más y ficha a media altura | IA | propuesta | alta | Producto y UX, Problema e impacto |
| [ADR-152](#adr-152) | Los sismos del IGP se ofrecen cuando hay servidor, aunque los avisos sigan en cada teléfono | IA | propuesta | alta | Producto y UX, Problema e impacto |
| [ADR-153](#adr-153) | Cinco conexiones por instancia, y lo que el servidor no alcanza a atender recibe enseguida un mensaje claro | IA | propuesta | alta | Implementacion tecnica, Problema e impacto |
| [ADR-154](#adr-154) | Los filtros del Mapa van en una sola fila, con la fecha en un botón | IA+Humano | propuesta | alta | Producto y UX, Problema e impacto |
| [ADR-155](#adr-155) | Leer se cuenta por persona y no por dirección de internet; avisos y sismos salen de la memoria | IA | propuesta | alta | Implementacion tecnica, Problema e impacto |
| [ADR-156](#adr-156) | Un contacto guardado solo con su teléfono no tiene ubicación, y una posición inventada no suena en el teléfono | IA | propuesta | alta | Producto y UX, Problema e impacto |
| [ADR-157](#adr-157) | Al reintentar un envío sin respuesta, la app recibe el aviso que ya se publicó y no crea otro | IA | propuesta | alta | Implementacion tecnica, Problema e impacto |
| [ADR-158](#adr-158) | Enviar otro código reutiliza el contacto y da de baja el vínculo anterior | IA | propuesta | alta | Producto y UX, Problema e impacto |
| [ADR-159](#adr-159) | Con una ubicación imprecisa se dice el margen y no se afirma la distancia a una persona | IA | propuesta | alta | Producto y UX, Problema e impacto |
| [ADR-160](#adr-160) | «Atrás» en el paso 2 de Reportar vuelve al paso 1 | IA | propuesta | alta | Producto y UX, Problema e impacto |
| [ADR-161](#adr-161) | Los nombres de distrito esquivan los grupos del Mapa sin salir de su zona | IA | propuesta | alta | Producto y UX |
| [ADR-162](#adr-162) | El canal dice por qué un código del Círculo ya no sirve y la app deja de insistir | IA | propuesta | alta | Producto y UX, Implementacion tecnica |
| [ADR-163](#adr-163) | El aviso y todas sus confirmaciones se guardan en una sola escritura | IA | propuesta | alta | Implementacion tecnica, Problema e impacto |
| [ADR-164](#adr-164) | La lista de avisos solo viaja cuando cambió, y de la base solo sale lo que cambió | IA | propuesta | alta | Implementacion tecnica |
| [ADR-165](#adr-165) | Un permiso del Círculo que sirve no se reemplaza con otra clave | IA | propuesta | alta | Producto y UX, Implementacion tecnica |
| [ADR-166](#adr-166) | Los límites y las coincidencias se deciden con el turno de escritura tomado | IA | propuesta | alta | Implementacion tecnica, Problema e impacto |
| [ADR-167](#adr-167) | El Mapa promete solo lo que muestra: fechas según el servidor, el tipo en cada tarjeta y brújula solo al girar | IA | propuesta | alta | Producto y UX, Implementacion tecnica |
| [ADR-168](#adr-168) | Sin cuenta, la ficha del aviso ofrece entrar con Google y vuelve al mismo aviso | IA | propuesta | alta | Producto y UX, Implementacion tecnica |
| [ADR-169](#adr-169) | Inicio dice qué se ve cerca de casa y sube «Tu zona»; las fuentes de hospitales quedan a la vista y su detalle se pliega | IA | propuesta | alta | Producto y UX, Implementacion tecnica |
| [ADR-170](#adr-170) | La lista de avisos trae los 500 más nuevos de cada categoría y dice desde cuándo está completa | IA | propuesta | alta | Implementacion tecnica, Problema e impacto |
| [ADR-172](#adr-172) | Antes de publicar un aviso sin texto se pregunta una vez qué se vio | IA | propuesta | alta | Producto y UX, Problema e impacto |
| [ADR-173](#adr-173) | El plazo del Círculo se mide con la hora del servidor y al terminar se borra el punto | IA | propuesta | alta | Problema e impacto, Producto y UX |
| [ADR-174](#adr-174) | Los créditos del mapa abren completos y se pliegan en un botón «i» | IA+Humano | propuesta | alta | Producto y UX |
| [ADR-175](#adr-175) | Con una ubicación muy imprecisa, los hospitales salen del distrito elegido | IA+Humano | aceptada | alta | Problema e impacto, Producto y UX |
| [ADR-176](#adr-176) | Lo que cruza la entrada con Google se guarda en localStorage, por minutos | IA+Humano | propuesta | alta | Implementacion tecnica, Producto y UX |
| [ADR-177](#adr-177) | Por qué sismos ya vibró el teléfono se recuerda en localStorage, por una hora | IA+Humano | propuesta | alta | Problema e impacto, Producto y UX, Implementacion tecnica |
| [ADR-179](#adr-179) | «Hospitales cerca» va debajo de los tres números de Inicio, y la advertencia y las fuentes acompañan a la lista | IA | propuesta | alta | Producto y UX, Implementacion tecnica |
| [ADR-178](#adr-178) | El aviso a medio llenar sigue en memoria hasta 30 minutos fuera de Reportar | IA | propuesta | alta | Producto y UX, Problema e impacto |

---

## ADR-001

### La beta se construye como app Next.js sin dependencia de red blockchain

`2026-08-06` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El equipo de contratos trabaja en paralelo sobre Arbitrum. Si el frontend depende de contratos desplegados para arrancar, ninguna de las dos mitades puede demostrarse hasta el final y el riesgo se concentra el día de la demo.

**Alternativas descartadas.**

- *Esperar a que los contratos estén desplegados* — Bloquea el frontend varios días y deja la demo sin plan B.
- *Escribir el frontend contra un mock desechable* — El mock se tira a la basura y la integración real se escribe dos veces bajo presión.

**Decision.** El frontend habla con una interfaz `ChainAdapter`. La beta usa `MockChainAdapter` (local, determinista); el equipo de contratos implementa `ArbitrumChainAdapter` contra la MISMA interfaz. Se cambia con la variable NEXT_PUBLIC_CHAIN_MODE.

**Consecuencias.**

- La demo funciona siempre, aun sin RPC ni faucet.
- La integración con Arbitrum es un archivo nuevo, no una reescritura.
- Hay que mantener el mock fiel a la semántica de los contratos (mismos límites, mismos errores).

**Costo de revertir.** Bajo: borrar el adaptador simulado y dejar solo el real.

**Sirve a.** Implementacion tecnica, Ecosistema del hackathon, Pitch y demo

**Evidencia en el codigo.** `src/lib/chain/types.ts`, `src/lib/chain/mock-adapter.ts`, `src/lib/chain/index.ts`

---

## ADR-002

### Las reglas anti-Sybil viven en TypeScript puro y son la especificación del contrato

`2026-08-06` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** `TokenReward.sol` necesita reglas anti-farmeo. Si el frontend y el contrato implementan reglas distintas, el usuario ve una recompensa que la cadena rechaza.

**Alternativas descartadas.**

- *Reglas solo en Solidity* — El frontend no puede avisar antes de gastar gas y la UX se degrada.
- *Reglas duplicadas a mano en ambos lados* — Divergen en el primer cambio.

**Decision.** `src/lib/antisybil.ts` es una función pura, sin dependencias, con tests. Sus constantes (`POLITICA_RECOMPENSA`) son la especificación literal que el equipo de contratos porta a Solidity. El frontend valida antes de enviar; el contrato revalida en cadena.

**Consecuencias.**

- Los límites son testeables sin desplegar nada.
- El equipo de contratos recibe una spec ejecutable, no un párrafo en prosa.
- Duplicación consciente: validar dos veces es correcto, la cadena es la autoridad final.

**Costo de revertir.** Bajo.

**Sirve a.** Implementacion tecnica, Ecosistema del hackathon

**Evidencia en el codigo.** `src/lib/antisybil.ts`, `src/lib/antisybil.test.ts`

> **Necesita decision humana:** El equipo de contratos debe confirmar que los límites (3 reportes/hora, 1 por zona cada 15 min) son los que se codifican en TokenReward.sol.

---

## ADR-003

### El hash on-chain es SHA-256 sobre JSON canónico

`2026-08-06` · autor: **IA** · estado: **aceptada** · reversibilidad: **media**

**Contexto.** `ReportRegistry.sol` guarda un `bytes32 contentHash`. Hay que decidir qué se hashea y cómo, o dos clientes producirán hashes distintos para el mismo reporte.

**Alternativas descartadas.**

- *keccak256 (nativo de EVM)* — Requiere una librería extra en el navegador; SHA-256 está en Web Crypto sin dependencias y también son 32 bytes.
- *Hashear el JSON tal como salga* — El orden de las claves cambia el hash. No es reproducible.

**Decision.** Serialización canónica (claves ordenadas, coordenadas en microgrados enteros) y SHA-256 vía Web Crypto. El resultado es un `0x…` de 32 bytes que entra directo como `bytes32`.

**Consecuencias.**

- Cualquiera puede recomputar el hash desde la evidencia y verificar el reporte.
- Coordenadas truncadas a ~11 m: privacidad y determinismo en el mismo paso.
- Si el equipo prefiere keccak256, se cambia una sola función.

**Costo de revertir.** Medio: cambia el hash de los reportes ya anclados.

**Sirve a.** Implementacion tecnica, Ecosistema del hackathon

**Evidencia en el codigo.** `src/lib/hash.ts`, `src/lib/hash.test.ts`

> **Necesita decision humana:** Confirmar con el equipo de contratos: ¿SHA-256 o keccak256 en ReportRegistry.sol?

---

## ADR-004

### Mapa con Leaflet + OpenStreetMap, sin API key

`2026-08-06` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El MVP necesita mapa en tiempo real. Mapbox exige token y cuota; una key vencida o ausente rompe la demo delante del jurado.

**Alternativas descartadas.**

- *Mapbox GL* — Depende de una API key que puede faltar en Vercel el día de la demo.

**Decision.** Leaflet + teselas de OpenStreetMap, cargado con import dinámico y `ssr: false`. Cero variables de entorno para que el mapa funcione.

**Consecuencias.**

- El mapa funciona en un deploy limpio sin configurar nada.
- Estética menos pulida que Mapbox; se compensa con marcadores propios (divIcon).
- Migrar a Mapbox después es un cambio localizado en un componente.

**Costo de revertir.** Bajo.

**Sirve a.** Producto y UX, Pitch y demo

**Evidencia en el codigo.** `src/components/mapa/MapaLeaflet.tsx`, `src/components/mapa/MapaReportes.tsx`

---

## ADR-005

### Identidad pseudónima local en la beta; wallet abstraction queda como costura

`2026-08-06` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El diseño acordado exige pseudonimato por wallet sin seed phrases visibles (Privy/Web3Auth). Integrar Privy hoy añade una dependencia con configuración de dashboard que el equipo aún no tiene.

**Alternativas descartadas.**

- *Integrar Privy ya* — Requiere App ID y configuración externa; bloquea la beta desplegable.
- *Pedir wallet tipo MetaMask* — Contradice la decisión de producto: el vecino no maneja seed phrases.

**Decision.** La beta genera un pseudónimo determinista en el dispositivo (`vecino-####` + dirección derivada) guardado en localStorage, detrás de la interfaz `IdentidadProvider`. Privy entra reemplazando ese proveedor, sin tocar pantallas.

**Consecuencias.**

- La experiencia 'sin seed phrase' se puede demostrar hoy.
- Hay que decir con transparencia que la wallet de la beta no firma transacciones reales.
- El punto de integración está aislado en un archivo.

**Costo de revertir.** Bajo.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/identidad.ts`, `src/components/proveedores/AppProvider.tsx`

---

## ADR-006

### La arquitectura es un dato, no un dibujo

`2026-08-06` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** Se pide una pestaña 'Arquitectura' que exhiba cómo está construido el programa. Un diagrama estático se desactualiza en el primer commit y el jurado lo detecta.

**Alternativas descartadas.**

- *Imagen o diagrama estático* — Se desincroniza del código y no es verificable.
- *Documento Markdown a mano* — Se duplica con la pantalla de la app.

**Decision.** `src/data/arquitectura.json` es la única fuente de verdad. La pestaña Arquitectura lo renderiza y `docs/ARQUITECTURA.md` se genera desde él con `npm run docs`. `npm run docs:check` falla si el doc quedó desactualizado.

**Consecuencias.**

- Imposible que la documentación y la app digan cosas distintas.
- El jurado ve, dentro del producto, el estado real de cada módulo (listo / simulado / pendiente).
- Editar arquitectura obliga a editar un JSON validado, no prosa suelta.

**Costo de revertir.** Bajo.

**Sirve a.** Implementacion tecnica, Pitch y demo

**Evidencia en el codigo.** `src/data/arquitectura.json`, `scripts/generate-docs.mjs`, `src/app/arquitectura/page.tsx`

---

## ADR-007

### Los estados simulados se etiquetan como simulados dentro del producto

`2026-08-06` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El pitch exige transparencia sobre qué es MVP y qué sería producto real. Un jurado que descubre por su cuenta que algo es falso castiga más que uno al que se lo advierten.

**Alternativas descartadas.**

- *Ocultar el modo simulado para que la demo se vea completa* — Riesgo reputacional alto y contradice la decisión de comunicación del equipo.

**Decision.** Todo lo simulado lleva una etiqueta visible en la UI (`Simulado`) y aparece en la pestaña Arquitectura bajo 'Límites honestos de la beta': anclaje on-chain, escalamiento a autoridad, revelación selectiva y storage IPFS.

**Consecuencias.**

- El jurado ve honestidad como característica, no como debilidad.
- El equipo tiene una lista exacta de lo que falta conectar.

**Costo de revertir.** Bajo: la etiqueta desaparece sola cuando el adaptador real entra.

**Sirve a.** Pitch y demo, Problema e impacto

**Evidencia en el codigo.** `src/components/ui/EtiquetaSimulado.tsx`, `src/data/arquitectura.json`

---

## ADR-008

### Dos categorías de reporte, ni una más

`2026-08-06` · autor: **IA+Humano** · estado: **reemplazada** · reversibilidad: **alta**

**Contexto.** El alcance fijado en CLAUDE.md limita el MVP a 2 categorías. La tentación de agregar más (sismos, accidentes) diluye el tiempo restante antes del 12 de agosto.

**Alternativas descartadas.**

- *Agregar 'sismo sentido'* — Está marcado como roadmap en docs/PROYECTO.md, no como núcleo.

**Decision.** Solo `actividad_sospechosa` e `infraestructura`. Las categorías viven en un catálogo tipado; agregar una es un objeto nuevo, pero requiere una entrada en esta bitácora.

**Consecuencias.**

- El flujo completo funciona end-to-end antes de ampliar.
- El catálogo tipado impide categorías inventadas en tiempo de ejecución.

**Costo de revertir.** Bajo.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `src/lib/categorias.ts`

---

## ADR-009

### Persistencia local en el dispositivo, sin base de datos

`2026-08-06` · autor: **IA** · estado: **reemplazada** · reversibilidad: **media**

**Contexto.** La beta necesita que los reportes sobrevivan a recargar la página durante la demo. Montar Postgres o Supabase añade infraestructura, credenciales y un punto de fallo.

**Alternativas descartadas.**

- *Base de datos gestionada (Supabase/Neon)* — Infraestructura y credenciales que el MVP no necesita: la fuente de verdad final es la cadena, no un servidor.

**Decision.** localStorage detrás de un repositorio (`src/lib/repositorio.ts`). El deploy en Vercel es estático + rutas API sin estado.

**Consecuencias.**

- Cero credenciales, cero costo, despliegue inmediato.
- Los reportes no se comparten entre dispositivos: en la demo se explica que el índice compartido lo dan los eventos del contrato.
- Los datos sembrados dan la sensación de red activa desde el primer arranque.

**Costo de revertir.** Medio: cambiar la implementación del repositorio, no las pantallas.

**Sirve a.** Implementacion tecnica, Producto y UX

**Evidencia en el codigo.** `src/lib/repositorio.ts`, `src/lib/seed.ts`

---

## ADR-010

### El escalamiento a autoridad es una ruta API real con destino simulado

`2026-08-06` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** La doble ruta de respuesta (red vecinal + autoridad) es parte central de la propuesta. No hay convenio con ningún serenazgo para el hackathon.

**Alternativas descartadas.**

- *Botón que solo cambia el estado en pantalla* — No demuestra que la costura de integración exista.
- *Integrar WhatsApp/SMS real* — Requiere proveedor, número verificado y costo; no aporta puntaje adicional.

**Decision.** `POST /api/escalamiento` valida el payload, genera un ticket con folio y responde con el destino que recibiría el municipio. Si existe `ESCALATION_WEBHOOK_URL`, reenvía de verdad; si no, responde en modo simulado y lo declara en la respuesta.

**Consecuencias.**

- El contrato de integración con el municipio ya está escrito y documentado.
- Conectar un serenazgo real es configurar una variable de entorno.

**Costo de revertir.** Bajo.

**Sirve a.** Problema e impacto, Implementacion tecnica

**Evidencia en el codigo.** `src/app/api/escalamiento/route.ts`

---

## ADR-011

### Interfaz en español peruano y diseño mobile-first oscuro

`2026-08-06` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El usuario es un vecino de Lima usando el teléfono, muchas veces de noche y con una mano.

**Alternativas descartadas.**

- *Interfaz bilingüe* — Duplica trabajo sin sumar en la rúbrica.

**Decision.** Español, tema oscuro por defecto, barra de pestañas inferior con área táctil ≥44 px, respeto de safe-area en iPhone, y un botón de reporte destacado al centro. Sin scroll horizontal en 360 px de ancho.

**Consecuencias.**

- Coherente con el contexto de uso real (noche, urgencia, una mano).
- El jurado prueba la demo desde su propio teléfono sin fricción.

**Costo de revertir.** Bajo.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/app/globals.css`, `src/components/navegacion/BarraPestanas.tsx`

---

## ADR-012

### Arbitrum como capa de asentamiento, no como adorno

`2026-08-06` · autor: **IA** · estado: **reemplazada** por [ADR-104](#adr-104) · reversibilidad: **baja**

**Contexto.** El criterio 'Uso del ecosistema Arbitrum' pesa 20% y exige que la tecnología sea parte esencial, no decorativa. Esa integración la ejecuta el equipo de contratos.

**Alternativas descartadas.**

- *Anclar en L1 Ethereum* — El costo por reporte hace inviable el volumen vecinal.
- *Solo base de datos centralizada* — Elimina la razón de ser: prueba inmutable sin depender de una institución.

**Decision.** Arbitrum es la razón por la que el modelo cierra: un reporte por vecino por día a costo de L1 es inviable; en Arbitrum el anclaje cuesta fracciones de centavo. La beta deja preparado: chainId 421614/42161, formato de enlaces al explorador, ABIs y el costo estimado por reporte visible en la UI. Stylus queda anotado como candidato para la verificación geoespacial por su costo de cómputo.

**Consecuencias.**

- El argumento de por qué Arbitrum es defendible con números, no con adjetivos.
- El equipo de contratos hereda direcciones, ABIs y red ya cableadas.

**Costo de revertir.** Alto: es la premisa del proyecto.

**Sirve a.** Ecosistema del hackathon, Pitch y demo, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/chain/redes.ts`, `src/lib/chain/abis.ts`, `docs/SIGUIENTES-PASOS-ARBITRUM.md`

---

## ADR-013

### Toda decisión de la IA queda registrada aquí antes de escribir el código

`2026-08-06` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El proyecto se desarrolla con asistencia de IA a alta velocidad. Sin un registro, en tres días nadie recuerda por qué algo está así y el equipo revierte decisiones buenas o repite las malas.

**Alternativas descartadas.**

- *Documentar al final* — Al final no hay tiempo y se escribe una racionalización, no la decisión real.
- *Confiar en los mensajes de commit* — No capturan las alternativas descartadas ni la reversibilidad.

**Decision.** Cada decisión no trivial se agrega a `src/data/decisiones.json` con alternativas descartadas, reversibilidad y a qué criterio de la rúbrica sirve. `npm run validate` rechaza entradas incompletas. Las que llevan `requiere_validacion_humana: true` se muestran destacadas para que una persona las apruebe.

**Consecuencias.**

- El equipo puede auditar el criterio de la IA sin leer todo el código.
- Las decisiones que necesitan aprobación humana no se pierden entre commits.
- Cuesta un minuto por decisión.

**Costo de revertir.** Bajo.

**Sirve a.** Implementacion tecnica, Pitch y demo

**Evidencia en el codigo.** `src/data/decisiones.json`, `scripts/validate-data.mjs`, `docs/REGLAS-IA.md`

---

## ADR-014

### Prueba de presencia: la beta mide corroboración, no tiempo de app abierta

`2026-08-06` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** docs/PROYECTO.md descarta explícitamente recompensar 'tiempo de app abierta'. Hay que traducir 'prueba de presencia' a algo implementable en días.

**Alternativas descartadas.**

- *Prueba de presencia criptográfica completa* — Es un proyecto de investigación en sí mismo; no cabe antes del 12 de agosto.
- *Recompensa fija por reporte* — Es exactamente lo que el equipo decidió evitar: farmeable sin salir de casa.

**Decision.** La recompensa base se multiplica por corroboración independiente: otro pseudónimo distinto reportando la misma categoría a menos de 300 m dentro de 30 minutos. Sin corroboración, la recompensa queda en estado 'pendiente de corroboración'.

**Consecuencias.**

- El incentivo premia estar donde pasan las cosas, no tener la app abierta.
- Sigue siendo atacable por un adversario con varios dispositivos: se declara como límite conocido.
- La regla es una función pura testeada, lista para portar a Solidity.

**Costo de revertir.** Bajo.

**Sirve a.** Implementacion tecnica, Problema e impacto, Ecosistema del hackathon

**Evidencia en el codigo.** `src/lib/antisybil.ts`, `src/lib/antisybil.test.ts`

> **Necesita decision humana:** Decidir con el equipo si la recompensa se mintea al reportar (optimista) o solo tras corroborarse (conservador). La beta implementa el conservador.

---

## ADR-015

### El nombre del distrito se resuelve en el dispositivo, sin servicio de geocoding

`2026-08-06` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El mapa y las tarjetas necesitan mostrar 'San Juan de Lurigancho' en vez de un par de números. Lo natural sería llamar a un servicio de geocoding inverso.

**Alternativas descartadas.**

- *Geocoding inverso (Nominatim, Google, Mapbox)* — Enviaría la coordenada del vecino a un tercero en cada reporte, que es exactamente lo que el producto promete no hacer. Además añade una dependencia de red en el momento más crítico del flujo.
- *Mostrar solo las coordenadas* — Un par de números no le dice nada al vecino ni al jurado.

**Decision.** Una lista corta de 16 distritos de referencia con sus centroides, y se elige el más cercano. No es geocodificación y no se presenta como tal: si el punto queda a más de 12 km de todos, dice 'Zona sin referencia'.

**Consecuencias.**

- La coordenada nunca sale del dispositivo para resolver un nombre.
- Funciona sin conexión y sin latencia.
- La precisión es de distrito, no de calle: suficiente para la interfaz, y se declara como aproximación.

**Costo de revertir.** Bajo: es una función pura de un solo archivo.

**Sirve a.** Producto y UX, Implementacion tecnica, Problema e impacto

**Evidencia en el codigo.** `src/lib/zonas.ts`

---

## ADR-016

### Cabeceras de seguridad en next.config.ts, con una CSP honesta sobre lo que no protege

`2026-08-07` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** La app se despliega en Vercel y va a circular por WhatsApp. Sin cabeceras no hay ninguna política de seguridad. El riesgo real es el inverso al habitual: una directiva mal puesta rompe el mapa o el GPS delante del jurado, y eso cuesta más que la protección que aporta.

**Alternativas descartadas.**

- *Declarar las cabeceras en vercel.json* — Solo se verían en producción. En next.config.ts aplican también en `next start`, así que la política se prueba en local antes de desplegar — que es justo lo que permitió verificar que las teselas y la geolocalización siguen funcionando.
- *CSP estricta con nonces por middleware* — Exige un middleware.ts que volvería dinámicas las 5 rutas hoy estáticas, a cambio de un endurecimiento que no cabe verificar antes del 12 de agosto.
- *No poner CSP* — object-src 'none', base-uri 'self' y form-action 'self' valen aunque script-src lleve 'unsafe-inline'.

**Decision.** CSP y cabeceras en `next.config.ts`, solo en producción. script-src y style-src llevan 'unsafe-inline' porque Next serializa el payload RSC en scripts inline y los marcadores del mapa se pintan con atributo style; img-src incluye data: y blob: por las miniaturas de canvas y la vista previa de la foto. Los orígenes de Arbitrum y Pinata ya están permitidos para que la integración del equipo no falle en silencio. Permissions-Policy declara geolocation=(self) y camera=(self): verificado en el navegador con document.featurePolicy.allowsFeature(), no asumido.

**Consecuencias.**

- Verificado contra el build real: teselas 4/4, los 12 marcadores conservan color, cero violaciones en consola.
- Con 'unsafe-inline' la CSP no es defensa anti-XSS y hay que decirlo así en el pitch; lo que sí aporta es acotar orígenes, formularios y base URI.
- Se omiten a propósito X-Frame-Options, COEP y HSTS manual: romperían el iframe de las plataformas de hackathon, las teselas y un futuro dominio propio.
- Queda la válvula CSP_MODO=report-only para degradar sin tocar código si algo falla el 11 de agosto.

**Costo de revertir.** Bajo: una variable de entorno pasa la CSP a solo-reporte, o se borra el bloque headers().

**Sirve a.** Implementacion tecnica, Producto y UX

**Evidencia en el codigo.** `next.config.ts`

---

## ADR-017

### Sin analítica de terceros, aunque Vercel la ofrezca en un clic

`2026-08-07` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** Al configurar el despliegue, lo natural es añadir @vercel/analytics y @vercel/speed-insights: son de primera parte, pesan poco y se activan con una línea.

**Alternativas descartadas.**

- *Añadir Vercel Analytics y Speed Insights* — El producto promete que la ubicación del vecino no sale del dispositivo y que no hay servidor propio guardando nada. Incluir un script que reporta la navegación de cada usuario a un tercero contradice esa promesa, y es exactamente el tipo de detalle que un jurado atento encuentra revisando el bundle.
- *Añadirla solo en preview* — Complica la configuración para medir a un público que son cuatro personas del equipo.

**Decision.** No se instala analítica de terceros. Si en algún momento hace falta medir, se hace con métricas agregadas del lado del servidor, sin identificar sesiones, y se registra aquí antes.

**Consecuencias.**

- Coherencia entre lo que el pitch promete y lo que el bundle hace.
- Dos dependencias menos que puedan romper el build.
- No hay datos de uso de la demo: se acepta a cambio de no contradecir la propuesta de valor.

**Costo de revertir.** Bajo, pero exigiría revisar el discurso de privacidad del pitch.

**Sirve a.** Problema e impacto, Pitch y demo, Implementacion tecnica

**Evidencia en el codigo.** `package.json`, `src/app/layout.tsx`

> **Necesita decision humana:** Confirmar que el equipo está de acuerdo en renunciar a métricas de uso de la demo a cambio de coherencia con la promesa de privacidad.

---

## ADR-018

### Vercel se configura solo; lo que sí bloquea el build es un secreto expuesto

`2026-08-07` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** Hay que decidir cuánto configurar en vercel.json, si CI debe bloquear el despliegue y qué debería impedir que un build salga a producción.

**Alternativas descartadas.**

- *vercel.json con buildCommand, installCommand y outputDirectory* — Vercel detecta Next.js solo. Fijar esos comandos a mano añade tres formas de que el deploy se rompa al cambiar algo del proyecto, sin ganar nada.
- *Bloquear el despliegue con el resultado de GitHub Actions* — Un build roto ya no llega a producción: Vercel conserva el deployment anterior. Añadir un bloqueo es una vía más de fallo el día de la demo.
- *No validar el entorno* — Un secreto con prefijo NEXT_PUBLIC_ se publica en el bundle sin que nadie se entere.

**Decision.** `vercel.json` mínimo (solo `$schema` y `framework`). CI en GitHub Actions corre `npm run check` y `npm run build` como red de seguridad, sin bloquear el despliegue. Lo que sí aborta el build es `scripts/preflight-env.mjs`, y solo por dos motivos: un secreto con prefijo NEXT_PUBLIC_ o una NEXT_PUBLIC_SITE_URL malformada. Todo lo demás son avisos.

**Consecuencias.**

- El único build que se cae es el que publicaría un secreto o el que iba a fallar igual más adelante con un error peor.
- La región de las funciones se elige en el panel, no en vercel.json: un valor no soportado allí tumbaría el deploy.
- El equipo tiene los pasos del panel escritos en docs/DESPLIEGUE.md en vez de en un archivo que Vercel podría interpretar distinto.

**Costo de revertir.** Bajo.

**Sirve a.** Implementacion tecnica, Pitch y demo

**Evidencia en el codigo.** `vercel.json`, `.github/workflows/ci.yml`, `scripts/preflight-env.mjs`, `docs/DESPLIEGUE.md`

---

## ADR-019

### Tercera categoría: sismo sentido, como agregado comunitario y no como detector

`2026-08-07` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El equipo pidió incorporar reporte de sismos. ADR-008 había cerrado el catálogo en dos categorías, pero docs/PROYECTO.md sección 6 ya identificaba una versión liviana como la única viable antes del 12 de agosto: reportar 'lo sentí' reutilizando la infraestructura existente, al estilo del 'Did You Feel It?' del USGS.

**Alternativas descartadas.**

- *Motor de detección propio con acelerómetros* — Es procesamiento de señal e infraestructura de sensores en tiempo real, un proyecto aparte que además no usa el ecosistema Arbitrum — diluiría dos criterios de la rúbrica a la vez. docs/PROYECTO.md ya lo descartaba.
- *Ensanchar el radio de corroboración para sismos* — Un sismo lo siente toda la ciudad, así que el radio tendría que ser de decenas de kilómetros — y entonces dos cuentas cualesquiera de Lima se corroborarían entre sí. Sería un agujero anti-Sybil a cambio de nada, porque el panel comunitario no reparte tokens.
- *Añadir un campo de intensidad al reporte* — Cambiaría el modelo de dominio y el payload canónico que el equipo de contratos está portando. La intensidad se captura con chips que rellenan la descripción: mismo valor de interfaz, cero cambios en el contrato.

**Decision.** Se agrega `sismo_sentido` con `indiceContrato: 2` (los índices ya escritos en cadena no se reordenan). El panel 'lo sentiste' aparece cuando dos o más vecinos distintos reportan en 30 minutos y muestra el agregado por zona y la intensidad más repetida. Es informativo: la recompensa se calcula con las mismas reglas anti-Sybil que cualquier otra categoría, sin excepciones.

**Consecuencias.**

- Reutiliza mapa, hash, anclaje y recompensa sin código nuevo en la capa de cadena.
- El texto dice siempre 'vecinos reportaron', nunca 'se detectó un sismo de magnitud X': la app no puede saber eso.
- Los reportes de sismo rara vez alcanzarán el multiplicador, porque exige otro vecino a menos de 300 m. Es el precio consciente de no debilitar el anti-Sybil.
- El pitch pasa de 'roadmap futuro' a 'ya funciona', con el límite declarado de que cuenta reportes, no mide sismos.
- Reemplaza a ADR-008: el catálogo queda en tres categorías.

**Costo de revertir.** Bajo: quitar la entrada del catálogo. El índice 2 quedaría reservado y no se reutiliza.

**Sirve a.** Problema e impacto, Producto y UX, Implementacion tecnica, Pitch y demo

**Evidencia en el codigo.** `src/lib/categorias.ts`, `src/lib/sismos.ts`, `src/lib/sismos.test.ts`, `src/components/sismos/AvisoSismo.tsx`

> **Necesita decision humana:** Confirmar con el equipo de contratos que `uint8 category` acepta el índice 2 y que ReportRegistry no valida un máximo de 2 categorías.

---

## ADR-020

### La detección de distrito afirmaba con seguridad un distrito equivocado

`2026-08-07` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** Un miembro del equipo reportó desde su ubicación real y la app lo ubicó en Miraflores. La causa estaba en la implementación de ADR-015: `nombreDeZona()` elegía el más cercano de solo 16 distritos de referencia, con un radio de tolerancia de 12 km. Desde casi cualquier punto de Lima hay un centroide de esa lista a menos de 12 km, así que la función nunca decía 'no sé' y siempre afirmaba un distrito — con frecuencia el equivocado. Quien estaba en Surquillo, Barranco, San Borja, Lince o Jesús María aparecía en Miraflores. No es un detalle estético: la etiqueta de zona viaja en el aviso que recibe la autoridad.

**Alternativas descartadas.**

- *Geocodificación inversa con un servicio externo* — Sigue vigente la razón de ADR-015: enviaría la coordenada exacta del vecino a un tercero en cada reporte, que es justo lo que el producto promete no hacer.
- *Solo ampliar la lista de distritos* — Reduce el error pero no lo elimina: en distritos grandes el centroide queda lejos del borde. Sin admitir la incertidumbre, la app seguiría afirmando con seguridad algo que a veces es falso.
- *Mostrar solo las coordenadas y quitar el nombre* — Un par de números no le sirve ni al vecino ni al serenazgo que recibe el aviso.

**Decision.** Tres cambios juntos. (1) La lista pasa de 16 a 49 referencias, cubriendo Lima Metropolitana y el Callao. (2) El radio de confianza baja a 2.5 km y el máximo a 8 km: más allá el texto dice 'Cerca de X' o 'Zona sin referencia' en vez de afirmar. (3) La app muestra la precisión que reporta el navegador y avisa cuando supera los 200 m, porque en una laptop la ubicación viene por wifi y ningún catálogo de distritos puede arreglar un error de kilómetros. Además el vecino puede corregir el distrito a mano antes de publicar.

**Consecuencias.**

- Siete distritos que antes caían en Miraflores ahora resuelven bien, con tests de regresión que lo fijan.
- La app admite cuando no está segura, en vez de inventar con confianza.
- La corrección manual cambia solo la etiqueta que se muestra y se envía a la autoridad; `zonaId`, que alimenta el límite anti-Sybil por zona, se sigue derivando de la coordenada. Si fuera editable sería un modo trivial de saltarse el límite.
- Queda un límite conocido: cerca del borde de un distrito grande la estimación puede seguir apuntando al vecino de al lado. Por eso lo que se envía a la autoridad es la coordenada, no el nombre.

**Costo de revertir.** Bajo: es una función pura de un solo archivo con sus tests.

**Sirve a.** Producto y UX, Problema e impacto, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/zonas.ts`, `src/lib/zonas.test.ts`, `src/components/reportar/FlujoReporte.tsx`

> **Necesita decision humana:** Verificar en el celular, desde tu distrito real, que ahora aparece el correcto y que el margen de precisión que muestra es razonable. Si sigue fallando con ±20 m de precisión, avísame el distrito y la coordenada para ajustar el centroide.

---

## ADR-021

### Login con Google opcional: da continuidad entre dispositivos, no identidad pública

`2026-08-07` · autor: **IA+Humano** · estado: **reemplazada** · reversibilidad: **alta**

**Contexto.** El equipo pidió incorporar login de usuario, con Google como método suficiente. El riesgo evidente es contradecir la promesa central del producto: identidad pseudónima por defecto. Un login mal planteado convertiría a Vecino Seguro en una app más que sabe quién eres.

**Alternativas descartadas.**

- *Que la cuenta de Google sea la identidad pública del vecino* — Rompe el diseño acordado en ADR-005 y la razón de ser del proyecto. Nadie reporta a un vecino peligroso con su nombre y foto al lado.
- *Login obligatorio* — Cada paso previo al primer reporte cuesta usuarios, y el producto presume de no pedir registro. Reportar tiene que seguir funcionando sin cuenta.
- *Integrar Privy o Web3Auth ahora* — Es lo correcto para producción y sigue en el roadmap, pero exige configuración de dashboard que el equipo aún no tiene. Google resuelve hoy lo que se pidió.
- *Guardar las cuentas en una base de datos* — Crearía justo lo que el producto promete no tener: un servidor con los datos de los vecinos, que alguien puede pedir o filtrar.

**Decision.** Auth.js v5 con Google, opcional. La sesión es un JWT en cookie firmada, sin base de datos. El alias público se deriva por SHA-256 del identificador de la cuenta, así que entrar desde otro teléfono devuelve el MISMO seudónimo y los mismos reportes propios — que es lo que resuelve el login. La cuenta de Google nunca se muestra a la red ni toca la cadena: es exactamente la identidad real que IdentityEscrow custodiaría bajo 2-de-3.

**Consecuencias.**

- Wallet abstraction demostrable hoy: continuidad entre dispositivos sin que nadie vea una seed phrase.
- La app sigue funcionando sin credenciales configuradas: el botón no aparece y todos usan su seudónimo local.
- La disponibilidad del proveedor se consulta a /api/auth/providers en runtime. Leer process.env en el layout no bastaba: las páginas son estáticas y el valor quedaba horneado en el build — verificado fallando antes de corregirlo.
- Las 12 rutas siguen estáticas: no se usa middleware ni auth() en server components.
- La derivación del alias es de demostración, no una KDF: produce un identificador estable, no una llave con la que firmar.
- Quien opera la plataforma podría vincular cuenta y alias, porque la derivación es pública. Es el mismo supuesto que ya asume IdentityEscrow, y hay que decirlo así.

**Costo de revertir.** Bajo: quitar el proveedor deja a todos con su seudónimo local, que es el camino por defecto y nunca se retiró.

**Sirve a.** Producto y UX, Implementacion tecnica, Problema e impacto

**Evidencia en el codigo.** `src/auth.ts`, `src/lib/identidad.ts`, `src/lib/identidad.test.ts`, `src/components/cuenta/AccesoGoogle.tsx`, `src/components/proveedores/SesionProvider.tsx`

---

## ADR-022

### Pantalla de bienvenida en el primer arranque, no una barrera de login

`2026-08-07` · autor: **IA+Humano** · estado: **reemplazada** · reversibilidad: **alta**

**Contexto.** Al probar la app, el equipo esperaba ver el login al abrirla y no lo encontró. El acceso vivía dentro de la pestaña Cuenta (ADR-021) y había que ir a buscarlo: existía pero era invisible. El problema real no era la falta de login, era la falta de presentación.

**Alternativas descartadas.**

- *Login obligatorio al iniciar* — Rompe la promesa central de que se puede reportar sin registro, que está en el pitch y escrita en la propia pantalla de Cuenta. Además mete fricción justo antes de la acción que la app existe para hacer, y penaliza el criterio de UX.
- *Dejarlo solo en la pestaña Cuenta* — Es lo que ya estaba y el equipo comprobó en la práctica que nadie lo encuentra.
- *Mostrar la bienvenida solo si Google está configurado* — Hoy no lo está, así que no se vería nada y el problema seguiría igual. Además la pantalla vale por sí sola como presentación del producto, que la app no tenía.

**Decision.** Pantalla a pantalla completa en el primer arranque, una sola vez, con la propuesta de valor en tres líneas y dos salidas: 'Continuar con Google' y 'Entrar sin cuenta'. No bloquea: descartarla deja la app completa. Si no hay credenciales de Google, la pantalla igual aparece y lo dice, en vez de fingir que el login no existe.

**Consecuencias.**

- El acceso deja de ser invisible sin convertirse en un peaje.
- La app gana la presentación que le faltaba: quien la abre por primera vez entiende qué es antes de tocar nada.
- Un toque extra en el primer arranque. Solo una vez, y la bandera vive en el dispositivo.
- Quien ya entró con Google no la ve nunca.
- Se lee después de montar para no romper la hidratación: las páginas siguen siendo estáticas.

**Costo de revertir.** Bajo: se quita un componente del layout.

**Sirve a.** Producto y UX, Pitch y demo

**Evidencia en el codigo.** `src/components/bienvenida/PantallaBienvenida.tsx`, `src/app/layout.tsx`

---

## ADR-023

### Tu ubicación actual es visible siempre, con cuenta o sin ella

`2026-08-07` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** Ver dónde estás solo era posible pulsando un icono pequeño en una esquina del mapa, y el resultado se perdía al cambiar de pestaña. El equipo pidió que la ubicación se vea siempre y que no dependa de estar logueado. Es coherente con el producto: la app promete funcionar completa sin registro, así que atar la ubicación a la sesión sería incoherente.

**Alternativas descartadas.**

- *Pedir el permiso automáticamente al abrir la app* — Un navegador que recibe la petición sin gesto previo del usuario suele bloquearla de forma permanente. Se perdería la ubicación para siempre a cambio de ahorrar un toque.
- *Dejar el estado dentro del componente del mapa* — Se perdía al navegar y no servía para el resto de pantallas.
- *getCurrentPosition en vez de watchPosition* — Da una foto fija. 'Mi ubicación actual' implica que se mantenga al día mientras la persona camina.

**Decision.** `UbicacionProvider` vive en el layout, FUERA del proveedor de sesión, para que quede claro en el código que no depende del login. Al montar consulta el estado del permiso —lo que no abre ninguna ventana— y solo si ya estaba concedido empieza a seguir la posición; si no, espera al gesto del usuario. Se muestra en Inicio con el distrito y el margen de precisión, y en el mapa con el punto y su círculo de incertidumbre.

**Consecuencias.**

- La ubicación sobrevive al cambio de pestaña: se pide una vez, no en cada pantalla.
- El flujo de reporte arranca con la posición ya conocida y aun así pide una lectura fresca: en una emergencia, esperar al GPS con la pantalla en blanco es lo que hace que la gente cierre la app.
- Se dibuja el margen de error real en vez de fingir un punto exacto.
- Verificado con el permiso denegado (explica cómo reactivarlo) y con GPS simulado: 'Estas en Surquillo · ±24 m', punto en el mapa y persistencia entre pestañas, todo sin sesión iniciada.
- watchPosition consume más batería que una lectura puntual. Aceptable para el MVP; si el uso crece habrá que revisarlo.

**Costo de revertir.** Bajo: es un proveedor y dos componentes de presentación.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `src/components/proveedores/UbicacionProvider.tsx`, `src/components/ubicacion/TarjetaUbicacion.tsx`, `src/components/mapa/MapaReportes.tsx`

---

## ADR-024

### El mapa se aísla del resto de la interfaz y la app fija su escala de z-index

`2026-08-07` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El equipo reportó errores de compatibilidad entre pantallas, sobre todo en el mapa. La auditoría encontró la causa común: Leaflet trae su propia escala de z-index (paneles 200-700, controles 800-1000) y su contenedor no crea contexto de apilamiento, así que convivía en el mismo plano que la barra de pestañas (50), la hoja de detalle (60) y la bienvenida (100). Además, dos reglas del tema oscuro apuntaban a `.mapa-oscuro .leaflet-container` con combinador descendiente, pero react-leaflet pone ambas clases en el MISMO div: nunca aplicaron, y el mapa se veía con el gris #ddd de Leaflet y la atribución en blanco sobre fondo oscuro.

**Alternativas descartadas.**

- *Subir los overlays de la app por encima de 1000* — Es una carrera armamentística: cada librería que se agregue vuelve a competir. Aislar el mapa resuelve la clase entera de una vez.
- *Sobrescribir los z-index de Leaflet uno por uno* — Frágil ante cualquier actualización de la librería y difícil de razonar seis días antes de una demo.
- *Dejarlo como estaba porque en portrait no se notaba* — El recorte por overflow ocultaba el problema, no lo resolvía. Bastaba una hoja a pantalla completa o un cambio de alto para que apareciera.

**Decision.** El contenedor del mapa lleva `isolate`, así que todo lo de Leaflet queda encerrado en su caja y no puede competir con el chrome de la app. La escala de la app (10 / 50 / 60 / 100) queda documentada en globals.css. Los selectores del tema pasan a `.mapa-oscuro.leaflet-container` sin espacio. Se añade un ResizeObserver que llama a `invalidateSize()`, porque Leaflet mide su contenedor una sola vez y `h-[46dvh]` cambia cuando se oculta la barra del navegador móvil.

**Consecuencias.**

- Verificado: el fondo del mapa pasó de rgb(221,221,221) a rgb(10,12,15) y la atribución de blanco a oscuro.
- Cualquier overlay futuro solo tiene que respetar la escala documentada; ya no hay que pensar en Leaflet.
- Se corrigieron además dos fallos que dejaban la app inutilizable: la pantalla de bienvenida sin scroll (en horizontal el botón de entrar quedaba fuera y no había salida) y la píldora de estado saliéndose de su tarjeta en Arquitectura.
- El mapa ahora recuerda el encuadre del usuario: filtrar o cerrar un reporte ya no lo devuelve de un salto a otro sitio.
- Lección para el equipo: con react-leaflet, el className que se le pasa aterriza en el mismo elemento que `.leaflet-container`. Nunca usar combinador descendiente para estilarlo.

**Costo de revertir.** Bajo: son clases y selectores, sin cambios de arquitectura.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/app/globals.css`, `src/components/mapa/MapaReportes.tsx`, `src/components/mapa/MapaLeaflet.tsx`, `src/components/bienvenida/PantallaBienvenida.tsx`, `src/components/arquitectura/PanelArquitectura.tsx`

---

## ADR-025

### El círculo de cuidado sale del laboratorio y entra a producción

`2026-08-07` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **media**

**Contexto.** El login con Google quedó funcionando en producción pero no en el preview de Lab_Dai: las variables de entorno de Vercel se asignan por entorno, no por rama, y el preview además está detrás de Deployment Protection y tiene otro dominio que Google no reconoce como callback. Arreglarlo exigía duplicar variables, registrar otra URI de redirección y convivir con un muro de SSO. El equipo decidió que era más simple llevar la rama a producción, donde las credenciales y el callback ya funcionan.

**Alternativas descartadas.**

- *Duplicar las variables en el entorno Preview y registrar el callback del preview en Google* — Tres pasos de configuración, un dominio más en el cliente OAuth de producción y un preview que igual no se puede compartir por Deployment Protection. Mucha ceremonia para una rama.
- *Probar el círculo solo en local con localhost, que ya está registrado* — Es lo que yo habría hecho para iterar, pero no permite probarlo desde un teléfono real ni enseñárselo a nadie, que es justo lo que el equipo quiere hacer.
- *Cambiar la rama de producción de Vercel a Lab_Dai* — Deja main sin desplegar y convierte una rama de laboratorio en la fuente de verdad. Confuso para el equipo de contratos, que espera main.

**Decision.** Se fusiona Lab_Dai en main. El círculo pasa a ser funcionalidad de producto: seis pestañas (la de Círculo solo con sesión iniciada), ADR-101 pasa de propuesta a aceptada, y se limpian de todo el repositorio las afirmaciones de que es una rama experimental fuera de alcance.

**Consecuencias.**

- El círculo funciona en el dominio de producción sin tocar ni una variable ni el cliente OAuth.
- Entra en la demo del 12 de agosto, con lo que el pitch debe cubrirlo en vez de ignorarlo.
- Las dos preguntas de producto de ADR-101 siguen SIN responder: cómo se evita que se use para controlar en vez de cuidar, y si se acepta el servidor que exige el tiempo real de verdad. Que esté en producción no las cierra.
- Sigue siendo la única parte de la app que exige cuenta, y sigue estando simulado el transporte de la ubicación del contacto. Ambas cosas están etiquetadas dentro del producto.
- La rama Lab_Dai deja de ser necesaria; queda como historia.

**Costo de revertir.** Medio: hay que quitar la pestaña, el proveedor y sus datos sembrados, y revisar el pitch. Nada de la cadena depende de esto.

**Sirve a.** Producto y UX, Problema e impacto, Pitch y demo

**Evidencia en el codigo.** `src/app/circulo/page.tsx`, `src/components/proveedores/CirculoProvider.tsx`, `CLAUDE.md`, `README.md`

> **Necesita decision humana:** Decidir cómo se presenta el círculo en el pitch. Si se muestra, hay que poder responder la pregunta de control vs cuidado delante del jurado; si no se responde bien, es la funcionalidad que más fácil se vuelve en contra. La alternativa es tenerla en la app pero no demostrarla.

---

## ADR-026

### El acceso deja de depender de la pantalla de bienvenida

`2026-08-07` · autor: **IA+Humano** · estado: **reemplazada** · reversibilidad: **alta**

**Contexto.** El equipo abrio la web y no encontro forma de entrar ni de elegir modo demostracion. La causa: la pantalla de bienvenida de ADR-022 solo aparece una vez por dispositivo, y una vez descartada el unico acceso volvia a estar escondido dentro de la pestana Cuenta. Es el mismo problema que ADR-022 pretendia resolver, reaparecido en cuanto alguien ya habia visitado el sitio.

**Alternativas descartadas.**

- *Mostrar la bienvenida en cada visita hasta que la persona inicie sesion* — Convierte en peaje recurrente algo que se diseno para no serlo, y castiga justamente a quien decidio usar la app sin cuenta, que es el camino por defecto del producto.
- *Poner el boton de Google en todas las cabeceras* — El acceso compite con el indicador de red y con la accion de cada pantalla. Inicio es donde tiene sentido, porque es la pantalla de presentacion.
- *Dejarlo como estaba y explicar que hay que ir a Cuenta* — Si una persona del propio equipo no lo encuentra, un jurado tampoco.

**Decision.** Entrada permanente en la cabecera de Inicio: un boton Entrar cuando no hay sesion, y el avatar con enlace a Cuenta cuando la hay. No bloquea nada. Ademas, Cuenta gana un boton para volver a ver la bienvenida, pensado para ensayar la demo desde el principio. La clave de localStorage se mueve a src/lib/bienvenida.ts para que pantalla y boton no se desincronicen.

**Consecuencias.**

- Entrar es visible desde el primer segundo sin convertirse en una barrera.
- Se puede ensayar la demo desde la pantalla de bienvenida las veces que haga falta.
- Si no hay credenciales de Google configuradas, el boton no aparece: la app sigue funcionando con el alias local.
- El indicador de red baja a su propia linea en Inicio para no competir con el acceso.

**Costo de revertir.** Bajo: un componente y una linea en la cabecera.

**Sirve a.** Producto y UX, Pitch y demo

**Evidencia en el codigo.** `src/components/inicio/AccesoRapido.tsx`, `src/lib/bienvenida.ts`, `src/app/page.tsx`, `src/components/cuenta/PanelCuenta.tsx`

---

## ADR-027

### El acceso pasa a ser una puerta: sin cuenta no se entra

`2026-08-07` · autor: **IA+Humano** · estado: **reemplazada** · reversibilidad: **alta**

**Contexto.** El equipo probo la pantalla de bienvenida de ADR-022 y la describio como "un popup en lugar de una seccion que limita el acceso". La observacion tiene dos partes y ambas eran correctas: se comportaba como aviso descartable en vez de puerta, y ademas SE SENTIA como popup porque la app se renderizaba primero y la pantalla aparecia encima medio segundo despues.

**Alternativas descartadas.**

- *Mantener la bienvenida descartable de ADR-022* — Es lo que habia y el equipo, que es quien decide el producto, pidio explicitamente lo contrario tras verlo funcionando.
- *Puerta solo en las pantallas sensibles* — Deja la incoherencia de tener media app abierta y media cerrada, y obliga a explicar en cada pantalla por que si o por que no.
- *Puerta sin valvula de escape* — Un despliegue sin credenciales de Google —o cualquiera trabajando en local sin .env— quedaria con la aplicacion entera inaccesible y sin forma de diagnosticarlo desde dentro.

**Decision.** Sin sesion no se entra. La puerta se resuelve ANTES de pintar nada de la app: mientras se consulta la sesion se muestra una espera sobria, y solo entonces se decide entre la puerta y el contenido, de modo que nunca se ve la app por debajo. Si el despliegue no tiene credenciales de Google, la puerta deja pasar.

**Consecuencias.**

- Se acabo la sensacion de ventana emergente: el orden de render es lo que la producia, no el estilo.
- La promesa de "reportar sin registro" deja de ser cierta y se reescribio en todos los sitios donde estaba: pantallas, README, guion del pitch y datos de arquitectura. Sostenerla habria sido mentir en la demo.
- Se pierde el argumento de friccion cero, que sumaba en el criterio de UX. A cambio se gana coherencia con la revelacion selectiva: ahora si existe una identidad real que revelar bajo orden judicial, cosa que un seudonimo puramente local no tenia.
- Reemplaza a ADR-022 y a ADR-026, y deja obsoleta la parte de ADR-021 que declaraba el login opcional.
- El circulo (ADR-102) deja de ser la excepcion que exige cuenta, porque ahora la exige toda la app.

**Costo de revertir.** Bajo en codigo —quitar el envoltorio del layout— pero habria que volver a reescribir los textos. Conviene no ir y venir.

**Sirve a.** Producto y UX, Pitch y demo, Problema e impacto

**Evidencia en el codigo.** `src/components/acceso/PuertaAcceso.tsx`, `src/app/layout.tsx`, `docs/PITCH.md`

---

## ADR-028

### Version de escritorio: la misma app con barra lateral, no un rediseño

`2026-08-07` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** En pantalla grande la app era una columna de movil de 512 px flotando en el centro, con una barra de pestanas pegada al fondo del monitor. El jurado y el equipo la ven casi siempre desde un portatil, asi que esa primera impresion pesa.

**Alternativas descartadas.**

- *Rediseñar con paneles a dos columnas (mapa y lista lado a lado)* — Es el rediseño correcto para escritorio pero duplica los estados de cada pantalla a cinco dias de la demo, justo en el componente mas fragil.
- *Detectar el ancho con JavaScript y renderizar dos navegaciones distintas* — Introduce diferencia entre lo que se pinta en el servidor y en el cliente. Con clases responsivas no hay hidratacion que pueda discrepar.
- *Dejarlo como estaba* — Una app que en un monitor de 27 pulgadas se ve como un telefono al centro parece sin terminar, y eso cuesta en el criterio de producto.

**Decision.** La misma barra con dos formas, resueltas por clases responsivas: abajo y horizontal en movil, lateral de 240 px desde el punto de corte md, con la marca y los nombres completos. El contenido se desplaza para dejarle sitio y la columna de lectura pasa de 512 a 672 px. El mapa gana altura en escritorio.

**Consecuencias.**

- En escritorio se aprovecha el espacio sin tocar una sola pantalla: solo la navegacion y el ancho del contenedor.
- Verificado que movil no cambia: barra inferior de 56 px, marca oculta, Arquit. abreviado y areas tactiles de 55 a 75 px.
- En escritorio caben los nombres completos, asi que Arquitectura deja de ir abreviada.
- No es un layout de escritorio de verdad: sigue siendo una columna. Un panel a dos columnas para el mapa queda como siguiente paso si sobra tiempo.

**Costo de revertir.** Bajo: quitar las clases md: de la barra y del layout.

**Sirve a.** Producto y UX, Pitch y demo

**Evidencia en el codigo.** `src/components/navegacion/BarraPestanas.tsx`, `src/app/layout.tsx`, `src/components/mapa/MapaReportes.tsx`

---

## ADR-029

### Ronda de mejoras de experiencia guiada por auditoria

`2026-08-07` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** Ocho agentes auditaron la app en cuatro dimensiones de experiencia (accesibilidad, retroalimentacion, flujo de reporte, orientacion) y cada hallazgo se contrasto de forma adversarial. Sobrevivieron catorce; tres se refutaron por estar ya resueltos.

**Alternativas descartadas.**

- *Aplicar los catorce hallazgos* — Varios eran de prioridad baja y tocaban el historial del navegador o el modelo de datos. A cinco dias de la demo, el riesgo no se paga.
- *Aplicar solo lo cosmetico* — Habria dejado fuera los dos que de verdad hacen dano: perder el borrador al fallar y enterrar el boton de emergencia.

**Decision.** Se aplican los de prioridad alta y los medios baratos. Lo mas importante: al fallar un reporte ya no se pierde el borrador (antes el unico boton borraba foto, texto y ubicacion, y el limite anti-Sybil de 15 minutos por zona lo dispara en cualquier demo); el boton de llamar a la autoridad sube por encima del hash y del token; el token --color-tenue pasa de 3.14:1 a 5.29:1 de contraste; el boton de publicar se ancla al pulgar; y hay foco visible para teclado en toda la app.

**Consecuencias.**

- Contraste medido con la formula WCAG: 5.82 / 5.29 / 4.76 sobre los tres fondos, contra 3.45 / 3.14 / 2.82 antes.
- Verificado que un rechazo por limite de zona conserva el texto escrito y devuelve al paso 2.
- El orden de la pantalla de exito ya no entierra la emergencia bajo los detalles de blockchain, que era el caso de robo en curso.
- Vibracion al publicar, porque en la calle la persona puede no estar mirando la pantalla. Nunca es la unica senal: iOS Safari no la soporta.
- Cambiar de categoria ya no arrastra la sugerencia de la anterior, que publicaba descripciones falsas.
- Quedan sin aplicar por riesgo o coste: el historial del navegador para cerrar la hoja, el enlace profundo a un reporte y el bloqueo de scroll del fondo.

**Costo de revertir.** Bajo: son cambios locales y un token de color.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `src/app/globals.css`, `src/components/reportar/FlujoReporte.tsx`, `src/components/reportes/HojaDetalle.tsx`

---

## ADR-030

### ArbitrumChainAdapter se construye ahora, firmando con wallet inyectada como paso intermedio

`2026-08-07` · autor: **IA** · estado: **reemplazada** por [ADR-104](#adr-104) · reversibilidad: **alta**

**Contexto.** docs/SIGUIENTES-PASOS-ARBITRUM.md asignaba `ArbitrumChainAdapter` al equipo de contratos porque dependia de que ellos definieran el patron de firma. Pero la interfaz `AdaptadorCadena` ya estaba cerrada (ADR-001) y esperar bloquea la activacion el dia que entreguen las direcciones: ese dia deberia ser solo cargar variables de entorno.

**Alternativas descartadas.**

- *Esperar a que el equipo de contratos escriba el adaptador* — Es exactamente el riesgo que ADR-001 ya evito para el resto del frontend: concentrar trabajo critico en los ultimos dias.
- *Bloquear el adaptador hasta decidir Privy vs Web3Auth* — La firma de transacciones y la wallet abstraction para UX son dos problemas distintos. Una wallet inyectada (MetaMask) firma perfectamente mientras tanto, y expone el mismo tipo de proveedor EIP-1193 que usara una wallet embebida despues.

**Decision.** `src/lib/chain/arbitrum-adapter.ts` implementa `AdaptadorCadena` con `viem`, firmando con lo que devuelva `src/lib/chain/proveedor-inyectado.ts` (hoy: `window.ethereum`). `chain/index.ts` intenta este adaptador cuando `integracionCadenaLista()`; si falla al construirlo (por ejemplo, sin wallet inyectada en ese momento), cae al simulado con aviso en consola, igual que el comportamiento previo.

**Consecuencias.**

- El dia que el equipo de contratos entregue las 3 direcciones, activar es cargar variables de entorno en Vercel y redesplegar: cero codigo nuevo.
- Cuando se decida Privy/Web3Auth, el cambio se limita a `proveedor-inyectado.ts`; el adaptador no se reescribe.
- Mientras tanto, anclar un reporte de verdad requiere que el vecino tenga una wallet inyectada instalada — no aplica a la demo con el adaptador simulado, que sigue siendo el modo por defecto.

**Costo de revertir.** Bajo: borrar arbitrum-adapter.ts y la rama de chain/index.ts que lo invoca; el simulado sigue funcionando igual.

**Sirve a.** Implementacion tecnica, Ecosistema del hackathon

**Evidencia en el codigo.** `src/lib/chain/arbitrum-adapter.ts`, `src/lib/chain/proveedor-inyectado.ts`, `src/lib/chain/index.ts`

---

## ADR-031

### El evento ReportSubmitted necesita llevar el CID: el ABI esperado original no lo tenia

`2026-08-07` · autor: **IA** · estado: **reemplazada** por [ADR-104](#adr-104) · reversibilidad: **alta**

**Contexto.** docs/SIGUIENTES-PASOS-ARBITRUM.md §6 pide 'resolver el CID de cada reporte contra el gateway de IPFS' al leer el indice compartido desde eventos, pero el ABI esperado en src/lib/chain/abis.ts (y la interfaz EntradaAnclaje que ya recibe `cid`) nunca lo enviaba a `submitReport` ni lo emitia en `ReportSubmitted`. Sin ese campo, un reporte de otro dispositivo no puede mostrar su evidencia: no hay ningun otro lugar on-chain de donde leerlo.

**Alternativas descartadas.**

- *Mantener el ABI como estaba y resolver el CID con un indice off-chain aparte* — Reintroduce una base de datos centralizada por la puerta trasera, justo lo que ADR-009 y ADR-012 evitan a proposito: la cadena es la fuente de verdad compartida.
- *No sincronizar evidencia de otros dispositivos, solo descripcion vacia y sin foto* — Es peor que la alternativa elegida sin ganar nada a cambio: el campo cuesta lo mismo agregarlo al evento que no agregarlo, y sin el la funcionalidad principal de la seccion 6 del handoff queda coja para siempre, no solo para el MVP.

**Decision.** `submitReport` gana un parametro `string cid` y `ReportSubmitted` lo emite (no indexado, no cambia los topics existentes). Documentado en abis.ts como el contrato de interfaz vigente.

**Consecuencias.**

- Los tres puntos que ya usaban la firma anterior (submitReport, getReport, el evento) cambian a la vez: es una correccion, no una extension incremental.
- El equipo de contratos tiene que confirmar esto antes de fijar ReportRegistry.sol — todavia no esta desplegado, asi que el costo de este cambio es minimo si se avisa ahora.
- Sin esta correccion, la lectura de eventos (ADR-032) no podria mostrar evidencia de reportes ajenos nunca, ni siquiera en produccion.

**Costo de revertir.** Bajo mientras no haya contratos desplegados: es cambiar 3 lineas en abis.ts. Alto despues del despliegue.

**Sirve a.** Implementacion tecnica, Ecosistema del hackathon

**Evidencia en el codigo.** `src/lib/chain/abis.ts`, `docs/SIGUIENTES-PASOS-ARBITRUM.md`

---

## ADR-032

### El indice compartido fusiona lo local completo con lo remoto best-effort, por contentHash

`2026-08-07` · autor: **IA** · estado: **reemplazada** · reversibilidad: **alta**

**Contexto.** docs/SIGUIENTES-PASOS-ARBITRUM.md §6 pide reconstruir el mapa multi-dispositivo leyendo `ReportSubmitted` con `getLogs`. El evento (incluso corregido por ADR-031) no lleva descripcion ni corroboraciones — esos datos solo existen en el dispositivo que reporto o en eventos de TokenReward que esta version no lee.

**Alternativas descartadas.**

- *No mostrar reportes remotos hasta tener todos sus campos* — Deja el mapa multi-dispositivo vacio hasta un trabajo que no esta planeado para el MVP; peor que mostrar una version incompleta y etiquearlo.
- *Sincronizar tambien corroboraciones leyendo TokenReward.corroborate()* — Expande el alcance de esta pasada sin que el equipo lo haya pedido. Se anota como siguiente paso, no se construye ahora (REGLAS-IA.md: no expandir sin justificacion fuerte).

**Decision.** `src/lib/chain/eventos.ts` expone `leerReportesDesdeCadena` (IO: getLogs + `TokenReward.pendingReward` por reporte) y `fusionarConCadena` (pura, con test): si el `contentHash` de un evento ya existe en los reportes locales, gana la version local completa; si no, se reconstruye una version con seudonimo, zona y evidencia (via el cid del evento) pero con `corroboraciones: []` y `descripcion: ""`.

**Consecuencias.**

- El vecino ve reportes de otros dispositivos apenas hay contratos desplegados, sin esperar a un indexador aparte.
- Los reportes remotos se ven visiblemente mas pobres que los propios (sin descripcion, sin foto salvo que haya cid) — es honesto, no oculta el limite.
- Las corroboraciones de otros dispositivos no se reflejan todavia: la recompensa mostrada para un reporte remoto puede no coincidir con la que otro vecino ve en su propio dispositivo hasta que se lea TokenReward.corroborate().
- AppProvider vuelve a leer la cadena en cada carga (no se persiste en localStorage), asi que el costo es una llamada RPC extra al abrir la app en modo arbitrum.

**Costo de revertir.** Bajo: quitar la llamada en AppProvider deja el mapa solo con reportes locales, como hoy.

**Sirve a.** Implementacion tecnica, Ecosistema del hackathon, Producto y UX

**Evidencia en el codigo.** `src/lib/chain/eventos.ts`, `src/lib/chain/eventos.test.ts`, `src/components/proveedores/AppProvider.tsx`

---

## ADR-033

### Los tres contratos se escriben ahora, con Hardhat 3 aislado en contracts/ como proyecto propio

`2026-08-07` · autor: **IA** · estado: **reemplazada** por [ADR-104](#adr-104) · reversibilidad: **alta**

**Contexto.** Verificado: cero archivos .sol existian en el repo. Las tres interfaces (ABIs, constantes de antisybil.ts, indices de categoria) ya estaban cerradas, asi que no hacia falta esperar a nadie mas para escribirlas. `npm install` de Hardhat resolvio a la version 3, que es ESM puro y no puede compartir el package.json de la raiz (CommonJS, usado por Next.js).

**Alternativas descartadas.**

- *Foundry en vez de Hardhat* — forge/cast/anvil no estan instalados en este entorno y el instalador agrega friccion y riesgo a 5 dias del 12 de agosto. Hardhat es un paquete npm mas, y npm ya funciona probado en este repo.
- *hardhat.config.ts en la raiz del repo, compartiendo package.json con el frontend* — Hardhat 3 exige `"type": "module"` en el package.json mas cercano; forzarlo en la raiz habria convertido todo el proyecto Next.js (CommonJS hoy) a ESM de un cambio, un riesgo desproporcionado para lo que se necesitaba.
- *Esperar a que el equipo de contratos escriba esto en otro repo* — Es la misma logica que ya goberno ADR-001 y ADR-030: esperar concentra el riesgo en los ultimos dias y dejaria la demo sin nada real que mostrar en Arbiscan.

**Decision.** `contracts/` es un proyecto npm anidado, independiente, con su propio package.json (`"type": "module"`), su propio node_modules y su propio hardhat.config.ts. Se excluyo de `tsconfig.json` y `eslint.config.mjs` de la raiz (que por defecto incluyen **/*.ts sin acotar a src/). El frontend gana tres scripts de conveniencia (`contracts:compile`, `contracts:test`, `contracts:deploy:sepolia`) que llaman a `npm --prefix contracts`, pero **no** se agregaron a `npm run check` ni a `npm run build`: Solidity no puede romper el build de Vercel. Se escribieron los tres contratos completos (ReportRegistry, TokenReward, IdentityEscrow) con tests — 26 tests en Solidity (forge-std, incluye replicar los casos aplicables de antisybil.test.ts) y 1 test de integracion en TypeScript con viem — pero no se desplegaron: eso requiere una wallet con fondos que la IA no tiene ni debe pedir.

**Consecuencias.**

- `npm run check` en la raiz sigue exactamente igual (verificado: mismos 93 tests, mismo resultado) antes y despues de este cambio.
- Instalar dependencias de contratos requiere `cd contracts && npm install` una vez, aparte del `npm install` del frontend — documentado en docs/SIGUIENTES-PASOS-ARBITRUM.md.
- El deploy real a Arbitrum Sepolia y la verificacion en Arbiscan quedan como accion manual de quien tenga una wallet fondeada — el modulo de Hardhat Ignition (`contracts/ignition/modules/VecinoSeguro.ts`) y `contracts/.env.example` ya estan listos para que sea solo correr un comando.

**Costo de revertir.** Bajo mientras no haya deploy real: borrar la carpeta contracts/ y las tres lineas de exclusion en tsconfig/eslint.

**Sirve a.** Implementacion tecnica, Ecosistema del hackathon

**Evidencia en el codigo.** `contracts/hardhat.config.ts`, `contracts/package.json`, `contracts/contracts/ReportRegistry.sol`, `contracts/contracts/TokenReward.sol`, `contracts/contracts/IdentityEscrow.sol`, `contracts/ignition/modules/VecinoSeguro.ts`, `tsconfig.json`, `eslint.config.mjs`

---

## ADR-034

### Donde vive el limite de frecuencia, y por que corroborate() no revalida geometria on-chain

`2026-08-07` · autor: **IA** · estado: **reemplazada** por [ADR-104](#adr-104) · reversibilidad: **media**

**Contexto.** src/lib/antisybil.ts dice literalmente 'ESTE ARCHIVO ES LA ESPECIFICACION DE TokenReward.sol', pero TokenReward no tiene ninguna funcion que se llame al momento de reportar — submitReport vive en ReportRegistry. Si el limite de 3 reportes/hora y 15 min/zona no se aplica en algun punto de la cadena, la frase 'el cliente valida antes de gastar gas; la cadena revalida y tiene la ultima palabra' (comentario del propio antisybil.ts) seria falsa: cualquiera podria llamar submitReport sin pasar por el frontend. Ademas, el ABI de corroborate(reportId) (src/lib/chain/abis.ts) no recibe coordenadas del corroborador, asi que el contrato no puede repetir el chequeo de radio de 300 m que si hace buscarCorroboraciones() en el cliente.

**Alternativas descartadas.**

- *Dejar el limite de frecuencia sin aplicar en ningun contrato, tal como sugeria la atribucion literal a TokenReward.sol* — TokenReward no tiene ningun punto de entrada al que llegue una wallet en el momento de reportar. Atribuirle el limite sin darle una funcion que lo aplique lo habria dejado como comentario, no como regla.
- *Cambiar el ABI de corroborate() para que reciba latE6/lngE6 y repetir el calculo de distancia (haversine) en Solidity* — Es otro cambio de interfaz — el pedido de esta sesion fue seguir las reglas ya establecidas, no volver a cambiarlas. Ademas, haversine en punto fijo es cara en la EVM: es exactamente el argumento que ya sostiene a Stylus como candidato de roadmap en arquitectura.json, no algo para resolver a las apuradas.
- *Recompensa optimista: mintear en submitReport, sin esperar corroboracion* — ADR-014 ya decidio el modelo conservador para el frontend (recompensa.estado se muestra 'pendiente_corroboracion' sin corroborar). El contrato tiene que ser consistente con lo que la UI ya promete.

**Decision.** El limite de frecuencia se aplica dentro de ReportRegistry.submitReport (el unico punto de entrada real), con errores custom (LimiteHorarioExcedido, ZonaEnEspera) y storage O(1) por wallet. TokenReward se queda con la parte economica: corroborate(reportId) valida lo que puede sin coordenadas (que quien corrobora no sea el autor, que no repita corroboracion sobre el mismo reporte, que ocurra dentro de los 30 minutos de POLITICA_RECOMPENSA.ventanaCorroboracionMs) pero NO repite el chequeo de radio — es una senal solo del cliente en esta version, limite declarado y no oculto (coherente con 'el anti-Sybil del MVP es basico', ya admitido en docs/PROYECTO.md). El patron de recompensa es conservador y pull en dos pasos: corroborate() fija el monto final (10 VSG base x 1.5 en la primera corroboracion) sin mintear nada; claim() — solo el autor, solo una vez, solo si ya esta liberado — es quien de verdad emite el ERC-20.

**Consecuencias.**

- Un reporte que nunca se corrobora nunca paga nada, ni siquiera la base — es literalmente lo que dice ADR-014 ('sin corroboracion la recompensa queda pendiente_corroboracion'), sin ningun plazo de expiracion inventado. Puede ser duro para produccion; para la demo del hackathon es facil de escenificar corroborando.
- Las corroboraciones no verifican distancia on-chain: alguien podria corroborar un reporte al otro lado de la ciudad y el contrato no lo detectaria. El cliente si lo filtra hoy; si esto preocupa para produccion, la solucion correcta es extender el ABI de corroborate() con coordenadas, medir el costo real en gas, y recien ahi decidir si vale la pena Stylus.
- IdentityEscrow implementa 2-de-3 = sujeto + plataforma (owner del contrato) + una direccion de autoridad configurable — coincide con UMBRAL_REVELACION de abis.ts y con la descripcion de docs/PROYECTO.md.

**Costo de revertir.** Medio si ya hay contratos desplegados con vecinos usandolos (migrar balances y estado de reportes); bajo mientras siga sin desplegar.

**Sirve a.** Implementacion tecnica, Ecosistema del hackathon, Problema e impacto

**Evidencia en el codigo.** `contracts/contracts/ReportRegistry.sol`, `contracts/contracts/TokenReward.sol`, `contracts/contracts/IdentityEscrow.sol`, `contracts/contracts/ReportRegistry.t.sol`, `contracts/contracts/TokenReward.t.sol`, `contracts/contracts/IdentityEscrow.t.sol`

---

## ADR-035

### El acceso vuelve a ser mixto: navegar es libre, reportar exige cuenta real

`2026-08-07` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El equipo pidio una forma de entrar sin Google. Al conversarlo se aclaro que el problema real no era falta de un proveedor alternativo: era que ADR-027 volvio obligatoria una cuenta para TODA la app, incluso solo para mirar el mapa o leer Inicio, y eso le costo al producto el argumento de friccion cero frente a las apps municipales competidoras (docs/PROYECTO.md). La razon de ADR-027 seguia siendo valida para reportar (que exista una identidad real que revelar bajo orden judicial), pero no aplicaba a navegar.

**Alternativas descartadas.**

- *Revertir ADR-027 por completo (volver a identidad puramente local, sin cuenta obligatoria en ningun lado)* — Tambien se conversó con el equipo. Pierde la razon completa de ADR-027: sin cuenta real en ningun punto, la revelacion selectiva vuelve a no tener nada que abrir para quien reporta.
- *Agregar un boton 'Entrar sin cuenta' dentro de la puerta total existente* — Deja la app entera detras de una decision binaria en la puerta (cuenta real vs invitado) en vez de pedir la cuenta solo cuando la accion la necesita de verdad. Un invitado que solo queria ver el mapa igual se topa con la puerta.

**Decision.** src/lib/acceso.ts define RUTAS_PROTEGIDAS = ['/reportar', '/circulo'] con rutaRequiereSesion(), funcion pura con test. PuertaAcceso.tsx (src/components/acceso/PuertaAcceso.tsx) deja de ser un gate global: renderiza el contenido de inmediato en cualquier ruta no protegida, sin esperar la sesion, y solo bloquea /reportar y /circulo hasta que haya sesion (o hasta que se confirme que Google no esta configurado, la misma valvula de siempre). El boton de Google, al entrar, redirige de vuelta a la ruta protegida original en vez de siempre a Inicio.

**Consecuencias.**

- Se recupera la friccion cero para explorar el producto (Inicio, Mapa, Arquitectura, Cuenta), que era el argumento que ADR-027 sacrificaba explicitamente.
- Reportar y Circulo (ADR-102) siguen exigiendo una cuenta real: el argumento de 'existe una identidad que revelar bajo orden judicial' sigue siendo cierto para quien de verdad reporta, que es a quien le aplica.
- README.md y docs/PITCH.md se actualizaron: ya no describen una puerta total ni abren el guion de demo con el login como primer paso obligatorio.
- ADR-027 pasa a 'reemplazada' — no se borra, queda como registro de por que existio la puerta total y por que se ajusto.

**Costo de revertir.** Bajo: PuertaAcceso.tsx vuelve a evaluar sin mirar la ruta.

**Sirve a.** Producto y UX, Problema e impacto, Pitch y demo

**Evidencia en el codigo.** `src/lib/acceso.ts`, `src/lib/acceso.test.ts`, `src/components/acceso/PuertaAcceso.tsx`, `README.md`, `docs/PITCH.md`

> **Necesita decision humana:** ADR-027 ya habia pasado por validacion humana con la advertencia explicita de que se perdia el argumento de 'reportar sin registro'. Esta decision lo recupera a medias (navegar si, reportar no) — confirmar que el equipo esta de acuerdo con el punto medio y no esperaba una reversion total.

---

## ADR-036

### Renombrar el repositorio y el proyecto de Vercel a Vecino Seguro

`2026-08-07` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El producto se llama Vecino Seguro desde el commit inicial: paquete, manifiesto PWA, metadatos, marca en pantalla, claves de localStorage y documentacion. La infraestructura, en cambio, conservaba un nombre temprano: el repositorio era JoseFM2808/Red-Vecinal y el proyecto de Vercel publicaba en red-vecinal-chi.vercel.app. Esa URL es lo primero que ve un jurado que abre la demo el 12 de agosto.

**Alternativas descartadas.**

- *Dejar la infraestructura con el nombre viejo* — La URL de la demo habria dicho red-vecinal-chi.vercel.app mientras toda la app dice Vecino Seguro. Es la clase de incoherencia que un jurado lee como proyecto improvisado.
- *Renombrar tambien la carpeta local de trabajo* — Vive dentro de OneDrive y es el directorio de trabajo activo. Renombrarla fuerza una re-sincronizacion completa a cinco dias de la entrega y no cambia nada de lo que ve el jurado.
- *Comprar un dominio propio en vez de renombrar* — DNS, certificado y propagacion a cinco dias de la demo, por una mejora estetica. NEXT_PUBLIC_SITE_URL queda como via de escape si aparece un dominio despues.

**Decision.** Se renombra el repositorio a JoseFM2808/Vecino-Seguro y el proyecto de Vercel, cuyo dominio de produccion pasa a vecino-seguro.vercel.app. El remote local se reapunta con git remote set-url. El codigo no se toca: urlBase() ya deduce el dominio de VERCEL_PROJECT_PRODUCTION_URL, que Vercel inyecta sola. La carpeta local sigue llamandose Red-Vecinal a proposito.

**Consecuencias.**

- Verificado: vecino-seguro.vercel.app responde 200 y el dominio viejo red-vecinal-chi.vercel.app responde 404.
- Verificado: /api/auth/providers ya devuelve el callback en el dominio nuevo.
- Riesgo abierto: el deploy vigente se construyo ANTES del rename, asi que og:url y og:image siguen apuntando al dominio muerto. El enlace compartido por WhatsApp sale con tarjeta rota hasta que se haga Redeploy.
- Riesgo abierto: si la URI de redireccion nueva no se registra en Google Cloud Console, el login con Google falla con redirect_uri_mismatch en plena demo.
- GitHub redirige el nombre viejo, asi que un clon ya existente del equipo de contratos sigue funcionando sin tocar nada.
- El campo homepage del repositorio en GitHub todavia apunta al dominio viejo.
- La carpeta local es el unico rastro del nombre antiguo y es invisible para el jurado.

**Costo de revertir.** Bajo: renombrar de vuelta en GitHub y en Vercel y correr git remote set-url. GitHub mantiene la redireccion en ambos sentidos.

**Sirve a.** Pitch y demo, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/url-base.ts`, `src/app/layout.tsx`, `docs/DESPLIEGUE.md`

> **Necesita decision humana:** Quedan tres pasos manuales que la IA no puede hacer y que rompen la demo si se olvidan. 1) Redeploy en Vercel: los metadatos de Open Graph se congelan en el build y el deploy actual todavia anuncia red-vecinal-chi.vercel.app, que ya da 404. 2) Antes del Redeploy, revisar que NEXT_PUBLIC_SITE_URL no este fijada al dominio viejo en las variables de Vercel: tiene prioridad sobre la deteccion automatica y sobrevivria al Redeploy. 3) Anadir https://vecino-seguro.vercel.app/api/auth/callback/google como URI de redireccion autorizada en Google Cloud Console.

---

## ADR-037

### Una landing auto explicativa en /landing, fuera de la barra de pestanas

`2026-08-07` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** docs/CAPACITACINES.md recoge cinco workshops del hackathon. El primero ("Como ganar en una Hackathon Web3") insiste en que gana el equipo que resuelve un problema y lo explica en dos minutos, no el que tiene mas codigo, y que "nadie premia lo que no lograste explicar". El cuarto exige un Blockchain Fit explicito y distinguir lo esencial de lo simulado. Hoy la app abre en Inicio, que asume que ya sabes que es esto: muestra el estado de la red y como reportar, no que problema resuelve ni por que existe. Un jurado que abre la URL en frio no tiene por donde entrar.

**Alternativas descartadas.**

- *Poner la landing en la raiz y mover Inicio a otra ruta* — La raiz es el start_url del manifiesto PWA y el destino de la primera pestana. Cambiarla a cinco dias de la demo toca navegacion, manifiesto e instalacion de la PWA por una mejora de presentacion.
- *Anadir una septima pestana* — CLAUDE.md cierra la navegacion en seis pestanas y ya estan justas en 360 px: Arquitectura va abreviada por eso. Una septima obliga a reordenar la barra entera.
- *Un grupo de rutas con layout propio para que la landing ocupe todo el ancho* — Obliga a mover las seis rutas actuales dentro de un grupo y a partir el layout raiz en dos. Es el refactor con mas superficie de rotura posible en la semana de la entrega, a cambio de mas ancho en escritorio.

**Decision.** Ruta nueva `/landing`, dentro del layout existente y por tanto en la misma columna de lectura que el resto de la app. No es pestana: se llega desde una tarjeta en Inicio y, sobre todo, compartiendo la URL directa. Es publica — `rutaRequiereSesion()` solo protege /reportar y /circulo (ADR-035), asi que un jurado la abre sin cuenta. El orden de sus secciones copia la estructura de pitch del Workshop 1: problema, solucion, por que blockchain, que es real, preguntas del jurado. Ningun dato se escribe a mano: todo sale de arquitectura.json y de src/lib/chain, para que la landing no pueda contradecir a la app.

**Consecuencias.**

- El jurado tiene una URL que se explica sola, sin necesidad de que alguien del equipo este al lado.
- La comparacion de costo L1 contra L2 se calcula desde redes.ts, asi que si cambia el costo estimado cambia sola y no queda una cifra huerfana.
- Hay una seccion que dice explicitamente lo que blockchain NO resuelve aqui: que el reporte sea cierto. Adelantarse a la pregunta esceptica vale mas que esquivarla.
- Las preguntas tecnicas del jurado (numero de contratos, version de Solidity, optimizador, reentrancy, si estan desplegados) van contestadas en la propia pagina.
- Coste: la landing repite en otro tono cosas que ya estan en Inicio y en Arquitectura. Es duplicacion de mensaje, no de datos.
- Al vivir dentro del layout, hereda la columna de 512/672 px. En un monitor grande se ve angosta; se acepta a cambio de no tocar el layout raiz esta semana.

**Costo de revertir.** Bajo: borrar src/app/landing/ y la tarjeta de Inicio. Ninguna otra ruta depende de ella.

**Sirve a.** Pitch y demo, Problema e impacto, Producto y UX

**Evidencia en el codigo.** `src/app/landing/page.tsx`, `src/app/page.tsx`, `docs/CAPACITACINES.md`

---

## ADR-038

### El despliegue guardado en chain-421614 es de un nodo local, no de Arbitrum Sepolia

`2026-08-07` · autor: **IA+Humano** · estado: **reemplazada** por [ADR-104](#adr-104) · reversibilidad: **alta**

**Contexto.** contracts/ignition/deployments/chain-421614/deployed_addresses.json contiene tres direcciones y el nombre de la carpeta es el chainId de Arbitrum Sepolia, lo que se lee como que los contratos ya estan en la testnet. No lo estan. Verificado contra el RPC publico de Arbitrum Sepolia (eth_chainId devuelve 0x66eee): eth_getCode de las tres direcciones devuelve 0x, y las tres transacciones del journal devuelven null por hash. La cuenta firmante es 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266, la Account #0 publica de Hardhat, y las direcciones son las deterministas de un nodo recien arrancado. La causa esta documentada en el propio hardhat.config.ts: la red `arbitrumLocal` es un `hardhat node --chain-id 421614`, asi que Ignition archivo el despliegue bajo ese chainId aunque apuntara a 127.0.0.1:8545.

**Alternativas descartadas.**

- *Borrar la carpeta del despliegue local* — Es un artefacto util: permite probar el flujo end-to-end con el frontend firmando de verdad sin gastar ETH de testnet. El problema no es que exista, es que se puede confundir con un despliegue real.
- *Dejarlo como esta y aclararlo solo en el pitch* — Un jurado que copie una direccion y la busque en Arbiscan no encuentra nada y saca su propia conclusion. El Workshop 1 es explicito: el feedback honesto se agradece, la sorpresa se castiga.
- *Desplegar ahora en Sepolia para cerrar el tema* — Necesita una wallet con ETH de testnet y una clave privada, que la IA no puede ni debe manejar. Es una accion del equipo, no una decision de codigo.

**Decision.** Se declara la situacion en el limite "Anclaje on-chain" de arquitectura.json, que es lo que ve el jurado en la pestana Arquitectura y en la landing, y se apunta al artefacto concreto para que nadie confunda las direcciones locales con las de la testnet. La carpeta se conserva porque el nodo local sigue siendo el camino barato para probar el flujo completo.

**Consecuencias.**

- El estado real queda dicho dentro del producto y no solo en una conversacion.
- Las tres direcciones locales quedan explicitamente marcadas como no verificables en Arbiscan.
- Sigue pendiente el despliegue real: es lo unico que separa a la app del modo simulado, y no es codigo.
- El modo simulado sigue siendo el de por defecto, asi que la demo no depende de que el despliegue ocurra.

**Costo de revertir.** Ninguno: es documentacion. Cuando el despliegue real ocurra, se actualiza el limite y se cargan las direcciones.

**Sirve a.** Ecosistema del hackathon, Pitch y demo, Implementacion tecnica

**Evidencia en el codigo.** `contracts/ignition/deployments/chain-421614/deployed_addresses.json`, `contracts/hardhat.config.ts`, `src/data/arquitectura.json`

---

## ADR-039

### La vista agregada de eventos se abre al visitante sin cuenta, como gancho de registro

`2026-08-07` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El modelo de negocio de docs/PROYECTO.md dice dos cosas a la vez: el vecino nunca paga, y lo que se cobra son los mapas de riesgo agregados por zona para aseguradoras, juntas vecinales y gobiernos. Eso dejaba la vista agregada del lado de pago por defecto. Pero quien llega en frio a la URL no tiene forma de ver que hay actividad real: Inicio y la landing describen el producto, no lo muestran. El equipo pide que esa vista sea lo primero que se ve y el motivo para registrarse.

**Alternativas descartadas.**

- *Dejar la vista agregada solo tras registro* — Pide el registro antes de haber demostrado nada. Es justo el orden inverso al que convierte, y en una demo de hackathon significa que el jurado ve un muro antes que el producto.
- *Abrir la vista completa, con detalle y ubicacion exacta* — Regala el producto que se le vende a aseguradoras y juntas, y expone el detalle del vecindario a cualquiera. La ubicacion fina de incidentes en abierto es un riesgo para el propio vecino.
- *Un contador decorativo de actividad, sin datos reales* — Es un numero inventado. Contradice el principio de que no hay cifras decorativas y es exactamente lo que un jurado castiga si lo descubre.

**Decision.** La landing abre con una vista de eventos publica: cifras de las ultimas 24 horas, ranking de zonas con mas actividad y los ultimos avisos con categoria, zona y antiguedad. Se queda fuera lo que da valor al producto de pago y lo que expone al vecino: descripcion completa, coordenada exacta, autor y quien corroboro. El CTA cambia segun el estado — sin sesion invita a entrar con Google, con sesion invita a reportar. Lleva EtiquetaSimulado porque mientras no haya contrato desplegado los datos son los del dispositivo mas los sembrados.

**Consecuencias.**

- El visitante ve actividad real antes de que se le pida nada. El registro deja de ser un peaje y pasa a ser el paso siguiente natural.
- La linea entre gratis y de pago queda dibujada en el producto y no solo en un slide: agregado abierto, detalle y analitica cerrados.
- Riesgo asumido: en un dispositivo nuevo solo se ven los datos sembrados de Lima, asi que la vista puede parecer mas viva de lo que la red esta. Por eso la etiqueta de simulado va visible y no en un tooltip escondido.
- Cuando el contrato este desplegado, esta misma vista pasa a leer el indice compartido sin cambiar de forma: ya consume useApp(), no una fuente propia.
- Coste: la landing tarda un poco mas en pintar porque la vista es cliente y espera a que carguen los reportes del dispositivo. Se cubre con el estado de carga en vez de bloquear la pagina.

**Costo de revertir.** Bajo: quitar la seccion de la landing. El componente no lo usa nadie mas y no cambia el modelo de datos.

**Sirve a.** Producto y UX, Problema e impacto, Pitch y demo

**Evidencia en el codigo.** `src/components/landing/VistaEventosPublica.tsx`, `src/app/landing/page.tsx`, `docs/PROYECTO.md`

> **Necesita decision humana:** Confirmar donde queda la linea entre lo abierto y lo de pago. Hoy se abre: conteo de reportes, numero de zonas activas, corroborados, ranking de las 4 zonas mas activas y los 5 ultimos avisos con categoria, zona y antiguedad. Se mantiene cerrado: descripcion, coordenada exacta, autor, quien corroboro, historico mas alla de 24 h y cualquier exportacion. Si el plan comercial para aseguradoras y juntas necesita que el ranking por zona sea de pago, hay que recortar esta vista antes de hablar con el primer cliente.

---

## ADR-040

### Los datos de demostracion quedan detras de NEXT_PUBLIC_DATOS_DEMO, apagados por defecto

`2026-08-08` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El equipo va a probar la app con cuentas reales de Google de varios companeros. Con los sembrados encendidos, la prueba no es legible: no se distingue lo que reporto una persona de lo que ya venia puesto, las cifras de la landing mienten sobre la actividad real y los contactos inventados del circulo disparan avisos que nadie pidio.

**Alternativas descartadas.**

- *Borrar la semilla del todo* — El ensayo del pitch la necesita: un mapa vacio delante del jurado cuenta peor la historia que uno con doce reportes en los distritos con menor cobertura. Borrarla hoy es reescribirla el dia 11.
- *Un boton en Cuenta para activar y desactivar la demo* — Estado por dispositivo: cada telefono de la prueba podria estar en un modo distinto y nadie sabria cual. La variable de entorno lo fija por despliegue, igual para todos.

**Decision.** CONFIG.datosDemo lee NEXT_PUBLIC_DATOS_DEMO y por defecto es false. Sin ella: los reportes arrancan vacios, el circulo arranca sin contactos y 'Reiniciar datos de demostracion' pasa a ser 'borrar todo lo de este dispositivo'. La landing y la vista de eventos muestran un estado vacio que invita a estrenar la red, y la etiqueta Simulado solo aparece si de verdad hay sembrados (reportes con esSemilla).

**Consecuencias.**

- La prueba con cuentas reales parte de cero: todo lo que aparece lo puso una persona.
- Quien ya tenia datos guardados en localStorage los conserva: la variable solo gobierna el arranque en frio.
- Para el ensayo del pitch hay que acordarse de poner NEXT_PUBLIC_DATOS_DEMO=1 y redesplegar: queda anotado en el checklist de DESPLIEGUE.md.
- Los tres estados vacios (landing, mapa, resumen) tuvieron que disenarse; antes eran inalcanzables.

**Costo de revertir.** Poner la variable en 1 y redesplegar. El codigo de la semilla queda intacto.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/config.ts`, `src/components/proveedores/AppProvider.tsx`, `src/components/proveedores/CirculoProvider.tsx`, `src/components/landing/VistaEventosPublica.tsx`

---

## ADR-041

### Confirmar el reporte de otro exige estar a menos de 300 m del hecho

`2026-08-08` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **media**

**Contexto.** La politica anti-Sybil ya definia radioCorroboracionM = 300 para la corroboracion automatica entre dos reportes, pero el boton 'Yo tambien lo vi' no comprobaba distancia: cualquiera podia confirmar desde cualquier sitio. Eso era exactamente el farmeo que ADR-014 dice evitar — dos conocidos inflando el multiplicador x1.5 sin salir de casa — y ademas hacia que la unica senal de presencia del MVP no fuese senal de nada.

**Alternativas descartadas.**

- *Dejar la comprobacion solo del lado del contrato* — TokenReward.corroborate() no esta desplegado y ademas el contrato solo puede validar lo que le llega; el cliente tiene la ubicacion viva del corroborador y puede rechazar en el momento con un mensaje util, sin gastar gas.
- *Permitir corroborar sin ubicacion cuando el GPS falla* — Si negar el permiso abre la puerta, el control no existe: el atacante simplemente no da el permiso.
- *Un radio propio para el boton, distinto de los 300 m* — Dos radios para la misma idea es una inconsistencia que el equipo de contratos tendria que portar y explicar. La regla es una: presencia = menos de radioCorroboracionM.

**Decision.** Nueva funcion pura evaluarCorroboracion() en antisybil.ts — el mismo archivo que es la especificacion de TokenReward.sol — con 9 tests. Rechaza: corroborar lo propio, corroborar dos veces, sin ubicacion, o a mas de 300 m (con la distancia medida en el mensaje). AppProvider.corroborar() pasa a devolver el veredicto y HojaDetalle lo muestra: el boton ya no falla en silencio.

**Consecuencias.**

- El multiplicador x1.5 vuelve a significar presencia: confirmar desde el sofa queda rechazado con la distancia en pantalla.
- La coordenada del reporte esta truncada a ~11 m y el GPS tiene su propio error: cerca del limite de 300 m la decision es borrosa por construccion. Es el mismo dato que vera el contrato.
- Quien tenga la ubicacion apagada no puede corroborar; el mensaje le dice por que y como activarla.
- El contrato debe portar la misma regla en corroborate(): quedo anotado en la especificacion.

**Costo de revertir.** Quitar la llamada en AppProvider. Pero revertirlo reabre el farmeo, asi que el costo real es de producto, no de codigo.

**Sirve a.** Implementacion tecnica, Ecosistema del hackathon, Problema e impacto

**Evidencia en el codigo.** `src/lib/antisybil.ts`, `src/lib/antisybil.test.ts`, `src/components/proveedores/AppProvider.tsx`, `src/components/reportes/HojaDetalle.tsx`

> **Necesita decision humana:** El equipo de contratos debe replicar esta regla en TokenReward.corroborate(): sin la comprobacion on-chain, el limite del cliente se salta llamando al contrato directo. Ver evaluarCorroboracion() y sus tests como especificacion.

---

## ADR-042

### Los sismos llegan del IGP y el vecino responde la intensidad, en vez de reportarlos

`2026-08-08` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **media**

**Contexto.** ADR-019 definio el sismo como una categoria mas de reporte: el vecino decia 'lo senti' y la app agregaba. El equipo pidio invertirlo tomando como referencia las apps tipo Sismo Detector: la deteccion viene de una fuente confiable, la app alerta, y el vecino responde COMO lo sintio para construir un mapa de intensidad. El Centro Sismologico Nacional del IGP publica un endpoint JSON con codigo, fecha, epicentro, magnitud, profundidad, referencia e intensidad — verificado en vivo: devuelve el mismo sismo que la app de referencia mostraba.

**Alternativas descartadas.**

- *Seguir con el reporte manual de sismos (ADR-019)* — Pide al vecino hacer el trabajo del sismologo: decidir si eso fue un sismo. La fuente oficial ya lo decidio mejor, con red de sensores. Lo que solo el vecino sabe es como se sintio en SU cuadra.
- *USGS como fuente principal* — Para Peru el IGP publica mas rapido los eventos locales chicos (M3.5-4.5), que son justo los que la gente siente y pregunta. USGS queda como respaldo posible, no implementado.
- *Llamar al IGP directo desde el navegador* — El endpoint no manda cabeceras CORS, obligaria a abrir la CSP a otro dominio, y devuelve el anio entero (~370 KB) que no se le manda a un telefono.

**Decision.** Modulo puro sismos-oficiales.ts (20 tests): normaliza la respuesta del IGP — cuya fecha y hora vienen en campos separados y montados sobre el epoch, con test que fija la combinacion —, decide la alerta con radio segun magnitud (150 a 1000 km), calcula distancia y rumbo cardinal, y agrega las respuestas de intensidad por zona. Ruta /api/sismos como puente con cache de 60 s. AlarmaSismo reemplaza al panel comunitario: vibra una vez por sismo y pregunta como lo sentiste con 5 niveles tipo Mercalli abreviada. La lista con mapa de intensidad vive en la pestana Mapa. sismo_sentido sale del selector de reporte manual; su indiceContrato 2 se conserva porque las respuestas de intensidad viajaran con esa categoria cuando haya contrato.

**Consecuencias.**

- La app deja de pedirle al usuario que detecte sismos; ahora responde a una deteccion oficial, que es el flujo real de las apps de referencia.
- Verificado contra el endpoint vivo: el registro 2026-0535 (3.7 ML, Chupaca) coincide con la app de referencia, y la ruta lo sirve normalizado.
- El error de fechas del IGP (hora sobre el epoch de 1970) esta cubierto por test: combinarlas mal desplazaba cada sismo 56 anios.
- Sin ubicacion no hay alerta: avisar de sismos a 900 km ensena a silenciar la app. Radio por magnitud: 3.7 alerta a 150 km, 6.5+ a 1000 km.
- Las respuestas de intensidad hoy son locales al dispositivo, igual que los reportes: el mapa agregado entre telefonos llega con el contrato.
- Si el IGP no responde, la app lo dice y reintenta; nunca se cae ni inventa datos.
- El panel comunitario de ADR-019 (AvisoSismo, resumirSismosRecientes) queda obsoleto; se elimino el componente y el modulo viejo queda solo para sus tests hasta la limpieza final.

**Costo de revertir.** Restaurar AvisoSismo desde git y devolver la categoria al selector. Las respuestas de intensidad guardadas se perderian.

**Sirve a.** Problema e impacto, Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/sismos-oficiales.ts`, `src/lib/sismos-oficiales.test.ts`, `src/app/api/sismos/route.ts`, `src/components/sismos/AlarmaSismo.tsx`, `src/components/sismos/ListaSismos.tsx`

> **Necesita decision humana:** Dos cosas a validar. 1) El IGP es un servicio publico sin SLA ni terminos de uso publicados para este endpoint: confirmar que el equipo acepta esa dependencia para la demo (la app se degrada con aviso si falla). 2) El umbral de alerta (M3.5) y los radios por magnitud son criterio nuestro, no del IGP: revisarlos con alguien que sepa sismologia antes de presumirlos delante del jurado.

---

## ADR-043

### Sin sesion, la app es la vitrina: historia en Inicio y mapa de incidentes con filtros

`2026-08-08` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** Amend de ADR-035. Con la prueba de cuentas reales en la puerta, el equipo definio la experiencia del visitante: quien llega sin credenciales debe ver el mapa de incidentes con filtro de fechas y de tipo de hallazgo, poder sincronizar su ubicacion, y encontrar en Inicio — la historia del proyecto — un apartado prominente hacia el mapa. En ambas pantallas debe haber un boton de entrar con Google.

**Alternativas descartadas.**

- *Mantener ADR-035 (arquitectura y cuenta abiertas sin sesion)* — El equipo pidio explicitamente que sin credenciales se muestre solo el mapa (mas la historia). Una vitrina mas chica tambien hace mas claro que es lo que desbloquea la cuenta.
- *Incrustar el mapa de Leaflet real en la portada* — Duplica el peso de Inicio para un fondo decorativo y compite en gestos con el scroll. El portal dibuja los reportes reales en un lienzo CSS y lleva al mapa completo a un toque.
- *Ocultar tambien el boton de reportar del mapa para visitantes* — Reportar ya esta protegido por la puerta (ADR-035): al tocarlo sin sesion aparece el acceso. Quitarlo esconderia la accion principal del producto justo a quien queremos convertir.

**Decision.** Tres piezas. 1) rutaRequiereSesion() pasa a proteger /reportar, /circulo, /cuenta y /arquitectura; la vitrina publica es /, /mapa y /landing. 2) La barra en modo visitante (login configurado, sin sesion) muestra Inicio, Mapa y un boton central de Entrar con el mismo peso visual que Reportar; con sesion o sin login configurado, las seis pestanas de siempre. 3) El mapa gana filtro de fechas (hoy/7d/30d/todo) junto al de tipo, un AccesoRapido en la cabecera de su lista, y la seccion de sismos del IGP; Inicio gana el PortalMapa con los reportes reales latiendo en sus posiciones relativas.

**Consecuencias.**

- El visitante entiende el producto con el mapa y la historia, y todo lo demas queda a un toque de Entrar.
- La puerta sigue dejando pasar todo cuando el despliegue no tiene credenciales: una beta sin variables no se bloquea sola.
- La pestana Arquitectura — el escaparate tecnico ante el jurado — ahora pide cuenta. En la demo el equipo presenta con sesion iniciada, pero un jurado que explore solo desde su telefono no la vera sin entrar.
- El filtro de fechas tiene 'Todo' porque la evidencia anclada no caduca: el historico es parte del valor.
- La ubicacion del visitante ya se sincronizaba sin cuenta (ADR-023): el boton de ubicarme del mapa no cambio.

**Costo de revertir.** Devolver la lista de rutas protegidas de ADR-035 y quitar el modo visitante de la barra. El portal y los filtros no dependen del modo.

**Sirve a.** Producto y UX, Pitch y demo, Problema e impacto

**Evidencia en el codigo.** `src/lib/acceso.ts`, `src/lib/acceso.test.ts`, `src/components/navegacion/BarraPestanas.tsx`, `src/components/inicio/PortalMapa.tsx`, `src/components/mapa/MapaReportes.tsx`

> **Necesita decision humana:** Decision de producto que conviene confirmar antes del 12: la pestana Arquitectura queda detras del login. Es la pantalla que mas puntua con el jurado tecnico — si un juez explora la app por su cuenta sin entrar, no la va a ver. Alternativa barata si molesta: sacar /arquitectura de RUTAS_PROTEGIDAS (una linea con test). RESUELTO: el equipo decidio mantenerla publica — ver ADR-044.

---

## ADR-044

### La pestana Arquitectura vuelve a ser publica, sin sesion

`2026-08-08` · autor: **Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** ADR-043 dejo /arquitectura detras del login y marco esa parte como pendiente de validacion humana, advirtiendo el costo: es la pantalla que mas puntua ante el jurado tecnico, y un juez que explore la app sin cuenta no la veria. El equipo respondio la pregunta: la Arquitectura debe seguir visible aunque el usuario no este logueado.

**Alternativas descartadas.**

- *Mantenerla detras del login (como quedo en ADR-043)* — El escaparate tecnico existe para ser visto sin fricciones. La pestana no actua ni guarda datos de nadie: no hay nada que proteger, solo transparencia que perder.
- *Version publica recortada y version completa con sesion* — Dos variantes de la misma pantalla a cuatro dias de la entrega es mantenimiento doble para un beneficio que nadie pidio.

**Decision.** /arquitectura sale de RUTAS_PROTEGIDAS y entra a la vitrina del visitante junto a Inicio, Mapa y la landing. La barra en modo visitante muestra cuatro destinos: Inicio, Entrar, Mapa y Arquitectura. Las rutas que siguen pidiendo cuenta son las que actuan o guardan datos de la persona: reportar, circulo y cuenta.

**Consecuencias.**

- Un jurado que explora sin cuenta ve capas, contratos, decisiones y limites: el escaparate cumple su funcion.
- El criterio de proteccion queda mas nitido y facil de defender: se protege lo que actua en nombre de alguien o guarda sus datos, no lo que informa.
- El enlace a la arquitectura desde la landing y desde Inicio vuelve a funcionar para visitantes, sin pantalla de acceso interpuesta.
- La barra del visitante pasa de tres a cuatro elementos; verificado que entran en 360 px porque son menos que los seis del modo con sesion.

**Costo de revertir.** Devolver /arquitectura a RUTAS_PROTEGIDAS y quitarla de la vitrina de la barra: dos lineas y un test.

**Sirve a.** Pitch y demo, Implementacion tecnica, Producto y UX

**Evidencia en el codigo.** `src/lib/acceso.ts`, `src/lib/acceso.test.ts`, `src/components/navegacion/BarraPestanas.tsx`

---

## ADR-045

### Cerrar sesion vuelve a la home y la pantalla-porton de login desaparece

`2026-08-08` · autor: **Humano** · estado: **reemplazada** · reversibilidad: **alta**

**Contexto.** Cerrar sesion redirigia a /cuenta (signOut con redirectTo: /cuenta), que desde ADR-043 es ruta protegida: la persona recien deslogueada aterrizaba en la pantalla-porton de 'Continuar con Google'. Parecia que cerrar sesion era volver a entrar. El equipo ademas definio que esa pantalla dedicada ya no debe existir: el acceso a Google vive en los botones (AccesoRapido en Inicio y Mapa, Entrar al centro de la barra del visitante).

**Alternativas descartadas.**

- *Solo corregir el redirect del signOut y conservar el porton* — Arregla el sintoma y deja dos puertas de entrada distintas conviviendo: el porton a pantalla completa y los botones. El equipo pidio explicitamente que el porton deje de existir.
- *Redirigir las rutas protegidas al login de Google directamente* — Lanzar OAuth sin un gesto de la persona es el patron mas hostil que existe: quien pego un enlace de /reportar sin saber que pedia cuenta acabaria en una pantalla de Google sin contexto.

**Decision.** signOut redirige a la home. PuertaAcceso deja de pintar la pantalla-porton: quien llega sin sesion a una ruta protegida (reportar, circulo, cuenta) es redirigido a la home con router.replace, donde estan los botones de entrar. Se conservan de la puerta original el aviso de error de login (?error=CODIGO en la raiz), la espera mientras se resuelve la sesion, y la valvula de despliegues sin credenciales, que siguen dejando pasar todo.

**Consecuencias.**

- Cerrar sesion aterriza en la portada en modo visitante, que es el estado real de la persona.
- Hay un unico camino de entrada (los botones), no dos: menos pantallas que mantener y una historia mas simple que contar.
- El copy dedicado por ruta del porton ('para reportar hace falta una cuenta') se pierde: la redireccion es silenciosa. Se acepta — en la barra del visitante esas pestanas ni aparecen, asi que el caso queda reducido a URLs pegadas a mano.
- El aviso de error de login sigue funcionando porque auth.ts ya apuntaba pages.error a la raiz y el aviso vive en las rutas libres.

**Costo de revertir.** Restaurar la pantalla-porton desde git y devolver el redirectTo del signOut. Nada mas depende de ella.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/components/acceso/PuertaAcceso.tsx`, `src/components/cuenta/AccesoGoogle.tsx`

---

## ADR-046

### El circulo se vincula por QR o enlace, con consentimiento, plazo y revocacion, cifrado de extremo a extremo

`2026-08-08` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **media**

**Contexto.** La prueba con cuentas reales destapo que el circulo mentia: el movimiento del contacto era una simulacion local, asi que una persona real aparecia en posiciones aleatorias. El equipo definio el modelo, calcado de WhatsApp: quien quiere ver muestra su QR (o manda el enlace, si no hay proximidad fisica); quien lo lee decide si comparte, POR CUANTO TIEMPO (15 min, 1 h, 8 h o indefinido) y puede cortar en cualquier momento de forma premeditada con Dejar de compartir. El limite declarado del circulo siempre fue el transporte: tiempo real entre dispositivos necesita servidor, y eso chocaba con la promesa de no guardar datos de nadie.

**Alternativas descartadas.**

- *Transporte por la cadena* — Publicar la posicion viva de una persona en un registro inmutable y publico es lo contrario de protegerla, y el costo por latido de 20 segundos no cierra ni en L2.
- *Servidor que ve las posiciones en claro* — Rompe la promesa central del producto: el operador podria saber donde esta cada familiar de cada usuario. Un subpoena o una filtracion lo convierte en el peor incidente posible.
- *Solo QR presencial, sin enlace* — El caso de uso real es la familia que NO esta junta: la madre en otro distrito no puede escanear tu pantalla. El enlace por WhatsApp es el mismo vinculo sin proximidad.
- *Seguir simulando el movimiento* — Con cuentas reales ya no es una demo etiquetada: es informacion falsa sobre donde esta una persona real, en una app de seguridad.

**Decision.** Vinculo con clave AES-128-GCM generada en el dispositivo de quien invita, que viaja SOLO dentro del QR o del fragmento # del enlace (el navegador nunca envia el fragmento al servidor). Quien acepta elige duracion y su telefono publica cada 20 s un sobre cifrado {iv, datos} en /api/circulo/[id] — un buzon efimero con TTL de minutos que, con UPSTASH_REDIS_REST_URL/TOKEN usa Redis y sin ellas cae a memoria del proceso (completo en dev; en Vercel exige el KV). El plazo viaja cifrado dentro del sobre y se respeta en ambos lados; la revocacion publica una tumba cifrada y deja de publicar. El observador descifra con la clave del vinculo y valida el contenido como dato hostil. El movimiento simulado queda restringido a los contactos de demo (origen demo, solo con NEXT_PUBLIC_DATOS_DEMO=1). Lector de QR con BarcodeDetector (Chrome/Android) y pegado de enlace como respaldo universal. Nueva dependencia qrcode para generar el codigo (ADR-047).

**Consecuencias.**

- El servidor y el proveedor del canal solo ven un id inadivinable y bytes opacos: la promesa de privacidad sobrevive al transporte real.
- Verificado en el navegador de punta a punta: invitacion -> QR -> sobre cifrado publicado por el canal -> contacto pasa a Compartiendo con la coordenada y el alias exactos; consentimiento con las 4 duraciones; revocacion inmediata con tumba cifrada en el canal.
- 18 tests nuevos de dominio y cifrado: ida y vuelta, clave equivocada -> null, sobre manipulado -> null (GCM autentica), IV unico por sobre, vigencias y revocacion.
- El buzon exige sesion de Google cuando el login esta configurado; sin configurar aplica la misma valvula que la puerta (y se corrigio de paso el panel del circulo, que exigia cuenta incluso sin login configurado, contradiciendo el README).
- Limites honestos que quedan: solo publica con la app abierta (sin service worker de fondo); en Vercel sin KV el canal es una loteria de instancias y responde efimero:true; el rate-limit del buzon es en memoria por instancia.
- El plazo lo hace cumplir el cliente de quien comparte (deja de publicar) mas el TTL del canal; un observador malicioso no puede alargarlo porque nunca tiene mas que sobres viejos.

**Costo de revertir.** Quitar la seccion de vincular y el canal; los vinculos otorgados se pierden. El movimiento simulado de demo queda intacto.

**Sirve a.** Producto y UX, Problema e impacto, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/circulo-cifrado.ts`, `src/lib/circulo-vinculos.ts`, `src/lib/circulo-vinculos.test.ts`, `src/app/api/circulo/[vinculoId]/route.ts`, `src/components/circulo/VincularCirculo.tsx`, `src/components/proveedores/CirculoProvider.tsx`

> **Necesita decision humana:** Dos cosas. 1) Para que el canal funcione entre telefonos EN VERCEL hay que provisionar un Redis de Upstash (gratis) y cargar UPSTASH_REDIS_REST_URL y UPSTASH_REDIS_REST_TOKEN como variables Sensitive; sin eso cada telefono puede caer en una instancia distinta y los sobres no se encuentran (la API responde efimero:true como sintoma). Coordinarlo con TI segun la regla de la organizacion sobre servicios nuevos. 2) Esto matiza la regla 'sin base de datos': es un buzon efimero de sobres cifrados con TTL de minutos, no un registro de datos — confirmar que el equipo lo acepta asi para poder defenderlo ante el jurado.

---

## ADR-047

### Dependencia nueva: qrcode para generar el codigo del vinculo

`2026-08-08` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El vinculo del circulo (ADR-046) se muestra como QR. Generar un QR correcto (Reed-Solomon, mascaras, versiones) no es codigo que convenga escribir a mano a cuatro dias de la entrega.

**Alternativas descartadas.**

- *Escribir el generador propio* — Cientos de lineas de codificacion propensa a errores para reinventar una rueda madura. Un QR sutilmente malo falla en el peor momento: delante del jurado.
- *Un servicio externo de imagenes QR* — La invitacion CONTIENE la clave de cifrado: mandarla a un tercero para pintar la imagen destruye el diseno de extremo a extremo, y la CSP bloquea origenes nuevos.
- *Solo enlace, sin QR* — El QR es el gesto presencial que pidio el equipo; el enlace queda como alternativa, no como reemplazo.

**Decision.** qrcode@1.5.4 (mas @types/qrcode en dev). Es JavaScript puro, sin binarios nativos que puedan romper el build de Vercel, y genera un data URL local: la clave nunca sale del dispositivo. La leccion del QR se hace con BarcodeDetector, nativo del navegador, sin dependencia.

**Consecuencias.**

- Primera dependencia nueva desde el arranque del proyecto; queda registrada como exige la regla de CLAUDE.md.
- El bundle de /circulo crece lo que pesa el generador; el resto de rutas no lo cargan.
- Sin BarcodeDetector (iOS Safari) la lectura cae a pegar el enlace: el ciclo se completa igual.

**Costo de revertir.** npm uninstall y mostrar solo el enlace.

**Sirve a.** Implementacion tecnica, Producto y UX

**Evidencia en el codigo.** `package.json`, `src/components/circulo/VincularCirculo.tsx`

---

## ADR-048

### La ruta protegida sin sesion muestra un aviso con boton de entrar, no un rebote mudo

`2026-08-09` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** Reemplaza a ADR-045. La redireccion silenciosa a la home tuvo el efecto contrario al buscado: en la prueba con cuentas reales, tocar 'Reportar ahora' sin sesion rebotaba a Inicio sin explicacion y el equipo lo reporto como 'el boton se rompio'. El problema del porton original (ADR-027/035) nunca fue el aviso en si — fue aparecer tras CERRAR sesion, porque signOut redirigia a una ruta protegida. Eso ya quedo resuelto en ADR-045 (signOut aterriza en la home) y no se toca.

**Alternativas descartadas.**

- *Mantener la redireccion muda de ADR-045* — El feedback real la describe como boton roto. Un rebote sin explicacion es peor que un aviso: la persona no sabe si la app fallo o si hizo algo mal.
- *Modal de login sobre la pagina de origen en vez de aviso en la ruta* — Obliga a interceptar cada boton que lleve a una ruta protegida (Inicio, mapa, landing, barra) en vez de resolverlo una vez en la puerta. Mas superficie, mismo resultado.

**Decision.** PuertaAcceso vuelve a pintar un aviso en la ruta protegida: copy especifico por ruta (reportar/circulo/cuenta), boton 'Continuar con Google' que regresa a la MISMA ruta tras entrar, y salida visible 'Volver al inicio'. El signOut sigue aterrizando en la home, asi que el aviso solo puede aparecer por navegacion intencional. La invitacion del circulo (#v=) se guarda en sessionStorage antes de que el OAuth se lleve la URL, porque el fragmento no sobrevive la vuelta de Google.

**Consecuencias.**

- Tocar Reportar sin sesion ahora explica y ofrece entrar, y despues de entrar te deja en Reportar, no en Inicio.
- El caso que motivo ADR-045 (cerrar sesion aterrizaba en el porton) sigue resuelto: la home es el destino del signOut.
- El enlace de invitacion abierto sin sesion completa el circulo: entra, vuelve a /circulo y el consentimiento reaparece solo.
- Tercera iteracion de esta puerta en tres dias; la historia completa queda en la cabecera del componente para que nadie la repita.

**Costo de revertir.** Restaurar el replace de ADR-045: una funcion.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/components/acceso/PuertaAcceso.tsx`

---

## ADR-049

### Sin wallet inyectada, el modo arbitrum ancla con comprobante simulado en vez de romper el reporte

`2026-08-09` · autor: **IA+Humano** · estado: **reemplazada** por [ADR-104](#adr-104) · reversibilidad: **alta**

**Contexto.** Los tres contratos ya estan desplegados y verificados en Arbitrum Sepolia (merge de feature/arbitrum-imp, direcciones cargadas en Vercel). Pero ArbitrumChainAdapter firma con wallet inyectada, y la identidad de la app no tiene clave privada (SIGUIENTES-PASOS §8.1): en cuanto NEXT_PUBLIC_CHAIN_MODE=arbitrum llegara a produccion, cada usuario de solo-Google — casi todos en la prueba — veria morir el boton de publicar con 'instala MetaMask'. El hueco de firma estaba documentado; este es el parche minimo para que la activacion no rompa la prueba.

**Alternativas descartadas.**

- *Activar arbitrum solo cuando exista el relevo del servidor o Privy* — Deja el despliegue real sin estrenar a tres dias de la demo. La lectura del indice compartido — el valor visible — no necesita wallet y estaria lista hoy.
- *Dejar que anclarReporte falle y mostrar el error* — Rompe la accion principal de la app para el 95% de los probadores. Un error de MetaMask en un telefono que jamas tendra MetaMask no es informacion, es una pared.
- *Caer al adaptador simulado COMPLETO cuando no hay wallet* — Tira lo real por lo que falta: las lecturas (indice compartido, saldo) funcionan sin wallet y son la mitad del valor. Solo la firma necesita respaldo.

**Decision.** chain/index.ts envuelve el adaptador real: anclarReporte verifica el proveedor inyectado EN CADA LLAMADA; si no hay, delega en el anclaje del adaptador simulado — cuyo recibo lleva simulado:true y la interfaz ya lo etiqueta — y avisa por consola. Lecturas y saldo siguen contra Sepolia real. Si la persona instala la wallet a mitad de sesion, su siguiente reporte ancla de verdad. Con test: en node (sin window.ethereum) el adaptador es 'arbitrum', no-simulado, y el recibo del anclaje si es simulado.

**Consecuencias.**

- La activacion del modo arbitrum en Vercel no rompe el flujo de reportar para nadie.
- Dos verdades conviven etiquetadas: reportes anclados de verdad (con wallet) y reportes con comprobante simulado (sin wallet). El recibo de cada uno lo dice.
- Los reportes de usuarios sin wallet NO llegan a la cadena, asi que siguen sin compartirse entre telefonos: el hueco de firma (§8.2) sigue abierto y su cierre real es el relevo del servidor o Privy.
- El costo del parche es honestidad fina: alguien podria leer 'modo arbitrum' y asumir que todo ancla. Por eso el recibo simulado conserva su etiqueta y este ADR queda con validacion humana.

**Costo de revertir.** Quitar el envoltorio conRespaldoDeFirma: una funcion y un test.

**Sirve a.** Ecosistema del hackathon, Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/chain/index.ts`, `src/lib/chain/index.test.ts`, `docs/SIGUIENTES-PASOS-ARBITRUM.md`

---

## ADR-050

### Privy con wallet embebida cierra el hueco de firma: quien entra con Google ancla de verdad

`2026-08-09` · autor: **IA+Humano** · estado: **reemplazada** por [ADR-104](#adr-104) · reversibilidad: **media**

**Contexto.** El hueco de firma (SIGUIENTES-PASOS §8.1-8.2) era el ultimo bloqueante real del producto: contratos desplegados y verificados en Sepolia, lecturas funcionando, pero ningun usuario de solo-Google podia firmar submitReport — sus reportes caian al comprobante simulado del ADR-049 y no se compartian entre telefonos. El equipo creo la app de Privy (App ID publico cmsjnlr3900eq0cl9g9jcxw5s) y CLAUDE.md siempre tuvo la wallet abstraction como decision pendiente entre Privy y Web3Auth.

**Alternativas descartadas.**

- *Web3Auth* — Mismo rol, pero el equipo ya provisiono Privy y el repo tenia NEXT_PUBLIC_PRIVY_APP_ID esperando desde el dia uno (preflight y .env.example). Cambiar de proveedor a 3 dias de la demo no compra nada.
- *Relevo del servidor (la plataforma firma)* — Exige cambiar ReportRegistry (submitReportFor con rol de relevo) porque los rate-limits y el reporter son msg.sender — y los contratos YA estan desplegados y verificados. Ademas custodia la firma en la plataforma, que es exactamente lo que la wallet embebida evita.
- *Unificar el login: Privy reemplaza a NextAuth* — Tocaria la puerta de acceso, la sesion del circulo y la derivacion de identidad en la semana de la entrega. Dos popups de Google es un costo visible pero acotado; la unificacion queda para despues del 12.
- *Instalar con la resolucion de peers por defecto* — npm aborta: @privy-io/react-auth trae un peer OPCIONAL (permissionless, para smart wallets que no usamos) que pide ox@^0.8 mientras viem 2.55 usa ox@0.14. Se fija legacy-peer-deps en .npmrc con la justificacion escrita — el peer opcional ni se instala.

**Decision.** Se integra @privy-io/react-auth 3.37 (segunda dependencia nueva del proyecto, con .npmrc documentado). ProveedorPrivy envuelve la app SOLO si hay App ID — sin el, passthrough puro y la beta sin variables no cambia. El PuenteFirma registra el proveedor EIP-1193 de la wallet embebida en proveedor-inyectado.ts — la costura que ADR-030 dejo preparada: el adaptador no se toca, y el respaldo del ADR-049 queda como red de seguridad. La sesion de la app sigue siendo NextAuth (ADR-021); Privy solo aporta la firma, activada desde una tarjeta en Cuenta (login de Google de Privy, embebida create-on-login, sin popups por firma via showWalletUIs:false). CSP ampliada con auth.privy.io (frame/child/connect) y los origenes de WalletConnect que el SDK toca.

**Consecuencias.**

- Quien active la firma ancla reportes reales: reporter propio en el evento, anti-Sybil on-chain por persona, y sus reportes visibles en todos los telefonos via el indice compartido.
- La wallet embebida nace con 0 ETH de Sepolia: sin una gota de gas del equipo, la firma existe pero no paga. La tarjeta de Cuenta muestra la direccion para pasarsela a quien administra la wallet fondeada.
- Dos popups de Google conviven (sesion y firma) y la tarjeta lo explica. Costo asumido hasta unificar post-demo.
- El flujo sin activar la firma no cambia en nada: comprobante simulado etiquetado (ADR-049).
- El bundle crece con el SDK de Privy; solo se paga cuando hay App ID configurado.
- El toggle de 'Return OAuth tokens' de Privy queda apagado y los scopes en el minimo: no pedimos a Google nada mas que identidad.

**Costo de revertir.** Quitar ProveedorPrivy del layout, la tarjeta de Cuenta y la dependencia; proveedor-inyectado vuelve a solo window.ethereum. Las wallets embebidas ya creadas viven en Privy, no en el repo.

**Sirve a.** Ecosistema del hackathon, Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/components/proveedores/ProveedorPrivy.tsx`, `src/components/cuenta/FirmaDigital.tsx`, `src/lib/chain/proveedor-inyectado.ts`, `next.config.ts`, `.npmrc`

---

## ADR-051

### Grifo automatico de gas de testnet: la app deposita sola la primera carga al activar la firma

`2026-08-09` · autor: **IA+Humano** · estado: **reemplazada** por [ADR-104](#adr-104) · reversibilidad: **alta**

**Contexto.** La primera prueba real del anclaje con wallet embebida murio dos veces: primero por la CSP (proxy RPC de Privy) y despues porque la wallet nace con 0 ETH. El flujo exigia que el equipo goteara gas a mano a cada probador — el paso cripto manual que la wallet embebida existe para eliminar. El equipo lo dijo con claridad: el gas debe llegar solo, apenas te logeas, sin pasos adicionales.

**Alternativas descartadas.**

- *Goteo manual del equipo a cada wallet* — No escala ni a cinco probadores, convierte cada activacion en una coordinacion por chat, y delata el gas — el concepto que el producto promete esconder.
- *Patrocinio de gas con smart wallets de Privy (paymaster)* — Es la solucion fina para mainnet, pero cambia el tipo de wallet y la superficie del SDK a tres dias de la demo. Queda anotada como el reemplazo de este grifo si el producto sale de testnet.
- *Un faucet publico de terceros* — Exige que el vecino salga de la app, resuelva un captcha y pegue su direccion: mas friccion que el goteo manual que se quiere eliminar.

**Decision.** Ruta POST /api/gas: cuando la wallet embebida se registra (PuenteFirma), el cliente pide el goteo automaticamente. La decision es una funcion pura con tests (gas-goteo.ts): SOLO Arbitrum Sepolia (en cualquier otra red el grifo se niega a existir), umbral de 0.0002 ETH, gota de 0.0005, ventana de 6 h por wallet y tope global de 30/hora por instancia. La clave del grifo (GAS_DRIP_PRIVATE_KEY, secreto de servidor) solo puede hacer una cosa: enviar el monto fijo a una direccion validada. Best-effort: sin grifo configurado o con fallo, la app sigue y el anclaje cae al comprobante simulado (ADR-049).

**Consecuencias.**

- El vecino activa la firma y ancla: el gas es invisible, que era el requisito literal del equipo.
- Un adversario que drene el grifo se lleva ETH de testnet sin valor, limitado por umbral, ventana por wallet y tope global.
- El tope y la ventana viven en memoria por instancia: en Vercel con varias lambdas el limite real se multiplica. Aceptado en testnet; si se provisiona el KV del circulo, migrar los contadores alli.
- La clave del grifo es un secreto operativo mas que custodiar (rotarla es vaciar y reemplazar la wallet).
- El caso 'active la firma y ancle EN EL MISMO SEGUNDO' puede ganarle al goteo: ese primer reporte sale simulado y el siguiente ya ancla. La tarjeta de Cuenta lo explica.

**Costo de revertir.** Borrar la ruta y el disparo del puente; volver al goteo manual.

**Sirve a.** Producto y UX, Ecosistema del hackathon, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/gas-goteo.ts`, `src/lib/gas-goteo.test.ts`, `src/app/api/gas/route.ts`, `src/components/proveedores/ProveedorPrivy.tsx`

---

## ADR-052

### Medicion de trafico con Vercel Analytics, sin cookies

`2026-08-09` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** La beta ya esta desplegada y compartida con vecinos, pero no hay forma de saber si alguien la visita ni que pestanas usa. El proyecto promete identidad pseudonima, asi que cualquier medicion tiene que evitar cookies e identificadores personales.

**Alternativas descartadas.**

- *Google Analytics* — Usa cookies e identificadores de usuario, exige banner de consentimiento y abriria la CSP a origenes de terceros. Choca de frente con la promesa de pseudonimato.
- *No medir nada* — Sin datos de visitas no se puede saber si la beta se usa ni priorizar que mejorar antes de la demo.

**Decision.** Se agrega @vercel/analytics con el componente <Analytics/> en el layout raiz. Es medicion agregada y sin cookies; en produccion el script y el beacon se sirven desde el mismo origen (/_vercel/insights), asi que la CSP vigente (script-src y connect-src 'self') lo cubre sin cambios.

**Consecuencias.**

- Solo emite datos en produccion sobre Vercel; en local y en previews de desarrollo no envia nada.
- Hay que habilitar Web Analytics en el panel del proyecto en Vercel para ver los datos.
- La resolucion legacy-peer-deps que el repo ya fija en .npmrc (ADR-050) cubre tambien a este paquete: sus peers opcionales de Svelte chocan con el vite 7 de vitest, pero al ser opcionales no se instalan.
- No se recogen cookies ni datos personales: compatible con la identidad pseudonima por defecto.
- Cuatro paquetes nuevos en node_modules; es el costo de saber si la beta se usa.

**Costo de revertir.** Bajo: quitar el componente del layout y desinstalar el paquete.

**Sirve a.** Implementacion tecnica, Pitch y demo

**Evidencia en el codigo.** `src/app/layout.tsx`, `package.json`

---

## ADR-053

### Cloudflare delante del despliegue en Vercel

`2026-08-09` · autor: **Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El despliegue vive en Vercel desde main, pero el trafico del dominio pasa ademas por Cloudflare, contratado por el equipo. Habia que decidir si esa capa se documenta como parte de la plataforma o queda como conocimiento tacito de quien la configuro.

**Alternativas descartadas.**

- *Dejarlo sin documentar* — El dia de la demo, un desafio de Cloudflare a un bot o una optimizacion de velocidad inesperada seria imposible de diagnosticar rapido si nadie sabe que esa capa existe.

**Decision.** Se documenta en docs/DESPLIEGUE.md que Cloudflare acompana al despliegue de Vercel con tres funciones activas: seguridad del lado del cliente (supervision de scripts de terceros, conexiones y cookies que cargan los navegadores), modo de lucha de bots (desafia bots con firmas conocidas contra rastreo de contenido, fraude de clics y relleno de credenciales) y optimizaciones de velocidad (precarga de la siguiente pagina probable y reanudacion de conexiones para visitantes recurrentes).

**Consecuencias.**

- El diagnostico de incidencias tiene un paso nuevo: distinguir si una respuesta rara viene de Vercel o de Cloudflare.
- El modo de lucha de bots puede desafiar trafico automatizado legitimo (pruebas, monitores); tenerlo presente antes de la demo.
- Las cabeceras y la CSP siguen definiendose en next.config.ts; Cloudflare no las reemplaza.
- La supervision de scripts de terceros de Cloudflare complementa a la CSP: ve lo que la politica permite pero no vigila.

**Costo de revertir.** Bajo: apuntar el DNS directo a Vercel y borrar la seccion del runbook.

**Sirve a.** Implementacion tecnica

**Evidencia en el codigo.** `docs/DESPLIEGUE.md`

---

## ADR-054

### La red publica solo muestra reportes de personas: purga de semillas persistidas y recompensa etiquetada como simulacion

`2026-08-09` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** ADR-040 apago los datos de demo por defecto, pero los dispositivos que cargaron la app cuando venian encendidos conservan las semillas en localStorage y las siguen mostrando mezcladas con reportes reales. Ademas, la recompensa en token se muestra sin aclarar que todavia no tiene valor economico, y la app ya esta en manos de vecinos de verdad.

**Alternativas descartadas.**

- *Pedir a cada persona que use Cuenta > Reiniciar datos* — Nadie va a hacerlo: es un paso manual escondido y mientras tanto las cifras publicas mienten.
- *Borrar todo el almacenamiento local en el arranque* — Se llevaria por delante los reportes reales que la gente ya publico, que es exactamente lo que hay que conservar.

**Decision.** En el arranque, con los datos de demo apagados, AppProvider filtra los reportes con esSemilla y CirculoProvider los contactos con origen demo, y persisten la lista depurada. Solo sobrevive lo que reporto o agrego una persona. La recompensa se marca con EtiquetaSimulado y una nota en las tres vistas donde se ve (exito del reporte, hoja de detalle y saldo en Cuenta): es una simulacion porque la aplicacion aun esta en demo.

**Consecuencias.**

- Los dispositivos con semillas viejas quedan limpios en la primera carga; los reportes reales no se tocan.
- Con NEXT_PUBLIC_DATOS_DEMO=1 (ensayo del pitch) nada cambia: las semillas siguen disponibles.
- La promesa de transparencia del pitch (lo simulado se etiqueta dentro del producto) ahora cubre tambien la recompensa.
- Verificado en produccion que la red arranca vacia: la variable de demo no esta activa en Vercel.

**Costo de revertir.** Bajo: quitar el filtro del arranque y las notas de la recompensa. Las semillas purgadas se recuperan con Reiniciar datos si los demo estan encendidos.

**Sirve a.** Problema e impacto, Producto y UX, Pitch y demo

**Evidencia en el codigo.** `src/components/proveedores/AppProvider.tsx`, `src/components/proveedores/CirculoProvider.tsx`, `src/components/reportar/FlujoReporte.tsx`, `src/components/reportes/HojaDetalle.tsx`, `src/components/cuenta/PanelCuenta.tsx`

---

## ADR-055

### Campania de votos del hackathon y redes sociales visibles en la app

`2026-08-09` · autor: **Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El proyecto compite en la plataforma de ETH Lima y los votos del publico cuentan hasta el 12 de agosto. El equipo abrio LinkedIn e Instagram y quiere que la beta misma pida el apoyo, porque es donde ya hay vecinos entrando.

**Alternativas descartadas.**

- *Pedir votos solo por redes y chats* — El trafico ya esta en la app; no aprovecharlo es dejar votos sobre la mesa.
- *Un banner permanente dentro de las pantallas* — Ocuparia sitio en pantallas que ya estan justas de espacio en movil, y seguiria ahi cuando la votacion muera.

**Decision.** Un popup (AvisoVotacion) invita a votar con enlace directo a la plataforma. Se muestra una vez por dispositivo (cerrado o votado queda en localStorage) y se apaga solo desde el 13 de agosto, hora de Lima: la regla es una funcion pura en src/lib/promocion.ts con tests. Los enlaces a LinkedIn e Instagram van en un pie de pagina en todas las pantallas y al pie de la barra lateral de escritorio.

**Consecuencias.**

- El popup nunca se repite en bucle: cerrado una vez, no vuelve a aparecer en ese dispositivo.
- Despues del 12 de agosto el componente no se monta mas; no hay que desplegar para apagarlo.
- Los enlaces salen a dominios externos como navegacion normal: la CSP no cambia.
- Un popup delante del jurado es un riesgo conocido: en el dispositivo de la demo se cierra una vez durante el ensayo y no vuelve.

**Costo de revertir.** Bajo: quitar AvisoVotacion del layout y el pie de RedesSociales.

**Sirve a.** Pitch y demo

**Evidencia en el codigo.** `src/lib/promocion.ts`, `src/lib/promocion.test.ts`, `src/components/promocion/AvisoVotacion.tsx`, `src/components/promocion/RedesSociales.tsx`, `src/app/layout.tsx`

---

## ADR-056

### La evidencia fotografica se limpia de metadatos y se comprime en el dispositivo antes de subir

`2026-08-09` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** La foto de un telefono lleva EXIF con coordenadas GPS, modelo y hasta numero de serie, y pesa entre 3 y 8 MB. La evidencia termina en IPFS, que es publico y permanente: subirla cruda delata la ubicacion exacta de quien reporta — exactamente lo que la identidad pseudonima promete proteger — y ademas castiga la subida movil y el peso del sitio.

**Alternativas descartadas.**

- *Limpiar los metadatos en el servidor o al conectar Pinata* — El dato sensible ya habria salido del telefono. La unica limpieza que protege de verdad ocurre antes de que el archivo viaje.
- *Una libreria de compresion de imagenes* — Canvas nativo hace el reencodado completo (pixeles sin metadatos + JPEG comprimido) sin agregar una dependencia que pueda romper el build antes del 12 (regla del repo).
- *Si el procesado falla, subir la original* — Fallar abierto filtra el GPS de la casa del vecino. Se prefiere pedir otra foto: la evidencia es opcional, la privacidad no.

**Decision.** Al elegir la foto en el flujo de reporte, `limpiarYComprimirImagen` (src/lib/imagen.ts) la reencoda en un canvas: al lienzo solo pasan los pixeles, asi que el JPEG de salida no conserva ningun metadato del original; a la vez se redimensiona a 1600 px de lado mayor con calidad 0.8. El original nunca sigue viaje: la vista previa, la miniatura y la subida usan la copia limpia. Si el procesado falla, se descarta y se pide otra imagen (fail-closed). La nota bajo el selector explica la limpieza dentro del producto, como el resto de lo etiquetado.

**Consecuencias.**

- Una foto tipica de 4 MB queda en cientos de KB: menos datos moviles, hash mas rapido y sitio mas liviano.
- El JPEG reencodado no lleva EXIF, GPS ni identificadores del dispositivo; la orientacion se aplica al decodificar, asi que la copia sale derecha.
- Los PNG transparentes salen sobre fondo blanco: JPEG no tiene canal alfa.
- La parte pura (dimensionesDestino, nombreJpeg) tiene tests; el reencodado usa canvas y solo corre en el navegador.
- Cuando el equipo conecte Pinata, el adaptador recibe el archivo ya limpio sin cambiar nada.

**Costo de revertir.** Bajo: volver a pasar el File crudo en el onChange del selector.

**Sirve a.** Problema e impacto, Implementacion tecnica, Producto y UX

**Evidencia en el codigo.** `src/lib/imagen.ts`, `src/lib/imagen.test.ts`, `src/components/reportar/FlujoReporte.tsx`

---

## ADR-101

### Círculo de cuidado: aviso cuando pasa algo cerca de alguien de tu familia

`2026-08-07` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El equipo quiere probar una idea que no estaba contemplada: si alguien comparte su ubicación contigo, recibir un aviso cuando ocurre un reporte cerca de ESA persona, con su teléfono a un toque para llamarla. Tipo family care. Nació como exploración en la rama Lab_Dai; ADR-025 registra su promoción a producción. La numeración 1xx marca decisiones de ramas experimentales.

**Alternativas descartadas.**

- *Backend en tiempo real (Supabase, Pusher, Firebase)* — Es lo que haría falta para que la ubicación viaje de verdad entre dispositivos, pero contradice ADR-009 (sin base de datos) y crearía justo lo que el producto promete no tener: un servidor con las ubicaciones de las familias. Para un experimento no se justifica; si la idea prospera, esa es la conversación seria que hay que tener.
- *Compartir la ubicación en cadena* — Publicar dónde está tu madre en un registro inmutable y público es exactamente lo contrario de lo que la app defiende.
- *Radio de aviso fijo* — No es lo mismo cuidar a alguien en una avenida que en un pasaje. El radio lo elige quien recibe el aviso: 200 m, 500 m, 1 km o 2 km.

**Decision.** Se implementa completo salvo el transporte. La geometría, la frescura de la ubicación, la evaluación de cercanía y la deduplicación de avisos son funciones puras con 20 tests. Lo único simulado es que la posición del contacto se mueve localmente con una trayectoria determinista; en la versión real llegaría desde su dispositivo y ese archivo desaparece. Los avisos usan la Notification API real del navegador más un panel dentro de la app. Los teléfonos se guardan solo en el dispositivo.

**Consecuencias.**

- Sexta pestaña 'Círculo': es la excepción declarada al límite de cinco de CLAUDE.md, y solo en esta rama. Verificado que las seis entran en 360 px sin truncarse.
- Compartir nace desactivado: es decisión del contacto, no de quien lo agrega. Coherente con el resto del producto.
- El mapa muestra a los contactos con su radio de aviso dibujado, y late en rojo cuando tienen un reporte dentro.
- Un mismo reporte avisa una sola vez por contacto: la clave contacto+reporte se recuerda entre recargas.
- Los avisos no llegan con la app cerrada. Para eso harían falta push notifications con service worker y un servidor que las envíe.
- Riesgo de producto que hay que discutir antes de sacarlo del laboratorio: una app que muestra dónde está tu familia es también una herramienta de control. El consentimiento revocable por el contacto es el mínimo, y probablemente no basta.

**Costo de revertir.** Bajo: la rama se descarta o se quitan la pestaña y el proveedor. Nada de main depende de esto.

**Sirve a.** Problema e impacto, Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/circulo.ts`, `src/lib/circulo.test.ts`, `src/lib/circulo-simulacion.ts`, `src/components/circulo/PanelCirculo.tsx`, `src/components/proveedores/CirculoProvider.tsx`

> **Necesita decision humana:** Dos preguntas que SIGUEN ABIERTAS aunque la funcionalidad ya esté en producción (ver ADR-025). (1) Producto: ¿cómo se evita que se use para controlar a una pareja o a un hijo adolescente en vez de para cuidarlos? Sin una respuesta, la funcionalidad puede hacer más daño que bien. (2) Técnica: el tiempo real de verdad necesita servidor, y eso rompe la promesa de 'no hay servidor con tus datos'. Hay que decidir si se acepta ese costo o si se busca algo peer-to-peer.

---

## ADR-102

### El círculo es la única parte de la app que exige cuenta

`2026-08-07` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El equipo pidió que la pestaña Círculo solo se vea con la autenticación de Google activa. Choca de frente con la regla del producto —todo funciona sin registro— así que hacía falta una razón que no fuera 'porque sí'.

**Alternativas descartadas.**

- *Mostrar el círculo siempre, como el resto* — Es lo que había, y guardaba teléfonos de familiares en un dispositivo sin ninguna cuenta detrás que permitiera revocarlos.
- *Ocultar solo la pestaña y dejar la ruta accesible* — Seguridad por oscuridad: la URL sigue funcionando y el proveedor seguiría emitiendo avisos en segundo plano.
- *Extender el requisito de cuenta al resto de la app* — Rompería la promesa central. La excepción se justifica por el dato que maneja el círculo, no por comodidad de implementación.

**Decision.** Sin sesión de Google: la pestaña no aparece (la barra vuelve a cinco), `/circulo` muestra una pantalla que explica por qué se pide la cuenta y ofrece entrar, y el proveedor no carga contactos, no corre el latido y no emite ningún aviso. La razón se dice en pantalla: aquí viven los teléfonos de tu familia y las posiciones que te comparten, y una cuenta detrás es lo que permite revocarlo.

**Consecuencias.**

- Con ADR-027 la app entera exige cuenta, asi que esto dejo de ser una excepcion; el circulo sigue siendo la parte que justifica el requisito por el dato que maneja.
- Le da al login un propósito visible más allá de recuperar el alias.
- El bloqueo es real, no cosmético: sin sesión el proveedor no ejecuta nada.
- Los contactos guardados sobreviven en el dispositivo tras cerrar sesión y reaparecen al volver a entrar. Es discutible: lo estricto sería borrarlos al salir.
- En un despliegue sin credenciales de Google el círculo queda inaccesible por completo. Es correcto, pero conviene saberlo antes de una demo.

**Costo de revertir.** Bajo: es un booleano derivado de la sesión.

**Sirve a.** Producto y UX, Problema e impacto, Implementacion tecnica

**Evidencia en el codigo.** `src/components/proveedores/CirculoProvider.tsx`, `src/components/navegacion/BarraPestanas.tsx`, `src/components/circulo/PanelCirculo.tsx`

> **Necesita decision humana:** Decidir si al cerrar sesión se borran los contactos del dispositivo. Hoy se conservan y reaparecen al volver a entrar, que es cómodo pero deja teléfonos de terceros guardados en un equipo donde ya nadie inició sesión.

---

## ADR-103

### El vinculo cifrado de identidad entra como funcion pura, sin conectarlo a la cadena ni a la pantalla

`2026-11-29` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** La rama resolve/missings (Alexis, 2026-09-06) hacia real bindIdentity() en IdentityEscrow.sol desde RevelacionSelectiva.tsx. La revision del 2026-11-29 encontro que: (1) el equipo decidio retirar Arbitrum Sepolia, asi que el cableado al contrato y a los adaptadores de cadena se iba a borrar enseguida; (2) la clave de descifrado quedaba en localStorage junto al sobre, de modo que ningun guardian podia abrirlo y cualquiera con el telefono si; (3) bindIdentity sobrescribe el vinculo sin restriccion y el boton 'Actualizar vinculo' invitaba a hacerlo; (4) la rama reutilizaba el numero ADR-052, que en main ya es Vercel Analytics, y tenia conflictos con main. La pieza que no depende de nada de eso es construirVinculo: cifrar el vinculo con AES-128-GCM (circulo-cifrado.ts) y obtener su compromiso SHA-256.

**Alternativas descartadas.**

- *Fusionar la rama completa* — Agrega codigo de cadena que se retira, conecta en la pantalla una custodia que no protege la identidad y expone la sobrescritura del vinculo antes de decidir quien custodia la clave.
- *Descartar la rama entera* — Pierde una funcion pura, ya probada, que el backend sin cadena va a necesitar para guardar el compromiso del vinculo.

**Decision.** Se incorporan solo src/lib/vinculo-identidad.ts y su test, tal como los escribio Alexis. No se agrega vincularIdentidad a AdaptadorCadena ni se toca RevelacionSelectiva.tsx: la pantalla sigue siendo la demostracion declarada. La funcion queda lista para que el backend guarde el compromiso del vinculo cuando exista.

**Consecuencias.**

- No cambia nada visible para el vecino: ninguna pantalla importa todavia vinculo-identidad.ts.
- guardarVinculoLocal/cargarVinculoLocal guardan la clave junto al sobre en el dispositivo; no deben usarse para custodia real.
- Antes de conectarla hay que decidir quien custodia la clave de descifrado y que el vinculo no pueda cambiarse con una solicitud de revelacion abierta.

**Costo de revertir.** Borrar los dos archivos; nada los importa.

**Sirve a.** Implementacion tecnica

**Evidencia en el codigo.** `src/lib/vinculo-identidad.ts`, `src/lib/vinculo-identidad.test.ts`

> **Necesita decision humana:** Definir la custodia de la clave de descifrado (por ejemplo un servicio de claves con umbral 2-de-3) y la regla de inmutabilidad del vinculo antes de conectar esta funcion al backend o a la pantalla.

---

## ADR-104

### Se retira Arbitrum Sepolia: los contratos, Privy, el grifo de gas y el anclaje en cadena salen de la app (VS-01)

`2026-12-16` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **media**

**Contexto.** El 2026-11-29 el equipo decidio retirar Arbitrum Sepolia (Plan Inicial, Fase 1; item del Project 'Formalizar decisiones VS-01 y VS-02'). Tres motivos: (1) escribir en una cadena publica el hash de un reporte que incluye coordenadas y la direccion del autor es permanente, y choca con el derecho de supresion de la Ley 29733; (2) en la practica la persistencia nunca dejo de ser local: casi nadie tenia wallet, el anclaje caia al comprobante simulado (ADR-049) y los reportes no se compartian entre telefonos; (3) mantener Privy, el grifo de gas (con una clave privada de servidor) y tres contratos cuesta mas de lo que aporta a una beta de testnet. Esta decision reemplaza a los ADR de cadena 012, 030, 031, 033, 034, 038, 049, 050 y 051. El Plan Inicial menciona tambien el ADR-052, pero en main ese numero es la medicion con Vercel Analytics, que no tiene relacion con la cadena y sigue vigente: el 052 de cadena era la version de la rama resolve/missings, ya resuelta por el ADR-103.

**Alternativas descartadas.**

- *Mantener Arbitrum Sepolia en paralelo al backend nuevo* — Duplica la fuente de verdad, conserva el problema legal (lo escrito en cadena no se borra) y obliga a seguir manteniendo Privy, viem, el grifo y los contratos sin ningun usuario que dependa de ellos.
- *Pasar a Arbitrum One (mainnet) con paymaster* — Agrega costo real por reporte y no resuelve la supresion: un hash con coordenadas en una cadena publica sigue siendo imborrable.
- *Borrar los contratos sin guardar una copia* — Pierde trabajo del equipo que puede servir de referencia. Se archiva en la rama archive/arbitrum-hardhat, como ya se hizo con archive/foundry-semaphore.

**Decision.** Sale de la app todo lo que dependia de Arbitrum: el paquete contracts/ (Hardhat, ReportRegistry, TokenReward, IdentityEscrow), src/lib/chain/ con el adaptador de viem y la lectura de eventos, Privy (@privy-io/react-auth y su .npmrc), viem, la ruta /api/gas, src/lib/gas-goteo.ts y los scripts *-grifo.mjs. El codigo queda archivado en la rama archive/arbitrum-hardhat (apunta al commit d6f56e5 de main). En su lugar entra el registro encadenado por hashes del backend propio (ADR-105). La recompensa VSG sigue siendo una simulacion etiquetada (ADR-054): sin token en cadena no hay saldo real que leer. Las reglas anti-Sybil de src/lib/antisybil.ts dejan de ser la especificacion de un contrato y pasan a ser la regla que el servidor aplica (ADR-002 sigue vigente en ese sentido). La vista del vecino deja de mencionar la cadena: nada de 'Arb Sepolia', 'prueba en cadena' ni enlaces a Arbiscan.

**Consecuencias.**

- Un reporte borrado se borra de verdad: no queda en ninguna cadena publica.
- Desaparece la unica clave privada de servidor del proyecto (GAS_DRIP_PRIVATE_KEY) y el riesgo de drenaje del grifo.
- Bajan dos dependencias pesadas del frontend (Privy y viem) y el CI deja de necesitar el job de contratos.
- El pitch del hackathon ('anclaje en Arbitrum') deja de describir el producto; docs/PITCH.md queda como historico.
- Las direcciones NEXT_PUBLIC_* de los contratos y NEXT_PUBLIC_PRIVY_APP_ID dejan de tener uso y deben quitarse de Vercel.
- La rama resolve/missings (PR #1) queda sin nada que traer: su cableado a IdentityEscrow ya no aplica y la pieza util entro con el ADR-103.
- Los 26 avisos de npm audit de contracts/ (18 altos, en la cadena de herramientas de Hardhat) y el fallo EXDEV de Hardhat en la cache de Windows quedan fuera del producto: el paquete solo existe en la rama de archivo y el CI ya no lo instala. Si alguien lo restaura, hay que rehacer el triage.
- Las advertencias del build de Next.js por la dependencia de Privy que no se resolvia y la importacion dinamica de viem desaparecen con las dos librerias.

**Costo de revertir.** Medio: restaurar contracts/, src/lib/chain/ y Privy desde archive/arbitrum-hardhat, volver a instalar viem y Privy y redesplegar los contratos. El registro por hashes podria convivir como respaldo.

**Sirve a.** Implementacion tecnica, Ecosistema del hackathon, Problema e impacto

**Evidencia en el codigo.** `src/lib/api/contrato.ts`, `backend/src/puertos.ts`

> **Necesita decision humana:** Validar con Alexis (responsable de backend) y Kiara (privacidad): (1) que los ADR reemplazados sean 012, 030, 031, 033, 034, 038, 049, 050 y 051, y no el 052 que cita el Plan Inicial, porque el 052 de main es Vercel Analytics; (2) que el codigo de contratos quede solo en la rama archive/arbitrum-hardhat; (3) que la Politica de Privacidad (LEG-002) deje de mencionar blockchain. Cerrar el PR #1 y publicar la rama de archivo en GitHub los hace una persona del equipo.

---

## ADR-105

### Backend propio en contenedor para Cloud Run, con Postgres y un registro encadenado por hashes que se puede borrar (VS-02)

`2026-12-16` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **media**

**Contexto.** Sin cadena (ADR-104) hace falta una fuente de verdad compartida: hoy cada telefono guarda sus reportes en localStorage (ADR-009) y la red no se comparte. El equipo eligio Google Cloud para el backend (item 'Definir alojamiento del backend', 2026-11-29) y el Plan Inicial fija la ruta: Fase 1 sin facturacion (US$0), Fase 2 con el trial. Las rutas /api de Next.js (circulo, escalamiento, sismos, gas) corren hoy como funciones de Vercel sin base de datos; el buzon del circulo usa Upstash Redis y sus limites de frecuencia cuentan por instancia (riesgo R-07).

**Alternativas descartadas.**

- *Seguir con las rutas /api de Next.js en Vercel y una base gestionada* — Las funciones de Vercel abren una conexion por invocacion y el plan elegido es Google Cloud. Ademas mezcla el despliegue del frontend con el del backend.
- *Mover tambien el login de Google al backend* — Auth.js ya funciona en Vercel con su cookie; moverlo cambia el dominio de la cookie y el flujo OAuth sin ganar nada. El backend solo necesita leer esa cookie.
- *Firebase o Firestore* — Las reglas anti-Sybil y el registro encadenado necesitan transacciones y consultas por ventana de tiempo; con Postgres son SQL estandar y se pueden mover a cualquier proveedor.
- *Registro con los hashes del contenido tal cual* — El contentHash se calcula sobre coordenadas, hora y autor: con el alias a la vista se podria confirmar una suposicion por fuerza bruta incluso despues de borrar el reporte. Por eso el registro guarda un compromiso con sal.

**Decision.** El backend sale de Next.js a un contenedor propio en backend/ (Dockerfile, paquete aislado como lo era contracts/). Vercel conserva el frontend y Auth.js con Google; next.config.ts reenvia /api/... (salvo /api/auth/...) al backend cuando existe BACKEND_URL, asi la cookie de sesion llega igual. El backend lee esa cookie con el mismo AUTH_SECRET y deriva la direccion pseudonima con derivarIdentidadDeCuenta, de modo que el cliente no puede elegir el autor. Postgres guarda reportes (coordenada truncada a ~11 m, nunca la exacta), corroboraciones con la lista de quien corroboro, el registro encadenado, los limites de frecuencia (globales, cierra R-07) y el buzon del circulo con caducidad (reemplaza a Upstash). Cada entrada del registro guarda compromiso = SHA-256(sal || contentHash) y hashEntrada = SHA-256(hashAnterior || tipo || compromiso || hora); la sal vive en la fila del reporte. Borrar un reporte (o todos los datos de una persona, derechos ARCO) borra la fila, sus corroboraciones y la sal: la cadena sigue verificable y el compromiso ya no se puede asociar a nada. Las reglas de negocio no se duplican: el backend importa las funciones puras de src/lib y el contrato de la API vive en src/lib/api/contrato.ts. El frontend habla con la API mediante un adaptador detras de una interfaz, y sin backend sigue en modo simulado local. Entornos: staging local con docker compose; Fase 2, staging en Cloud Run escalando a cero con Neon Free y produccion en Cloud Run con Cloud SQL, region southamerica-east1. La infraestructura como codigo y el workflow de despliegue con Workload Identity Federation quedan escritos pero apagados hasta que exista la facturacion.

**Consecuencias.**

- La red se comparte entre telefonos por primera vez: el reporte de un vecino lo ve otro.
- El servidor aplica la politica anti-Sybil con todos los reportes recientes, no solo los del telefono.
- El derecho de supresion es real: DELETE /api/reportes/:id y DELETE /api/mis-datos borran de verdad.
- Mientras no exista el backend desplegado (Fase 2), fusionar esto a main deja a produccion sin circulo, escalamiento ni sismos: el frontend en Vercel ya no tiene esas rutas. Hasta entonces el cambio vive en staging.
- Aparece una base con datos personales (seudonimos y coordenadas truncadas): exige inscribir el banco de datos y declarar el flujo a Brasil (Ley 29733, LEG-005) antes de la beta con usuarios.
- AUTH_SECRET pasa a ser un secreto compartido entre Vercel y Cloud Run (Secret Manager en Fase 2).

**Costo de revertir.** Medio: volver a las rutas /api de Next.js desde git y al modo local; los datos de Postgres se exportan con /api/mis-datos o un volcado.

**Sirve a.** Implementacion tecnica, Problema e impacto

**Evidencia en el codigo.** `src/lib/api/contrato.ts`, `backend/src/puertos.ts`, `backend/package.json`

> **Necesita decision humana:** Validar con Alexis: el esquema del registro con compromiso y sal, que AUTH_SECRET se comparta con Cloud Run y la region southamerica-east1. Con Kiara: que la base cuenta como banco de datos personales y requiere la inscripcion y la declaracion del flujo transfronterizo antes de la beta. Activar la facturacion, crear los proyectos de Google Cloud y encender el workflow lo hace una persona del equipo en la Fase 2.

---

## ADR-106

### Stack del backend: Hono sobre Node 22, node-postgres, migraciones SQL propias y lectura de la cookie con @auth/core

`2026-12-16` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El backend del ADR-105 necesita servidor HTTP, cliente de Postgres, migraciones versionadas, validacion de la sesion de Auth.js y un empaquetado para la imagen. CLAUDE.md exige un ADR por dependencia nueva. Las rutas que se mudan desde Next.js ya estan escritas con Request y Response estandar.

**Alternativas descartadas.**

- *Express o Fastify* — Usan su propio objeto de peticion; portar las rutas actuales, escritas con Request/Response de la plataforma web, obligaria a reescribirlas. Hono las acepta casi tal cual.
- *Un ORM (Prisma, Drizzle) o una herramienta de migraciones (Flyway, node-pg-migrate)* — Agregan binarios o un DSL para cuatro tablas. Las migraciones son archivos SQL numerados que aplica un script propio dentro de una transaccion y anota en schema_migrations.
- *Reimplementar el descifrado del JWT de Auth.js con jose* — El formato (JWE con clave derivada por HKDF y la sal del nombre de la cookie) es un detalle interno de Auth.js; usar su propia funcion decode de @auth/core, en la misma version que trae next-auth, evita romperlo en silencio.

**Decision.** Dependencias de backend/package.json: hono y @hono/node-server (HTTP), pg (Postgres), @auth/core fijado en 0.41.3, la misma version que usa next-auth 5.0.0-beta.32 (solo para decode de la cookie). De desarrollo: typescript, vitest, @types/node, @types/pg y esbuild, que empaqueta el servidor y las funciones puras de ../src/lib en dist/ para una imagen sin TypeScript. Las migraciones viven en backend/migrations/NNNN_nombre.sql y solo avanzan; la limpieza de sobres y cuotas vencidas la hace el propio servidor. Ninguna variable del backend lleva prefijo NEXT_PUBLIC_.

**Consecuencias.**

- El backend es un paquete aislado con su propio lockfile; ni el lint ni el build de Vercel lo incluyen.
- Si next-auth sube de version, hay que subir @auth/core en backend/ a la misma: un test de lectura de cookie lo detecta.
- vitest 3 arrastra avisos de npm audit en tinypool y @vitest/mocker, igual que el frontend: son dependencias de desarrollo y no entran en la imagen.

**Costo de revertir.** Bajo: el puerto Repositorio aisla a pg y las rutas son funciones Request a Response; cambiar de framework toca solo backend/src/http.

**Sirve a.** Implementacion tecnica

**Evidencia en el codigo.** `backend/package.json`, `backend/src/puertos.ts`

---

## ADR-107

### El buzon del circulo pasa a Postgres con token de escritura, invitaciones que caducan a las 24 h y revocacion que persiste

`2026-12-16` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** La revision del canal del circulo dejo riesgos vigentes en .ai-context/05-pendientes.md: cualquiera que capture un vinculoId puede sobrescribir o borrar sobres (R-03); la revocacion solo dura el TTL del canal y luego el observador ve 'sin senal' (R-04); las invitaciones no caducan (R-05); el limite de frecuencia cuenta por instancia (R-07); sin credenciales de Google el buzon queda abierto (R-08); el texto promete una revocacion 'inmediata' que llega en la siguiente consulta (R-09). Con Upstash y funciones sin estado no habia donde guardar mas que el sobre. Con Postgres (ADR-105) si.

**Alternativas descartadas.**

- *Mantener Upstash Redis para el buzon* — Seria un segundo almacen con sus propias credenciales solo para guardar sobres; Postgres ya guarda el resto y permite transacciones para reclamar el buzon sin carreras.
- *Token de escritura emitido por el servidor al crear la invitacion* — El servidor tendria que entregarlo por un canal que el observador reenvia a quien comparte, y el observador podria escribir en lugar de quien comparte. Derivarlo de la clave del vinculo con HMAC no agrega pasos y ya solo lo conocen los dos telefonos.
- *Caducidad solo en el cliente, dentro de la invitacion* — Un cliente modificado la ignora. La invitacion se registra en el servidor y la primera escritura se rechaza si su plazo paso; el cliente ademas avisa antes de intentarlo.

**Decision.** El buzon vive en Postgres (tabla del circulo con vinculo, sobre cifrado, hash del token de escritura, plazo de la invitacion, marca de revocado y ultima actividad). Quien observa registra la invitacion con POST /api/circulo/:vinculoId/invitacion y un plazo de 24 h como maximo. La primera escritura valida reclama el buzon con SHA-256 del token que manda quien comparte en la cabecera x-vecino-escritura (base64url de HMAC-SHA256 de la clave del vinculo con la etiqueta 'vecino-seguro:circulo:escritura:v1'); las siguientes escrituras y la revocacion exigen el mismo token. Revocar borra el sobre y deja revocado=true, que GET devuelve aunque el sobre haya caducado; un vinculo revocado no se reabre. Las filas se borran a los 30 dias sin actividad. El limite de frecuencia es la tabla compartida de cuotas (global, no por instancia) y el backend exige sesion en todo el circulo salvo el modo demo local, que se niega a arrancar en Cloud Run. El texto de la interfaz deja de prometer una revocacion 'inmediata'.

**Consecuencias.**

- Cierra R-03, R-04, R-05, R-07, R-08 y R-09 cuando el backend este desplegado; mientras la app siga en modo simulado, el circulo no tiene canal compartido.
- Siguen abiertos R-01, R-02, R-06 (claves en localStorage) y R-10 (sobres sin AAD): no dependen del backend.
- Las invitaciones y vinculos creados con el canal anterior dejan de servir: hay que volver a invitar. Es una beta sin usuarios fijos.
- El servidor guarda cuando hubo actividad en un vinculo durante 30 dias, sin poder leer su contenido.

**Costo de revertir.** Bajo: quitar la cabecera y el registro de invitacion devuelve el comportamiento anterior; la tabla queda sin uso.

**Sirve a.** Implementacion tecnica, Producto y UX

**Evidencia en el codigo.** `backend/src/puertos.ts`, `src/lib/api/contrato.ts`

> **Necesita decision humana:** Confirmar con Kiara (privacidad) que conservar 30 dias la fecha de ultima actividad de un vinculo, sin su contenido, es aceptable y que 24 h es un plazo razonable para aceptar una invitacion.

---

## ADR-108

### Consentimiento con casillas separadas y version guardada, borrar la cuenta desde la app y la web, y denuncias que ocultan un aviso

`2026-12-19` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **media**

**Contexto.** La investigacion de pendientes (2026-12-16) encontro tres requisitos que bloquean el lanzamiento y que la usuaria aprobo pasar a Implementaciones: (1) Google Play exige borrar la cuenta desde la app y desde un enlace web (answer/13327111) y el art. 82 del D.S. 016-2024-JUS da el derecho de supresion; (2) la politica de contenido generado por usuarios de Play (answer/9876937) exige poder denunciar contenido; (3) el consentimiento debe ser previo, expreso y separado, y la carga de la prueba es del responsable (arts. 4 y 9). Los textos de las casillas estan en la Parte D de la Politica de Privacidad v0.2 (Drive, 04 LEGAL Y CUMPLIMIENTO). Ampliar los datos que se guardan es una decision que CLAUDE.md pide registrar antes de construir.

**Alternativas descartadas.**

- *Una sola casilla 'acepto todo'* — El consentimiento para lo opcional (notificaciones, correo) tiene que ser separado y libre: la app debe funcionar igual sin marcarlo (art. 3.2).
- *Borrado con cola de evaluacion y datos bloqueados (art. 82.3)* — El backend no guarda nada que haya que conservar por otra obligacion: borrar de inmediato cumple el derecho sin un estado intermedio que mantener. Si el abogado exige evaluar, se agrega el bloqueo despues.
- *Moderacion previa de cada aviso* — No hay equipo para revisar en tiempo real y retrasaria avisos urgentes. Se modera a posteriori: tres denunciantes distintos ocultan el aviso hasta que una persona lo revise.

**Decision.** Al entrar por primera vez (y cada vez que cambie VERSION_TERMINOS en src/lib/api/contrato.ts) la app muestra las casillas de la Parte D: una obligatoria (Terminos y Politica), dos opcionales desmarcadas (notificaciones y correo de novedades) y el aviso de proveedores en Brasil y EE. UU. El backend guarda por direccion pseudonima la version aceptada, la fecha del servidor y las dos opcionales (GET/PUT /api/consentimiento) y rechaza publicar, corroborar o denunciar sin la version vigente (codigo sin_consentimiento). 'Borrar mi cuenta' en Cuenta y en la pagina publica /borrar-cuenta (pide entrar con Google y confirma) llaman a DELETE /api/mis-datos, que ahora borra tambien denuncias y consentimiento; 'Descargar mis datos' devuelve todo en JSON. Cada aviso ajeno tiene 'Reportar este aviso' con motivo cerrado y detalle opcional (POST /api/reportes/:id/denuncias); al tercer denunciante distinto el aviso queda oculto del listado publico y su autor lo ve 'en revision'. La cola de moderacion es la tabla de denuncias y por ahora se revisa a mano.

**Consecuencias.**

- Se guardan datos nuevos por persona seudonima: version y fecha de aceptacion, preferencias opcionales y denuncias hechas. Entran en el banco de datos 'Usuarios' y en la exportacion de mis-datos.
- Al borrar la cuenta se borra tambien la prueba del consentimiento: no queda nada que probar. Kiara debe confirmar con el abogado si hay que conservarla aparte.
- Tres cuentas coordinadas pueden ocultar un aviso verdadero hasta la revision: es el costo de no moderar antes. Falta una pantalla de revision para el equipo.
- Las paginas /terminos y /privacidad muestran el estado de borrador hasta que el abogado apruebe los textos; Play exige una URL fija y activa.
- Hasta que el abogado apruebe el texto, VERSION_TERMINOS vale 'borrador-v0.3': lo aceptado consta como borrador. Publicar la version final en la URL del dominio y reemplazar la constante es un paso de lanzamiento, y obliga a todos a volver a aceptar.

**Costo de revertir.** Medio: quitar las rutas y las tablas nuevas; el consentimiento ya otorgado se pierde.

**Sirve a.** Problema e impacto, Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/api/contrato.ts`, `backend/src/puertos.ts`

> **Necesita decision humana:** Kiara y el abogado: confirmar (1) que borrar de inmediato cumple el art. 82.3 sin bloqueo previo; (2) si la prueba del consentimiento debe conservarse tras borrar la cuenta; (3) el umbral de tres denuncias; (4) quien revisa la cola de moderacion y en que plazo.

---

## ADR-109

### El alias pasa a vecino-NNNN-NNNN y se retira la recompensa VSG simulada

`2026-12-19` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** Dos sugerencias de la investigacion aprobadas por la usuaria. (1) El alias vecino-NNNN tiene 10 000 combinaciones: con unas 120 cuentas ya hay 50 % de probabilidad de que dos vecinos compartan alias, lo que confunde y debilita la seudonimizacion. (2) Tras retirar Arbitrum (ADR-104) la recompensa VSG solo era una simulacion etiquetada (ADR-054); premiar el volumen de avisos invita a inventarlos, y el mapa de recompensas propuesto descarta tokens, puntos, rachas y rankings.

**Alternativas descartadas.**

- *Alias con palabras (adjetivo y animal)* — Exige una lista de palabras revisada para no ofender a nadie y no sube tanto las combinaciones; los digitos se leen igual en cualquier telefono.
- *Mantener la recompensa como juego sin valor* — Aunque sea simulada, comunica que mas avisos es mejor. La corroboracion se conserva como senal de confianza, sin montos.

**Decision.** seudonimoDeDireccion (src/lib/identidad.ts) devuelve vecino-NNNN-NNNN: los 8 ultimos digitos hexadecimales de la direccion, modulo 10^8, en dos grupos de cuatro. Con 10^8 combinaciones la probabilidad de un alias repetido llega a 50 % recien hacia las 11 800 cuentas. La direccion no cambia, solo su etiqueta. Se retiran el monto, el simbolo VSG, el multiplicador, el saldo y recompensaTrasCorroborar; la politica de antisybil.ts conserva los limites de frecuencia y la corroboracion, y el aviso muestra cuantos vecinos lo confirmaron. Reemplaza la parte de recompensa del ADR-054; su purga de semillas sigue vigente.

**Consecuencias.**

- Los alias existentes cambian de forma (vecino-1234 pasa a vecino-0012-1234 o similar) al actualizar la app: los reportes siguen siendo de la misma persona porque la direccion es la misma.
- La API deja de devolver `recompensa`; la pantalla de Cuenta deja de mostrar saldo.
- El reconocimiento sin volumen (confirmaciones precisas, logros de barrio) queda como propuesta del entregable 6 de la investigacion, sin construir.

**Costo de revertir.** Bajo: restaurar seudonimoDeDireccion y la politica de recompensa desde git.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `src/lib/identidad.ts`, `src/lib/antisybil.ts`, `src/lib/api/contrato.ts`

---

## ADR-110

### La app de Android es una Trusted Web Activity de la misma web, empaquetada con Bubblewrap para API 36

`2026-12-19` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El equipo quiere publicar en Google Play (OPS-001 anotaba que faltaba el ADR de empaquetado para Android). La app es una web Next.js; la investigacion recomienda TWA. Play exige apuntar a Android 16 (API 36), y la TWA necesita un manifiesto web con iconos PNG de 192 y 512 px (uno maskable) y /.well-known/assetlinks.json con la huella de la clave de firma. Hoy el manifiesto solo tiene un SVG y su descripcion menciona Arbitrum.

**Alternativas descartadas.**

- *App nativa o React Native* — Duplica toda la interfaz y el equipo es de tres personas; la web ya es mobile-first.
- *Capacitor con WebView* — Agrega un proyecto nativo que mantener; la TWA usa Chrome del telefono y comparte sesion, permisos y actualizaciones con la web.

**Decision.** src/app/manifest.ts declara iconos PNG de 192 y 512 px (el de 512 tambien maskable) generados del logo propuesto (logo-vs-play-512, Drive 02 MARCA Y COMUNICACION) y una descripcion sin jerga de cadena. public/.well-known/assetlinks.json existe con la huella como valor pendiente explicito: la clave de firma de produccion no se crea en el repo ni la crea un agente. android/twa-manifest.json deja la configuracion de Bubblewrap (paquete, colores, URL, targetSdkVersion 36) y android/README.md los pasos para generar el AAB.

**Consecuencias.**

- Mientras la huella sea el valor pendiente, la TWA mostraria la barra de Chrome: hay que reemplazarla con la de Play App Signing antes de publicar.
- Crear la cuenta de Play Console (US$ 25) y la clave de firma lo hace una persona del equipo.
- La politica de privacidad debe estar en una URL fija del dominio antes de enviar la app (ADR-108).

**Costo de revertir.** Bajo: borrar android/ y el assetlinks; los iconos PNG sirven igual para la web.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/app/manifest.ts`

> **Necesita decision humana:** Decidir el id del paquete Android (propuesta: pe.vecinoseguro.app) y el dominio definitivo antes de generar el AAB; abrir Play Console y obtener la huella SHA-256 de Play App Signing.

---

## ADR-111

### Solo se dice que la autoridad fue avisada con un envío real aceptado, y siempre se ofrece llamar

`2026-12-20` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** Sin ESCALATION_WEBHOOK_URL el backend simula el escalamiento, pero la pantalla mostraba «Aviso escalado con folio», y en modo local decía que la red vecinal ya veía el reporte. En una emergencia eso puede hacer que la persona no llame.

**Alternativas descartadas.**

- *Ocultar los botones de escalamiento hasta que haya un convenio* — Cambia el producto (ADR-010) y deja sin ruta institucional a quien sí tenga un destino configurado.
- *Mantener el folio y añadir solo la etiqueta «Simulado»* — La palabra «escalado» con un folio sigue dando a entender que alguien lo recibió.

**Decision.** Un aviso cuenta como entregado solo si la respuesta no es simulada y el destino lo aceptó. En cualquier otro caso la pantalla dice que la autoridad NO fue avisada y no muestra folio. Al terminar un reporte urgente, y en el detalle de un reporte, hay botones tel: a Policía (105), Bomberos (116) y SAMU (106), tomados del Plan de Numeración del MTC. Un reporte guardado solo en el teléfono no afirma que la red lo ve.

**Consecuencias.**

- Sin destino real, ningún aviso muestra folio en pantalla.
- Los avisos guardados antes de esta regla no registran si se aceptaron y se muestran como no entregados.
- Los números están fijos en src/lib/emergencias.ts: si cambian (por ejemplo, con una central única 911) hay que actualizarlos.

**Costo de revertir.** Bajo: son textos, un componente de botones y una función.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/emergencias.ts`, `src/components/emergencia/EstadoDelAviso.tsx`, `src/components/emergencia/avisos.test.ts`

> **Necesita decision humana:** Revisar los textos y los tres números. Si hay un municipio con canal real, probar que su respuesta marque el aviso como entregado.

---

## ADR-112

### Las notificaciones del Círculo salen por un service worker mínimo, con caída segura

`2026-12-20` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El Círculo mostraba el aviso de cercanía con `new Notification()`, sin capturar errores. En casi todos los navegadores móviles ese constructor lanza TypeError y solo se puede notificar con `ServiceWorkerRegistration.showNotification()`; con el permiso concedido, un aviso de cercanía podía romper la pantalla. Es una inferencia del código y de la documentación del navegador, no se probó en un teléfono.

**Alternativas descartadas.**

- *Solo capturar el error del constructor* — Evita la pantalla de error pero en el celular nunca saldría una notificación del sistema.
- *Web Push con un servicio de envío* — Pide claves, un servidor que envíe y datos de suscripción de cada persona; es otro costo y otra superficie de privacidad para una función que hoy solo funciona con la app abierta.
- *Una librería de notificaciones* — Una dependencia nueva para algo que cabe en 40 líneas y exige un ADR propio.

**Decision.** `public/sw.js` es un service worker mínimo: sin caché, sin interceptar peticiones y sin push; solo abre la app al tocar una notificación. `src/lib/notificaciones.ts` intenta `showNotification()` por ese service worker, cae a `new Notification()` donde funciona (escritorio) y, si nada sirve, devuelve false sin lanzar: el aviso sigue en el panel del Círculo. El permiso se lee y se pide desde el mismo módulo.

**Consecuencias.**

- En el celular la notificación del sistema depende de que el service worker se registre; si no, el aviso queda solo dentro de la app.
- Sigue sin haber avisos con la app cerrada: no hay push ni proceso de fondo.
- La CSP ya permite `worker-src 'self'`; no cambia.
- Pendiente de probar en un Android real antes de promover el Círculo.

**Costo de revertir.** Bajo: se borra `public/sw.js` y el módulo, y se vuelve a `new Notification()` dentro de un try/catch.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `public/sw.js`, `src/lib/notificaciones.ts`, `src/lib/notificaciones.test.ts`

> **Necesita decision humana:** Probar en un Android real: conceder el permiso, hacer que aparezca un aviso de cercanía y tocar la notificación. Confirmar que no aparece la pantalla de error.

---

## ADR-113

### Hospitales cercanos desde un archivo estático y tráfico con un enlace a Google Maps

`2026-12-20` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** Para las fiestas de fin de año (estreno del 26/12/2026) José pidió que la app muestre los hospitales cercanos con su horario y un acceso al tráfico, sin claves ni costos. Los datos oficiales son RENIPRESS (SUSALUD) en datosabiertos.gob.pe, que publica un CSV por mes con licencia ODC-By (atribución); el último, del 2026-11-30, trae 317 establecimientos activos de Lima y Callao con camas o categoría I-4 o superior, 281 con coordenadas. La primera versión de esta decisión usaba por error el archivo MINSA - IPRESS de 2017 (fecha 2025-08-07, licencia no especificada, 105 de 300 con coordenadas); se reemplazó el 2026-12-21. OpenStreetMap completa con unos 155 hospitales y clínicas con emergencias, de los que 104 pasan el filtro de nombre (licencia ODbL, exige atribución). La ubicación de la persona no debe salir del teléfono (ADR-015).

**Alternativas descartadas.**

- *Consultar Overpass u otro servicio en vivo desde la app* — Enviaría la ubicación de la persona a un tercero y dependería de un servicio público sin garantía justo en una emergencia.
- *Google Places o una API con clave* — Requiere clave, facturación y enviar la ubicación; José pidió explícitamente no usar nada con costo ni clave.
- *Capa de tráfico propia con un proveedor con clave* — Costo y datos del usuario hacia el proveedor; queda para una decisión posterior (opción B de la propuesta del bloque C).

**Decision.** scripts/generar-hospitales.mjs une RENIPRESS y OpenStreetMap en src/data/hospitales.json (211 establecimientos: RENIPRESS al 2026-11-30 y OpenStreetMap al 2026-12-25; sin nombres de personas). Se incluyen los que tienen estado ACTIVO, con camas de internamiento o categoría I-4 o superior (los especializados II-E y III-E solo si dicen que atienden 24 horas), los centros sin camas cuya atención de urgencias se comprobó uno por uno (INCLUIDOS, con su fuente), y los de OSM con emergencias o con un nombre que lo identifica como hospital o clínica, y se unen cuando coinciden por cercanía y nombre. Las fichas que no atienden urgencias o cuyo punto no se pudo confirmar se quitan, igual que las que solo vienen de OpenStreetMap y no tienen emergencia confirmada (revisión del 2026-12-24, excluidas por id con motivo, fuente y fecha), y los datos mal cargados se corrigen, en scripts/correcciones-hospitales.mjs, que el generador aplica antes de unir las fuentes y otra vez al final. Los teléfonos de los hospitales públicos de categoría II y III se contrastaron con fuentes oficiales el 2026-12-24 (scripts/telefonos-hospitales.mjs, con motivo, fuente y fecha por ficha): se corrige con una página oficial leída y otra fuente que la respalde; si las fuentes se contradicen, se quita y la tarjeta dice «Teléfono por confirmar» y ofrece el 106. Si una fila de RENIPRESS no trae punto, toma el de la única ficha de OpenStreetMap con el mismo nombre. La app ordena por distancia en el teléfono (src/lib/hospitales.ts), muestra el horario tal como lo dice el registro (salvo en categoría II y III sin un horario claro de 24 horas, donde dice «Horario por confirmar»: el parcial suele ser el de consultorios y haría creer que la emergencia está cerrada), cada fuente con su fecha y su licencia (la atribución que piden ODC-By y ODbL), y siempre recuerda el 106. El botón de tráfico abre https://www.google.com/maps con el parámetro de la capa de tráfico y el centro del distrito de referencia, nunca la coordenada exacta.

**Consecuencias.**

- El archivo envejece: hay que regenerarlo con una descarga nueva de RENIPRESS (un CSV por mes) y OSM; la fecha de cada fuente está a la vista. En el archivo de 2026 NORTE es la latitud y ESTE la longitud (el de 2017 los traía cruzados); el script lo documenta y se verificó contra Lima.
- El horario del registro es texto libre, a veces cortado a 20 caracteres: la app no promete más de lo que dice y pide llamar antes.
- La base derivada incluye datos de OpenStreetMap (ODbL) y de RENIPRESS (ODC-By): ambos exigen atribución y se muestra en la app junto a cada fuente; el archivo se publica con el repositorio.
- Al tocar Cómo llegar o Ver el tráfico se abre Google Maps: Google ve el destino o el centro del distrito, no nuestra app.
- Cobertura parcial: 281 de 317 establecimientos con camas o I-4 o superior tienen coordenadas en RENIPRESS (y los especializados II-E y III-E solo entran si dicen atender 24 horas); los demás solo aparecen si OSM los tiene.

**Costo de revertir.** Bajo: se borran el archivo, el script y los dos componentes; no toca el contrato ni el backend.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `scripts/generar-hospitales.mjs`, `src/data/hospitales.json`, `src/lib/hospitales.ts`, `src/lib/trafico.ts`, `src/lib/hospitales.test.ts`

> **Necesita decision humana:** Aceptar que la cobertura es parcial, y probar en un teléfono real que 'Mostrar los más cercanos', 'Llamar' y 'Cómo llegar' funcionan. La licencia de RENIPRESS ya está confirmada en la ficha del conjunto de datos (ODC-By, el 2026-12-21).

---

## ADR-115

### La ubicación de un aviso se redondea a unos 110 m (3 decimales) antes de guardarse, mostrarse o enviarse

`2026-12-22` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** Con 4 decimales (~11 m) la ubicación de un aviso identifica un edificio: quien reporta desde su casa deja su casa en el mapa y en cualquier registro. La revisión de privacidad del 2026-12-21 lo señaló y José aceptó reducir la precisión para el estreno. La constante vive en src/lib/geo.ts y la importan el cliente, los contratos (en microgrados enteros) y, en staging, el backend.

**Alternativas descartadas.**

- *Mostrar y enviar a ~100 m pero guardar el redondeo fino solo en el teléfono* — Dos precisiones distintas para el mismo aviso complican el hash, la zona y los tests; con una sola constante el error es imposible de olvidar. Queda como mejora si se necesita más exactitud en el teléfono.
- *Dejar 4 decimales y solo avisarlo en /acerca* — No cambia el riesgo: «se ve tu casa» sigue siendo cierto.
- *Usar solo la zona (celda de ~550 m)* — El mapa y la corroboración a 300 m perderían sentido; 110 m ubica la manzana sin señalar una casa.

**Decision.** DECIMALES_PRECISION pasa de 4 a 3 en src/lib/geo.ts. truncarCoordenada (nombre histórico, redondea) lo aplica antes de calcular el hash, la zona y lo que se guarda; la ubicación se muestra con la misma precisión. La zona de ~550 m (múltiplo de 0,001°) no cambia de tamaño. Para dibujar, posicionesParaMapa reparte en ~20 m los avisos que comparten celda, solo en pantalla. Lo de los hospitales se calcula con la posición real en el teléfono y el Círculo comparte la posición que la persona elige: ninguno cambia.

**Consecuencias.**

- El redondeo desplaza el aviso hasta ~78 m: la corroboración (radio de 300 m) y la espera por zona siguen valiendo, pero el borde de los 300 m es un poco más borroso.
- Cuatro o cinco avisos de una manzana comparten coordenada; sin el reparto visual se taparían entre sí en el mapa.
- Los avisos guardados antes del cambio conservan sus 4 decimales (no se reescriben) y su hash; los nuevos usan 3.
- Una coordenada con 3 decimales es múltiplo exacto de la mitad de la celda de zona (0,005° = 5 × 0,001°): un aviso a menos de 55 m del borde puede quedar asignado a la zona vecina.
- El formato del contrato no cambia (microgrados enteros, int32), pero staging y su backend comparten esta constante: al llevar staging a main hay que alinear DECIMALES_PRECISION y revisar los hashes ya registrados, que se calcularon con 4 decimales.

**Costo de revertir.** Bajo: volver la constante a 4 y quitar posicionesParaMapa; los avisos ya guardados con 3 decimales no recuperan la precisión.

**Sirve a.** Problema e impacto, Producto y UX

**Evidencia en el codigo.** `src/lib/geo.ts`, `src/lib/geo.test.ts`, `src/components/mapa/MapaLeaflet.tsx`, `src/lib/flujo-reporte.ts`

> **Necesita decision humana:** Confirmar que 110 m es suficiente para el mapa y la corroboración, y alinear la constante con staging y el backend antes de fusionarlos: cambia los hashes que se calculan allí. En staging el backend importa DECIMALES_PRECISION de src/lib/geo.ts: frontend y backend redondean igual (3 decimales).

---

## ADR-116

### main no ofrece avisar a Serenazgo, Policía o Ambulancia desde la app y no envía nada a /api/escalamiento

`2026-12-22` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** Los botones «Serenazgo», «Policía» y «Ambulancia» del resultado de un reporte y del detalle decían «en preparación» pero enviaban a /api/escalamiento la huella del aviso, su categoría, la zona, la ubicación y el código de la foto, y, con ESCALATION_WEBHOOK_URL configurada, lo reenviaban a un tercero. No hay convenio con ninguna autoridad (ADR-111), así que el envío no servía para avisar a nadie y sí movía datos. José aceptó quitarlos para el estreno.

**Alternativas descartadas.**

- *Dejar los botones y avisar mejor qué se envía* — Sigue enviando datos sin ninguna entrega real a una autoridad; el aviso honesto es «llama».
- *Borrar la ruta /api/escalamiento y sus pruebas* — No se borran archivos sin aprobación y el contrato de integración puede retomarse con un convenio real; basta con que la ruta se niegue.

**Decision.** FlujoReporte y HojaDetalle ya no muestran los botones ni llaman a escalar(): se quitó esa función del AppProvider. Quedan las llamadas 105, 116 y 106, los hospitales y un texto que dice que la app todavía no avisa a la policía ni al serenazgo. La ruta /api/escalamiento responde 410 antes de leer el cuerpo, aunque haya webhook, y su prueba lo verifica. Un test recorre src/components y src/lib y falla si algo vuelve a llamar a esa ruta. Los avisos que ya habían sido enviados antes conservan su estado (EstadoDelAviso) en el detalle.

**Consecuencias.**

- El vecino no tiene en la app un camino de aviso a la autoridad: solo llamar. La portada, la landing y los textos ya decían eso (ADR-111).
- El código del envío y el de la ruta se conservan sin uso (la ruta tras un interruptor en false) para retomarlos con un convenio y una decisión nueva.
- Lo que ya se envió antes de este cambio quedó en los registros del servidor y, si hubo webhook, en el tercero: la app no puede borrarlo.

**Costo de revertir.** Bajo: devolver el interruptor a true, restaurar escalar() y los botones desde el historial de git.

**Sirve a.** Problema e impacto, Producto y UX

**Evidencia en el codigo.** `src/app/api/escalamiento/route.ts`, `src/app/api/escalamiento/route.test.ts`, `src/lib/chain-apagada.test.ts`, `src/components/reportar/FlujoReporte.tsx`, `src/components/reportes/HojaDetalle.tsx`

> **Necesita decision humana:** Quitar ESCALATION_WEBHOOK_URL de Vercel y decidir si hay que revisar o borrar registros de envíos anteriores.

---

## ADR-117

### Los sobres de posición del Círculo llevan atado su vínculo como dato autenticado (AAD)

`2026-12-21` · autor: **IA** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** Los sobres de posición (AES-128-GCM) no ataban el vínculo al que pertenecen: cualquier sobre que descifrara con la clave valía para cualquier vínculo. Era un riesgo teórico (R-10) porque cada vínculo tiene su propia clave, pero un fallo futuro que reutilizara una clave o un relé hostil que cambiara sobres entre vínculos de la misma clave no se habría detectado.

**Alternativas descartadas.**

- *No hacer nada: la clave por vínculo ya los separa* — Deja la separación a una sola capa; atar el vínculo cuesta unas líneas y GCM lo verifica gratis.
- *Incluir el vínculo dentro del contenido cifrado* — Obliga a descifrar para comparar y a que cada llamada recuerde comparar; con AAD el descifrado falla solo.
- *Mantener también los sobres antiguos sin AAD* — Permitiría quitar el atado a propósito (un sobre nuevo se presentaría como antiguo). Los sobres del buzón caducan a los 5 minutos, así que no hay sobres antiguos que conservar.

**Decision.** `cifrarSobre` y `descifrarSobre` aceptan un `contexto` que se pasa a AES-GCM como `additionalData`. La posición del Círculo usa `contextoDePosicion(vinculoId)`. Al descifrar, un contexto distinto o ausente devuelve null igual que una clave equivocada. El sobre del vínculo de identidad (ADR-103) no cambia: su hash ya fija el contenido.

**Consecuencias.**

- Un cliente anterior a este cambio y uno posterior no se leen entre sí: el primero publica sin contexto y el segundo lo exige. Como el sobre caduca a los 5 minutos, durante un despliegue el contacto aparece unos minutos sin ubicación y se recupera con la siguiente publicación.
- El servidor no cambia: sigue viendo un sobre opaco {iv, datos}.
- Quien escriba un uso nuevo de sobres decide su propio contexto; sin contexto el sobre queda atado solo a la clave.

**Costo de revertir.** Bajo: se quita el contexto en las dos llamadas; los sobres vigentes caducan solos en 5 minutos.

**Sirve a.** Implementacion tecnica

**Evidencia en el codigo.** `src/lib/circulo-cifrado.ts`, `src/lib/circulo-vinculos.test.ts`, `src/components/proveedores/CirculoProvider.tsx`

> **Necesita decision humana:** Privacidad: confirmar que el cambio de formato (sin compatibilidad con clientes anteriores) es aceptable durante un despliegue; con el backend aún sin desplegar no hay usuarios afectados.

---

## ADR-118

### Los estilos de la app son datos validados, nunca código: cinco incluidos, elegidos por el vecino y guardados solo en su teléfono

`2026-12-23` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** José pidió una biblioteca de estilos para todo el sistema: cinco gratuitos al inicio y, más adelante, estilos de aficionados. La app tiene botones de emergencia (105, 116, 106), colores de categoría y textos legales que no pueden cambiar de significado ni dejar de leerse; además, la auditoría 6 quiere quitar 'unsafe-inline' de la CSP, así que un estilo no puede ser CSS, HTML ni un script de nadie. Hoy los colores estaban repetidos en componentes (cerca de 40 hex sueltos, text-white y text-fondo sobre color) y el mapa se oscurecía invirtiendo los colores de una imagen.

**Alternativas descartadas.**

- *Estilos como hojas CSS que sube el autor* — Un CSS ajeno puede ocultar los botones de emergencia, cambiar su texto con content, cargar recursos de otro origen o romper el contraste; obligaría a mantener 'unsafe-inline' y a revisar cada hoja a mano.
- *Modo claro/oscuro automático con prefers-color-scheme y nada más* — No cubre lo pedido (varias versiones, alto contraste, personalizar) y deja los hex sueltos sin resolver.
- *Una biblioteca de temas de terceros (por ejemplo next-themes o Radix Themes)* — Añade una dependencia y un modelo propio de tokens para resolver algo que son 13 variables CSS; el validador de contraste que hace falta no lo trae ninguna.

**Decision.** Un estilo es un objeto JSON versionado (formato 1) con id, nombre, autor, versión, licencia, esquema claro u oscuro, nivel de contraste, 13 colores (fondo, superficie, superficie alta, borde, texto, suave, tenue, marca, marca oscura, alerta, ámbar, info y sobre-marca), un mapa base de una lista cerrada (OpenFreeMap: liberty, bright, positron, dark, fiord) y un radio de bordes. src/lib/estilos/validar.ts lo valida: hex estricto en minúsculas, ninguna clave desconocida, 31 pares de color con razón de contraste mínima 4.5 (7 en Alto contraste) incluidos los fondos teñidos al 20 %, y nombre y autor sin enlaces, teléfonos ni palabras que suenen a autoridad (policía, serenazgo, municipalidad, PNP, oficial). Un estilo que no pasa no se carga y se usa Noche. Lo que ningún estilo puede cambiar lo fija el sistema en src/lib/estilos/fijos.ts: botones de emergencia (#b3261e con texto blanco y un borde que los separa del fondo), colores de las categorías (un juego para esquema claro y otro para oscuro), textos legales, logo, tamaños y posiciones. Se aplica antes de pintar con public/aplicar-estilo.js, un archivo propio servido desde 'self' que solo escribe variables de una lista cerrada y solo si el valor es hex estricto o una medida en rem. La elección se guarda en localStorage (clave vecino-seguro:estilo:v1), nunca llega al servidor, y 'Borrar mis datos' la borra. Cuenta → Estilos muestra los cinco con vista previa real. Futuros estilos de terceros caben en el mismo formato: llegarían como JSON, pasarían este mismo validador en el cliente y en el servidor y, antes de ofrecerse a otras personas, por una revisión, un canal de reporte y el bloqueo de autores; nada de eso está construido y el ADR no lo promete. Los controles que se dibujan sobre el mapa llevan la superficie del estilo opaca por debajo del tinte, porque el mapa no es un fondo del estilo y un tinte translúcido encima no tiene contraste garantizado (pruebas en aplicacion.test.ts). En Alto contraste el tinte de las categorías se atenúa con --factor-tinte (0.4) para que su texto llegue a 7:1, y todo botón con fondo de superficie lleva borde visible (3:1 o más).

**Consecuencias.**

- Todo color de la interfaz sale de un token: los componentes usan bg-marca, text-sobre-marca, bg-emergencia, etc., y una prueba falla si aparece un hex suelto, text-white o bg-white fuera de la lista permitida (marca de Google, QR, imagen para compartir, pantalla de error del layout raíz).
- El tono tenue de Noche pasa de #828d9c a #8995a4 y el rojo de alerta de #ff5c5c a #ff6b6b, para que todos los pares de Noche lleguen a 4.5 incluso sobre un fondo teñido al 20 %. Hay un cambio visual mínimo en el estilo por defecto.
- Los colores de categoría cambian a #ff8f86, #fde047 (el amarillo de ADR-129; #ffc24d en Alto contraste) y #86c0ff en esquema oscuro (antes #ff5c5c, #f5b544, #62a8ff) y a #a8201a, #7a4500 y #1d4ed8 en esquema claro, porque los anteriores no llegaban a 4.5 sobre Asfalto con su tinte. Se usan como variables CSS y color-mix, no como hex con sufijo.
- En Asfalto el rojo de emergencia solo da 2.73 contra el fondo: por eso los botones 105/116/106 llevan un borde fijo claro (esquema oscuro) u oscuro (esquema claro) y no dependen de ese contraste.
- El script de arranque no lleva validación completa: si alguien edita su localStorage a mano solo puede poner colores hex y medidas en rem que se aplican en su propio teléfono; al hidratar, la app vuelve a resolver el estilo por id desde el catálogo y descarta lo que no esté allí.
- Los estilos incluidos cumplen 4.5:1 (7:1 Alto contraste) en los pares que la app usa hoy; un componente nuevo con un par de color nuevo debe añadirse a PARES_CONTRASTE o no está cubierto.
- Las vistas previas de las tarjetas usan el atributo style (variables CSS inline): si se quita 'unsafe-inline' de style-src habrá que pasar a clases generadas; el resto de la app ya depende de style inline.

**Costo de revertir.** Medio: los tokens quedan (son útiles igual); habría que quitar el selector, el proveedor y el script, y volver Noche a ser el único estilo. Lo que el vecino guardó solo vive en su teléfono.

**Sirve a.** Problema e impacto, Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/estilos/validar.ts`, `src/lib/estilos/validar.test.ts`, `src/lib/estilos/fijos.ts`, `src/lib/estilos/aplicacion.test.ts`, `src/data/estilos.json`, `public/aplicar-estilo.js`, `src/components/cuenta/SelectorEstilos.tsx`

> **Necesita decision humana:** Confirmar los cinco estilos viendo las capturas, el cambio mínimo de Noche (tenue y alerta) y los nuevos colores de categoría. La venta o la galería de estilos de terceros no se construyen: harían falta backend, revisión previa, reporte y bloqueo de autores, y una decisión sobre cobros que este ADR no toma.

---

## ADR-119

### El mapa principal pasa a MapLibre GL con mapas base de OpenFreeMap; Leaflet queda de respaldo sin WebGL2

`2026-12-23` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** El mapa de Leaflet con teselas de OpenStreetMap se oscurece invirtiendo los colores de una imagen (filter: invert), no puede seguir los cinco estilos de la app (ADR-118) y no agrupa avisos. Además react-leaflet 5 usa la licencia Hippocratic-2.1, que no es de código abierto según la OSI, y la política de uso de tile.openstreetmap.org permite retirar el acceso a usos comerciales o con mucho tráfico. José pidió un mapa que acompañe los estilos de la app.

**Alternativas descartadas.**

- *Seguir con Leaflet y OpenStreetMap* — No sigue los estilos (solo se invierte), no agrupa avisos y mantiene la dependencia de una política de uso que puede cerrar el acceso.
- *Estilos de CARTO (Positron, Dark Matter)* — Sus términos de uso exigen una cuenta o un acuerdo para uso comercial; no se usan sin aprobación de José.
- *Mapbox GL o Google Maps* — Exigen clave y cobran por uso: nada que genere costos sin aprobación.
- *Alojar nuestras propias teselas (PMTiles o un servidor propio)* — Es la salida si OpenFreeMap deja de servir, pero hoy sería infraestructura y costo sin que haga falta; queda anotado como plan B.

**Decision.** El mapa de la pantalla Mapa usa maplibre-gl (BSD-3-Clause) con el estilo de OpenFreeMap que elige el estilo de la app (liberty, bright, positron, dark o fiord; sin clave, con atribución obligatoria que el mapa muestra siempre). Los componentes salen de mapcn (MIT, Copyright 2025 Anmoldeep Singh), copiados y recortados en src/components/mapa/mapcn con su licencia; los iconos de lucide se cambiaron por Icono y el worker sale del propio origen, no de unpkg. El servidor del mapa se configura con la variable pública NEXT_PUBLIC_MAPA_BASE (por defecto https://tiles.openfreemap.org); solo se acepta un origen https limpio (scripts/mapa-origen.mjs) y la CSP toma de la misma variable el origen que permite en connect-src e img-src. MapLibre solo se descarga al entrar a la pantalla del mapa, nunca en la portada. Los avisos se dibujan como una fuente GeoJSON con agrupación (hasta el zoom 14), con el color real de su categoría y esquema; los avisos que comparten celda se reparten ~20 m solo en pantalla (posicionesParaMapa); el radio de aviso de los contactos y la precisión del GPS son polígonos; los contactos y la persona son marcadores HTML. Sin WebGL2 se usa el mapa de Leaflet; si el mapa base no responde en 15 s o falla el estilo, se avisa, se ofrece Reintentar y los avisos siguen en la lista. El estilo y el TileJSON se piden en paralelo con la descarga de la biblioteca. El estilo que baja de OpenFreeMap se recolorea en el cliente con la paleta del estilo de la app (src/lib/mapa/paleta.ts y recolorear.ts): se quitan las capas ráster y el sprite (menos peticiones), los comercios y las casas numeradas, y todo texto lleva el color y el halo del estilo, así que los nombres de calles se leen en los cinco estilos. La paleta se comprueba con contraste (nombres 4,5 sobre suelo, agua y parque; 7 en Alto contraste; calles principales 3; colores de categoría 3). El encuadre inicial abarca los avisos y a la persona (src/lib/mapa/encuadre.ts) hasta que ella mueve el mapa. Los rótulos usan name:es y, si falta, el nombre local (nunca name_en); se ocultan los números de carretera; el trazo de las calles se afina al 60 %; y los distritos de la lista local de la app se rotulan en la vista general (CapaDistritos, zoom 8,5 a 12,5), porque las teselas no los traen antes del zoom 11. La atribución obligatoria usa el fondo y el texto del estilo (4,5:1 o más). En el celular el mapa va justo bajo el título y el buscador, y el enlace al tráfico con su nota va debajo del mapa. No hay rutas dentro de la app: «Cómo llegar» sigue abriendo la app de mapas. La búsqueda de distrito usa la lista local de distritos y no un geocodificador externo (ADR-120).

**Consecuencias.**

- MapLibre añade ~228 KB de JavaScript comprimido (510 KB frente a 285 KB en /mapa) y un worker de ~130 KB. Medido en el servidor de producción local con Chrome emulando 4G lenta (1,6 Mbps, 150 ms) y CPU 4 veces más lenta, mediana de 5 corridas: primera visita directa a /mapa, primer mosaico a los ~5,3 s con MapLibre frente a ~2,7 s con Leaflet (casi el doble); entrando a Mapa desde Inicio, a los ~1,7 s (la biblioteca y el estilo ya se precargaron en reposo, solo con 4G y sin ahorro de datos); segunda visita con la caché caliente, ~1,2 s frente a ~0,7 s. Inicio no descarga nada del mapa por adelantado salvo que el navegador confirme wifi o cable y no haya ahorro de datos (navigator.connection.type); con datos móviles, o en un navegador que no lo dice, la descarga empieza al tocar «Mapa» o «Ver el mapa» (AdelantarMapa), así que la portada se queda en ~230 KB. El LCP formal de /mapa (0,6 s) no cuenta: un lienzo WebGL no es candidato a LCP. Por eso, con conexión lenta (2G/3G o ahorro de datos) se abre el mapa ligero de Leaflet con un aviso y un botón «Abrir mapa completo».
- El servidor de OpenFreeMap ve la zona que se mira y la dirección IP de quien mira, y no ofrece garantía de servicio; los textos de privacidad lo dicen. Sus registros de acceso no guardan la IP, pero los de error pueden guardarla hasta 7 días (30 en un incidente): no se afirma que «no guarda tu IP».
- Los avisos dibujados en el lienzo no son elementos del teclado: la lista de avisos bajo el mapa sigue siendo la vía accesible a cada aviso y a su detalle.
- Hay dos mapas que mantener mientras Leaflet siga de respaldo; ambos reciben las mismas propiedades (src/components/mapa/tipos.ts).
- Los colores de las capas del mapa los lee MapLibre como valores, no como variables CSS: salen de src/lib/estilos/fijos.ts y del estilo activo.
- Dependencia nueva: maplibre-gl. Su paquete trae el worker (~470 KB sin comprimir) como archivo estático del build.

**Costo de revertir.** Bajo: la pantalla Mapa puede volver a usar solo MapaLeaflet; se quitan maplibre-gl, src/components/mapa/mapcn, src/lib/mapa y la variable NEXT_PUBLIC_MAPA_BASE.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/components/mapa/MapaMapLibre.tsx`, `src/components/mapa/mapcn/mapa.tsx`, `src/lib/mapa/estilo.ts`, `src/lib/mapa/paleta.ts`, `src/lib/mapa/recolorear.ts`, `src/lib/mapa/geojson.test.ts`, `src/components/mapa/mapa-maplibre.test.ts`, `scripts/mapa-origen.mjs`

> **Necesita decision humana:** Decidir si el mapa vectorial va a producción: en una primera visita directa con 4G lenta tarda casi el doble que Leaflet (5,3 s frente a 2,7 s), y en conexiones lentas ya se abre el mapa ligero; no entra en el estreno del 26 de diciembre; y confirmar que OpenFreeMap (sin garantía de servicio, atribución obligatoria) es el proveedor. El plan B (alojar teselas propias) no está construido.

---

## ADR-120

### Base UI para la hoja de detalle, el buscador de distritos y los avisos breves: se descarga solo al usarse

`2026-12-23` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** José pidió una biblioteca de interfaz que ayude con los mapas y la navegación. Tres piezas de la app lo necesitan y se hacían a mano o no existían: la hoja de detalle de un reporte (un diálogo propio sin foco atrapado, sin gesto de arrastre y con su propio manejo de Escape), un buscador de distritos para llevar el mapa a otra zona, y avisos breves que se anuncien a los lectores de pantalla («Estilo guardado en este teléfono»). Son piezas de accesibilidad difíciles de hacer bien a mano (foco, teclado, anuncio, gestos).

**Alternativas descartadas.**

- *Radix UI (Dialog, Popover, Toast) con vaul para la hoja* — Son varios paquetes de distintos mantenedores y vaul solo resuelve la hoja; Base UI cubre las tres piezas en un solo paquete con la misma API.
- *React Aria Components* — Es completo pero más grande y con un modelo de colecciones propio que esta app no necesita para tres piezas.
- *Seguir con piezas hechas a mano* — El buscador con teclado y lectores de pantalla y el gesto de arrastre de la hoja son justo lo que sale mal a mano; el costo de mantenerlas es mayor que una dependencia MIT.
- *Un geocodificador externo para buscar lugares* — Enviaría lo que la persona escribe a un tercero y puede cobrar por uso; el buscador usa la lista local de distritos de Lima y Callao.

**Decision.** Se añade @base-ui/react 1.10.0 (MIT; trae @floating-ui y utilidades propias) y se usa solo en tres sitios, sin reescribir lo que ya funciona: (1) la hoja de detalle de un reporte es un Drawer (src/components/reportes/HojaDetalle.tsx): arrastrar hacia abajo la cierra, atrapa el foco, Escape cierra y el fondo no se desplaza; el contenido es el de siempre, salvo que los botones de aviso a Serenazgo, Policía y Ambulancia ya no existen (ADR-116) y los números del registro van plegados en «Datos del registro»; (2) el buscador de distritos es un Combobox (src/components/mapa/BuscarDistrito.tsx) sobre la lista local de src/lib/zonas.ts, con etiqueta accesible, sin ninguna petición de red; al elegir un distrito el mapa vuela hasta su centro; (3) los avisos breves son un Toast (src/components/ui/AvisosBreves.tsx), montado solo en Cuenta. No se agregan pestañas ni se cambia la navegación principal. La hoja y el buscador se cargan con import dinámico: /mapa pesa 7 kB propios (antes 35 kB) y la portada no cambia.

**Consecuencias.**

- Dependencia nueva: @base-ui/react (MIT). Su código solo viaja al abrir un reporte, al escribir en el buscador o al entrar a Cuenta.
- La hoja de detalle ya no tiene su propio manejo de Escape ni de foco: los hace la biblioteca (probado en Chrome: abre, se arrastra hacia abajo y cierra, Escape cierra, el cuerpo queda sin desplazamiento).
- El buscador solo encuentra distritos de la lista local; una calle o un comercio no se encuentran. Es a propósito: nada de lo que se escribe sale del teléfono.
- Base UI está en versión 1.x pero es joven; si un cambio mayor la rompe, las tres piezas se pueden volver a hacer a mano sin tocar el resto.

**Costo de revertir.** Bajo: tres archivos; se vuelve al diálogo anterior de la hoja, se quita el buscador y los avisos breves y se desinstala @base-ui/react.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/components/reportes/HojaDetalle.tsx`, `src/components/mapa/BuscarDistrito.tsx`, `src/components/ui/AvisosBreves.tsx`, `src/components/baseui.test.ts`, `src/lib/zonas.ts`

> **Necesita decision humana:** Confirmar la dependencia nueva (@base-ui/react, MIT). Probado en Chrome de escritorio con emulación móvil; falta probar el gesto de arrastre y el buscador con un lector de pantalla y en un teléfono real.

---

## ADR-121

### Editor de estilos propios: se guardan solo en el teléfono, pasan el mismo validador y la paleta del mapa, y no hay galería

`2026-12-23` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** José aceptó una galería gratuita de estilos y que más adelante los aficionados puedan crear y compartir los suyos. Antes de compartir nada hace falta que una persona pueda crear su propio estilo sin romper la app: que todo se lea, también en el mapa, y que ni el nombre ni el contenido puedan hacerse pasar por una autoridad ni llevar enlaces o teléfonos.

**Alternativas descartadas.**

- *Dejar elegir cualquier color sin validar* — Un estilo con texto del mismo color que el fondo deja la app inservible, y los botones de emergencia dependen de que el resto se lea.
- *Subir y compartir estilos desde ya* — Exige servidor, revisión previa, canal de reporte y bloqueo de autores, y una decisión de cobros que nadie ha tomado; ver cómo encajaría más abajo.
- *Un editor con CSS libre* — Rompe la regla del ADR-118: un estilo es solo datos; el CSS ajeno obligaría a mantener unsafe-inline.

**Decision.** Cuenta → Estilos incluye un editor (src/components/cuenta/EditorEstilo.tsx). La vista inicial tiene tres decisiones: claro u oscuro, color principal y bordes; el resto (marca, fondo de la marca, texto sobre la marca) se calcula solo y siempre cumple (src/lib/estilos/sencillo.ts: si el color elegido no deja leer algo, se acerca al blanco o al negro lo mínimo y se dice «lo ajustamos un poco»). Los 13 colores, el mapa de fondo y el contraste están en «Ajustes avanzados». Mientras se edita se ve una vista previa real; si algo no se lee, se dice sin números («Las calles no se verían bien con estos colores») y los números («da 1.5 y hace falta 4.5») solo aparecen en Ajustes avanzados, junto al color más cercano que sí se lee; «Guardar» queda apagado mientras haya un problema. Validan lo mismo que a los cinco incluidos (validarEstilo, ADR-118) y además la paleta del mapa (fallosDePaletaMapa, ADR-119): si el usuario cambia colores, los nombres de las calles, las calles principales y los colores de las categorías sobre suelo, agua y parque tienen que leerse. El nombre no admite enlaces, teléfonos, símbolos ni palabras de autoridad (policía, serenazgo, municipalidad…). Los botones de emergencia, los colores de las categorías y los textos legales siguen siendo del sistema y no se editan. Hasta 5 estilos propios, guardados en localStorage (vecino-seguro:estilos-propios:v1); al cargarlos se revalidan y lo que no pase se descarta. «Borrar mis datos» los borra. No hay galería ni subida ni intercambio: no se construyen. Cómo encajaría compartir: el estilo ya es un JSON con autor, versión y licencia (ADR-118), así que un estilo compartido sería el mismo archivo; pasaría este mismo validador en el servidor y en el cliente, y antes de ofrecerse a otras personas necesitaría revisión previa, un canal de reporte, bloqueo de autores y un acuerdo de licencia. Las condiciones de venta, si algún día las hay, serían otra decisión.

**Consecuencias.**

- Un estilo propio no puede dejar la app ni el mapa ilegibles: lo comprueban el validador y la paleta del mapa, con pruebas (src/lib/estilos/propios.test.ts).
- Lo que alguien edite a mano en el almacenamiento del navegador se revalida al cargar; lo que no pase no se usa.
- El color «más cercano» se busca acercando el color al blanco o al negro; si el problema es de otro color, la sugerencia aparece en ese otro.
- El máximo de 5 evita llenar el almacenamiento del teléfono.
- Un estilo propio no sale del teléfono: si la persona cambia de teléfono, lo pierde.

**Costo de revertir.** Bajo: se quita el editor y el módulo propios.ts; los cinco estilos incluidos no cambian.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/components/cuenta/EditorEstilo.tsx`, `src/lib/estilos/propios.ts`, `src/lib/estilos/propios.test.ts`, `src/components/cuenta/editor-estilo.test.ts`, `src/components/proveedores/EstiloProvider.tsx`

> **Necesita decision humana:** Confirmar el límite de 5 estilos y que la galería de terceros queda sin construir. El editor se probó en Chrome (romper un color, aceptar la sugerencia, guardar, recargar, borrar); falta probar con un lector de pantalla y en un teléfono real.

---

## ADR-122

### Movimiento de la interfaz solo con CSS: pocas duraciones con nombre, sin librería, y apagado si el vecino pidió menos movimiento

`2026-12-24` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Cada pantalla tenía sus propias duraciones (150 ms de Tailwind, 0,22 s, 0,24 s, 0,28 s) y curvas, los interruptores no se comportaban igual y el resultado de un reporte entraba deslizando también los botones 105, 116 y 106. Se quiere una respuesta visual pareja al tocar, sin hacer más pesada la app en un Android modesto con 4G lenta y sin molestar a quien pidió menos movimiento en su teléfono.

**Alternativas descartadas.**

- *Motion (antes Framer Motion), completo o con LazyMotion* — Según su documentación suma unos 33 kB, o unos 5 kB al inicio y de 24 a 38 kB diferidos, para efectos que CSS ya cubre. Se reconsidera si hace falta reordenar listas o animar un elemento entre pantallas.
- *View Transitions entre pantallas* — En Next 15.5 el componente de React solo existe con experimental.viewTransition, que pasa toda la app al canal experimental de React; a mano, con las rutas, es frágil.
- *Dejar que cada componente elija su duración* — Es lo que había: valores distintos para lo mismo y ningún sitio donde apagarlos todos.

**Decision.** Las duraciones y curvas viven en src/app/globals.css: --dur-rapida 120 ms (botones, chips, pestaña activa, desplegables), --dur-media 200 ms (interruptores y alertas que aparecen), --dur-hoja 280 ms (hoja de detalle y su fondo), --curva y --curva-hoja. La utilidad transition de Tailwind toma por defecto la duración rápida y esa curva, así que los componentes no repiten números. Dos valores quedan escritos en su regla porque se usan una vez: 180 ms para el paso nuevo de Reportar y 250 ms para los avisos breves. Con prefers-reduced-motion las tres duraciones valen 0 ms, los fundidos no existen y los iconos no laten. Llamar al 105, 116 o 106, publicar un reporte y reintentar su envío llevan la clase accion-inmediata: solo cambia el brillo, sin transición, sin escala y sin fundido de entrada; el fundido del paso nuevo se salta el bloque que las contiene. Reglas: solo se mueve con transform y opacity, y ninguna acción espera a que termine una animación.

**Consecuencias.**

- No hay dependencia nueva ni JavaScript de animación; el costo es CSS.
- Un componente nuevo que use transition queda con la duración y la curva de la app y se apaga solo con movimiento reducido; si escribe su propia duración, no.
- El primer paso de Reportar aparece sin fundido, también al volver a él: lleva los números de emergencia arriba y es lo primero que se pinta.
- Con movimiento reducido el cambio de color también es inmediato, no solo el desplazamiento.
- La hoja de detalle se monta ya abierta y se desmonta al cerrarla: aparece y desaparece de golpe, y --dur-hoja solo se nota al soltar un arrastre a medias. Para que se deslice al abrir y cerrar habría que cambiar su ciclo de montaje.
- El fundido del paso usa :has(); un navegador que no lo entienda descarta la regla y muestra el paso sin fundido.

**Costo de revertir.** Bajo: se quitan los tokens y las clases accion-inmediata, paso-entra y desplegado de globals.css y de los componentes que las usan.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/app/globals.css`, `src/components/movimiento-y-peligro.test.ts`, `src/components/emergencia/LlamarEmergencia.tsx`, `src/components/reportar/FlujoReporte.tsx`

> **Necesita decision humana:** Las duraciones son criterio de diseño: confirmarlas en un teléfono real de gama baja, con y sin «Reducir movimiento».

---

## ADR-123

### Controles compartidos: chips, interruptor y campos con elementos nativos; el diálogo, con Base UI para descargarse al usarse

`2026-12-24` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Los filtros del mapa, la intensidad de un sismo, los interruptores y los formularios se hacían a mano en cada pantalla, con aspecto y teclado distintos; el interruptor de Círculo no tenía nombre para lectores de pantalla. ADR-120 limitó Base UI a tres piezas que se descargan al usarse, y estas se ven apenas se abre la pantalla.

**Alternativas descartadas.**

- *ToggleGroup y Switch de Base UI, cargados con la pantalla* — Medido con next build: la primera carga subía a 167 kB en /mapa, 165 en /circulo y 193 en /cuenta, desde 152, 152 y 187. Es mucho para dos controles que el navegador ya resuelve, y ADR-120 reservó Base UI para lo que se descarga al usarse. El informe de diseño estimaba unos 5 kB porque los medía sobre las piezas que se descargan después.
- *Descargar los chips y el interruptor al usarse* — Se ven al abrir la pantalla: aparecerían tarde y moverían lo que hay debajo.
- *Field, Input y Select de Base UI para los formularios* — Suman peso y la lista nativa abre el selector del propio teléfono.

**Decision.** Hay un componente por control en src/components/ui. GrupoChips es un grupo de botones con aria-pressed: una sola opción, cada una se alcanza con Tab y tocar la activa no la quita salvo que la pantalla diga qué hacer. Interruptor es un botón con role=switch: toda la fila se toca y el texto es su nombre. Campo es un input, select o textarea con etiqueta, ayuda y error conectados. Dialogo (informar o confirmar) es la cuarta pieza con Base UI, después de las tres de ADR-120; la pantalla que lo necesite lo carga con bajoDemanda. La hoja de detalle se desliza al abrir y al cerrar; el foco vuelve al último aviso abierto y, si ese aviso se borró, al contenido de la página.

**Consecuencias.**

- La primera carga queda en 153 kB en /mapa, 156 en /circulo y 189 en /cuenta (salida de next build).
- Los chips no se recorren con flechas: con teclado se pasa por cada uno con Tab.
- Un control nuevo de estos tipos sale de src/components/ui; no se hace otro a mano en la pantalla. src/components/baseui.test.ts falla si Base UI aparece en otra pieza o si una pantalla importa Dialogo de forma directa.
- Dialogo todavía no lo usa ninguna pantalla, así que no suma peso.

**Costo de revertir.** Bajo: GrupoChips e Interruptor se pueden reescribir por dentro sin tocar las pantallas.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/components/ui/GrupoChips.tsx`, `src/components/ui/Interruptor.tsx`, `src/components/ui/Campo.tsx`, `src/components/ui/Dialogo.tsx`, `src/components/reportes/HojaDetalle.tsx`, `src/components/reportes/foco-al-cerrar.ts`, `src/components/ui/controles.test.ts`, `src/components/baseui.test.ts`

> **Necesita decision humana:** Confirmar que los controles que se ven al abrir la pantalla vayan con elementos nativos y que Base UI quede solo para lo que se descarga al usarse. Probado en Chrome de escritorio a 360 px, con letra al 100 % y al 200 %; falta un teléfono real y un lector de pantalla.

---

## ADR-124

### El backend de Ensayo corre en Vercel, dentro del mismo proyecto de Next.js; Cloud Run queda para producción

`2026-12-24` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** El ADR-105 lleva el backend a un contenedor en Cloud Run, que necesita facturación y todavía no existe. Sin backend, staging solo puede probarse en modo simulado: cada teléfono ve lo suyo, y el Círculo y los sismos del IGP no responden. José aprobó el 2026-12-24 que el entorno de Ensayo use Vercel con una base Postgres de Neon. La API ya son funciones Request a Response (Hono, ADR-106), así que la misma app puede correr dentro de una ruta de Next.js sin copiar reglas.

**Alternativas descartadas.**

- *Esperar a Cloud Run para tener Ensayo* — Depende de la facturación de Google Cloud, y mientras tanto nadie puede probar la red compartida entre dos teléfonos.
- *Un segundo proyecto de Vercel solo para la API, con BACKEND_URL* — Son dos despliegues, dos juegos de variables y un AUTH_SECRET que mantener iguales, para un entorno que es temporal.
- *Llevar también producción a Vercel* — El ADR-105 eligió Cloud Run con Cloud SQL para los datos reales. Cambiar eso es otra decisión y no hace falta para ensayar.
- *Reescribir las rutas como manejadores de Next.js* — Duplicaría la capa HTTP: dos versiones de los límites, los errores y la sesión que podrían divergir.

**Decision.** Matiza el ADR-105 solo para staging. src/app/api/[...ruta]/route.ts (runtime nodejs) entrega cada petición a la app de backend/ por medio de backend/src/serverless.ts, que crea la configuración, el repositorio y la app una sola vez, en la primera petición. Si falta configuración responde 503 genérico y el motivo queda en el log, sin valores. Doble cierre: la ruta solo atiende con BACKEND_EN_VERCEL=1 y si VERCEL_ENV es preview o development; sin VERCEL_ENV, solo en desarrollo fuera de Vercel. Cerrada responde 404 y no carga el código del backend. Con BACKEND_URL manda el reenvío de next.config.ts, que Next revisa antes que las rutas dinámicas, y la ruta además se cierra. /api/auth sigue en Auth.js. Base de datos: la función usa la dirección agrupada de Neon (PgBouncer en modo transacción) con un pool de 4 conexiones por instancia, 10 s de espera máxima y 5 s de inactividad, registrado con attachDatabasePool; migrar y sembrar usan la dirección directa y rechazan la agrupada. El contenedor conserva sus valores. SESION_DEMO=1 se rechaza también cuando existe VERCEL. Dependencias nuevas en el package.json raíz: hono, pg y @auth/core en las mismas versiones que backend/package.json (una prueba lo compara), @types/pg de desarrollo y @vercel/functions, que solo aporta attachDatabasePool. La región gru1 se fija en el panel de Vercel.

**Consecuencias.**

- Ensayo comparte reportes entre teléfonos sin esperar a Google Cloud.
- Las reglas, los límites y los errores son los mismos en Ensayo y en el contenedor: es la misma app.
- Las versiones de hono, pg y @auth/core se suben a la vez en los dos package.json; si no, falla una prueba.
- El build de Vercel compila el código de backend/ que usa la ruta. Nada del backend llega al navegador y las pantallas pesan lo mismo; solo Arquitectura crece, por el texto de este ADR.
- Con las variables en el ámbito Preview sin limitar la rama, cada PR hablaría con la base de Ensayo: hay que limitarlas a la rama staging.
- Las respuestas de la API en Vercel salen con la CSP de las páginas (next.config.ts) y no con la suya, más estricta: son JSON y no se ejecutan.
- El límite por IP confía en x-forwarded-for, que Vercel sobrescribe. Si se pone un proxy delante, contaría la IP del proxy.

**Costo de revertir.** Bajo: basta quitar BACKEND_EN_VERCEL. Para retirarlo del todo se borran la ruta, serverless.ts y cinco dependencias; el contenedor no depende de nada de esto.

**Sirve a.** Implementacion tecnica

**Evidencia en el codigo.** `backend/src/serverless.ts`, `backend/src/serverless.test.ts`, `src/app/api/[...ruta]/route.ts`, `src/lib/backend-en-vercel.test.ts`, `scripts/reglas-env.mjs`, `docs/DESPLIEGUE.md`

> **Necesita decision humana:** Falta la validación de Alexis: matiza el ADR-105, solo para staging. Falta comprobar en el despliegue real la base de Neon, la región y que Vercel sobrescribe x-forwarded-for.

---

## ADR-125

### Un verde fijo para «hecho», aparte del color de marca

`2026-12-24` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** La app usaba el color de marca tanto para elegir y actuar como para decir que algo salió bien. Funcionaba porque la marca de Noche es verde; en Asfalto es ámbar y en Alto contraste, amarillo, los colores con que la app advierte: un reporte publicado se veía como un aviso. ADR-118 enumera lo que ningún estilo puede cambiar, y «hecho» no estaba.

**Alternativas descartadas.**

- *Seguir usando la marca para «hecho»* — El significado cambia con el estilo: en Asfalto «Listo» y «Simulado» llevan casi el mismo ámbar.
- *Añadir éxito como color 14 del formato de estilo* — Cambia el formato que ya está guardado en los teléfonos, obliga a elegir un color más en el editor y deja que un estilo pinte lo hecho de rojo.
- *Usar el verde del núcleo (#1b7f66) en el esquema claro* — Da 4.46 sobre el fondo de Día, menos de 4.5; #166854 da 6.07.

**Decision.** El sistema fija el color de «hecho» según el esquema, junto a los de emergencia y categoría en src/lib/estilos/fijos.ts: #34d399 en oscuro y #166854 en claro (--color-exito), y el del icono que va encima (--color-sobre-exito), #0a0c0f y #ffffff. Lo usan los avisos y etiquetas de algo terminado, la cabecera del resultado, las etapas completadas, las confirmaciones de vecinos, «Red de vecinos», la ubicación fiable, un contacto que comparte y lo ya construido en Arquitectura. La marca queda para la acción principal, lo elegido y el foco. Lo hecho lleva siempre un icono o un texto: el color nunca va solo. Amplía la lista de valores fijos de ADR-118; no cambia el formato ni los 13 colores de un estilo.

**Consecuencias.**

- Los cinco estilos pasan 4.5:1 (7:1 Alto contraste) sobre los tres fondos y sobre los tintes de 10 % y 12 %; validar.test.ts lo fija.
- Un tinte de 20 % sobre la superficie alta no llega en Día (4.26), Barrio (4.17) ni Alto contraste (6.46): no se usa, y no hay que usarlo.
- En Noche el verde de «hecho» y el de la marca se parecen: ahí los distinguen el icono y el texto.
- El validador de estilos propios no revisa el verde, igual que no revisa los colores de categoría: un estilo propio con fondos muy distintos a los de fábrica puede dejarlo con menos contraste.

**Costo de revertir.** Bajo: devolver las clases exito a marca y quitar dos variables.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/estilos/fijos.ts`, `src/lib/estilos/variables.ts`, `src/lib/estilos/validar.test.ts`, `src/app/globals.css`, `src/components/exito.test.ts`

> **Necesita decision humana:** Confirmar que lo hecho sea verde en los cinco estilos aunque la marca sea otra, y si el editor debe rechazar un estilo propio en el que ese verde no se lea.

---

## ADR-126

### Asfalto pasa a ser el estilo de fábrica y la marca pasa de verde menta a ámbar

`2026-12-24` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** El núcleo del Design System define la marca en ámbar sobre azul marino, y los iconos PNG de la app ya son así. La app, en cambio, abre en Noche: negro con verde menta, con los iconos SVG y la imagen para compartir en verde. ADR-118 fijó Noche como estilo por defecto y dijo que el logo no cambia con el estilo, pero dentro de la app el escudo tomaba el color de marca de cada uno.

**Alternativas descartadas.**

- *Dejar Noche de fábrica y cambiarle solo el acento a ámbar* — El fondo de la app seguiría sin ser el azul marino del núcleo ni el de los iconos.
- *Hacer que Noche sea igual al núcleo* — Quedaría idéntica a Asfalto y quien prefiere el fondo negro lo perdería.
- *Guardar una marca para distinguir a quien tocó Noche a propósito* — Noche venía marcada y tocarla no guardaba nada: lo ya ocurrido no se puede reconstruir, y volver a elegirla es un toque.

**Decision.** El estilo que se usa sin nada guardado, o si lo guardado no vale, es Asfalto (ID_ESTILO_POR_DEFECTO y @theme de globals.css). Noche conserva su fondo negro y pasa a ámbar (#f0a73a); Día, la cara clara, pasa a un ámbar oscuro (#884e09); Asfalto ajusta ocho tonos al núcleo. Alto contraste y Barrio no cambian. El logo usa siempre ámbar #f0a73a sobre azul marino #0f1729, en los iconos SVG y dentro de la app (--color-logo y --color-logo-fondo), sin tocar ningún dibujo. El color de la barra del navegador, el manifiesto, la app de Android, la imagen para compartir y la pantalla de error del layout usan los colores de Asfalto. Cambia de ADR-118 el estilo por defecto y los tonos de esos tres estilos; el formato, el validador y los valores fijos de emergencia, categoría y éxito siguen igual.

**Consecuencias.**

- Quien nunca cambió de estilo ve Asfalto. También quien tocó Noche sin haber cambiado antes de estilo: como ya venía marcada, no quedó nada guardado, y para recuperar el fondo negro tiene que elegirla en Cuenta → Estilos.
- Quien tiene guardado Noche, Día o Asfalto conserva su elección con los colores nuevos; los anteriores se ven como mucho en la primera carga. Los estilos propios no cambian.
- Los cinco estilos pasan los 31 pares y la revisión del mapa. El par más bajo queda más justo: 4.50 en Día (antes 4.57) y 4.54 en Asfalto (antes 4.90).
- El ámbar de marca queda cerca del de Infraestructura (diferencia CIEDE2000 de 7.3 en Asfalto y Noche, 3.7 en Día) y del de aviso (8.8, 4.2 y 0: en Día son el mismo color). Hoy los puntos del mapa solo se distinguen por su color, y el filtro activo de Infraestructura va relleno como un botón.
- Las áreas verdes del mapa se tiñen con la marca: en Noche y Día pasan de verdosas a pardas.
- Lo que ADR-125 decía de Noche, que el verde de «hecho» y el de la marca se parecen, deja de ocurrir en los estilos incluidos.
- Los teléfonos con la app instalada y los enlaces ya compartidos pueden mostrar el icono o la imagen anterior un tiempo.

**Costo de revertir.** Bajo: devolver los valores de estilos.json y @theme y el id por defecto; las selecciones guardadas se ponen al día solas.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/data/estilos.json`, `src/app/globals.css`, `src/lib/estilos/tipos.ts`, `src/lib/estilos/validar.test.ts`, `src/lib/mapa/paleta.test.ts`, `src/app/icon.svg`

> **Necesita decision humana:** Confirmar Asfalto como estilo de fábrica y ver en pantalla Noche y Día en ámbar, los parques del mapa en pardo y el parecido entre la marca, los avisos e Infraestructura. Confirmar también que quien tocó Noche sin cambiar antes de estilo pase a Asfalto.

---

## ADR-127

### Si falla una navegación, el service worker muestra una página propia con el 105, el 116 y el 106

`2026-12-24` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Next descarta a los 5 minutos las pantallas que adelantó y, si el pedido de la siguiente falla, navega por completo. Sin red eso lleva a la página de error del navegador: se pierden la app y los tres números de emergencia (V2-048). Pasa igual al recargar o al abrir la app sin conexión. public/sw.js solo mostraba notificaciones (ADR-112) y se instalaba al pedirlas.

**Alternativas descartadas.**

- *No navegar cuando el navegador dice que no hay red* — No cubre recargar ni abrir la app, ni una red que figura conectada y no responde, que es lo habitual en una zona saturada.
- *Guardar también las pantallas para que la app funcione sin red* — Puede mostrar avisos o datos de la cuenta de otro momento o de otra persona, y mezclar versiones de la app después de publicar.
- *Alargar el tiempo que Next conserva lo adelantado (staleTimes)* — Es experimental, solo retrasa el fallo y no cubre recargar ni abrir la app.
- *Una librería de service worker* — Una dependencia nueva para unas 40 líneas.

**Decision.** Amplía el ADR-112. public/sw.js se instala al abrir la app en producción (RegistroSinConexion) y atiende solo las navegaciones GET del propio sitio que no van a /api: pide siempre a la red y, solo si ese pedido falla, entrega public/sin-conexion.html. Es lo único que guarda: una página estática sin datos ni recursos aparte, que sirve sin JavaScript, con los tres números en enlaces tel:, «Reintentar» e «Ir al inicio». «Reintentar» recarga para conservar lo que va tras «#», donde viaja la invitación al Círculo. El nombre de la caché lleva la huella de la página; al cambiarla cambia sw.js, el teléfono instala la versión nueva y borra la caché anterior. Para apagarlo se pone SIN_CONEXION en false en sw.js y se publica.

**Consecuencias.**

- Al recargar, abrir la app o cambiar de pantalla sin red se ven el 105, el 116 y el 106 en vez del error del navegador.
- Hace falta haber abierto la app una vez con red. La primera visita sin conexión sigue mostrando el error del navegador.
- Un error que sí responde el servidor (500, 404) no pasa por aquí: lo muestra la app. Una red muy lenta espera lo mismo que antes; la página sale cuando el pedido falla.
- El service worker queda delante de todas las navegaciones. Un fallo suyo afectaría a toda la app, y por eso existe el interruptor.
- Apagarlo no es inmediato: cada teléfono lo aplica en su siguiente visita con red.
- La página no sigue el estilo elegido por la persona: lleva los colores del de fábrica, y una prueba falla si se separan.

**Costo de revertir.** Bajo: SIN_CONEXION en false y publicar. No se debe borrar sw.js, porque los teléfonos que ya lo tienen seguirían con el anterior.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `public/sw.js`, `public/sin-conexion.html`, `src/components/emergencia/RegistroSinConexion.tsx`, `src/lib/sin-conexion.test.ts`, `docs/DESPLIEGUE.md`

> **Necesita decision humana:** Probar en un Android y un iPhone reales: abrir la app con red, activar el modo avión, tocar una pestaña, llamar desde la página y volver con «Reintentar». Confirmar también que entrar con Google sigue igual.

---

## ADR-128

### Las categorías se reconocen por su icono, y el ámbar relleno queda para actuar

`2026-12-24` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Con la marca en ámbar (ADR-126), el acento, los avisos e Infraestructura quedan muy cerca: en Día la marca y el aviso son el mismo color. En el mapa los puntos solo se distinguían por el color, el filtro de una categoría se rellenaba con el suyo y parecía un botón, y «Simulado» y «Solo en tu teléfono» iban en ámbar sin advertir de nada. Los colores de categoría y de emergencia son fijos (ADR-118), así que cambiar tonos no lo resuelve.

**Alternativas descartadas.**

- *Cambiar el color fijo de Infraestructura* — Las categorías ya se reconocen por su color y otro tono chocaría con otra; además no ayuda a quien no distingue los colores.
- *Dibujar el icono en una capa aparte, encima del círculo* — Los avisos de una misma cuadra se tapan entre sí: el icono del punto de abajo saldría encima del de arriba, con la categoría equivocada.
- *Pintar los iconos con <canvas> y leer los píxeles* — Algunos navegadores alteran esa lectura para que no identifique al teléfono, y el punto del aviso podría salir roto.

**Decision.** Cada punto del mapa es una sola imagen: el disco del color fijo de su categoría, el contorno del estilo y el icono de la categoría dentro. La calcula src/lib/mapa/marcas.ts sin usar <canvas>, y el mapa ligero usa el mismo dibujo en SVG. En los filtros la categoría lleva siempre su icono; elegida, va con tinte sobre superficie opaca y borde de su color, nunca rellena. Los contactos del Círculo y su radio usan el color del texto, y el de alerta si tienen un aviso cerca. «Simulado» y «Solo en tu teléfono» van en gris: siguen siempre a la vista (ADR-007), pero informan, no advierten. Los colores fijos de ADR-118 no cambian.

**Consecuencias.**

- El punto crece de 15 a 22 px de diámetro para que el icono se lea; el seleccionado es 1,36 veces mayor (antes 1,47). El área de toque queda en 44 px.
- Los filtros miden unos 22 px más cada uno: a 360 px, «Infraestructura» se ve cortado hasta deslizar la tira, que antes solo ocultaba «Sentido».
- Los tres dibujos están escritos dos veces, en Icono.tsx y en marcas.ts con líneas rectas: si cambia el icono de una categoría hay que cambiar los dos.
- En el mapa ligero los círculos de contacto y de precisión siguen ahora al estilo elegido: su clase no llegaba al círculo y mandaba un color de respaldo.
- Otros textos en ámbar que sí advierten (el IGP no responde, borrador en revisión, ubicación imprecisa) no cambian; en Día comparten color con la marca y los distingue el texto.

**Costo de revertir.** Bajo: volver a la capa de círculos y a las clases anteriores.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/mapa/marcas.ts`, `src/lib/mapa/marcas.test.ts`, `src/components/mapa/mapcn/mapa.tsx`, `src/components/mapa/MapaLeaflet.tsx`, `src/components/ui/GrupoChips.tsx`, `src/components/ui/Etiqueta.tsx`

> **Necesita decision humana:** Confirmar en pantalla el tamaño de los puntos con icono y que «Simulado» en gris siga notándose lo suficiente.

---

## ADR-129

### La app usa el logotipo del núcleo de marca, el Hexágono Farola, y ajusta dos tonos de su paleta

`2026-12-24` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** El núcleo de marca pasó a su regla de logo 1.3.0: el Hexágono Farola, con ocho SVG, y prohíbe los escudos porque recuerdan a la Policía. La app mostraba un escudo en la portada, la landing, la barra lateral, la espera de acceso y los iconos, y la imagen para compartir dibujaba unas letras «VS» que no son la marca. José vio Ensayo el 2026-12-24 y pidió que la app siga el Design System, logo incluido, para que cuadre con las publicaciones. La app pública seguía en negro con verde menta y un escudo con visto; recibió la paleta oscura del núcleo y este logotipo el 2026-12-25 (PR 32), con dos tonos que Ensayo no tenía: el amarillo de Infraestructura y un borde visible en lo que se toca.

**Alternativas descartadas.**

- *Cambiar solo el color del escudo a ámbar* — Es lo que hizo ADR-126. El dibujo seguía siendo un escudo, que el núcleo prohíbe, y no coincide con las publicaciones.
- *Dibujar el hexágono como un icono más, con el color del estilo elegido* — El núcleo no permite redibujarlo, y tomaría los colores de cada estilo.
- *Usar los SVG del logotipo con el nombre* — El nombre va como texto en Archivo y no como trazos: cargado como imagen sale con otra letra. Además, el nombre ya está escrito al lado en todos los sitios.
- *Usar la versión de una tinta en Alto contraste* — No hace falta: el ámbar da 7.8:1 sobre el hexágono, y el borde 3.4:1 sobre el fondo negro.
- *Cambiar solo el valor del verde por ámbar* — El verde de marca también decía «hecho»: un aviso publicado se vería igual que un botón o una advertencia.
- *Usar el `aviso` del núcleo (#FBBF24) para la categoría Infraestructura* — Casi no se distingue del ámbar de marca en un punto de 14 px del mapa.
- *Agregar un color `borde-control` (#5872AA), como hizo la app pública* — Cada estilo, también los propios, tendría que traer un color más; `tenue` ya pasa 3:1 en todos.

**Decision.** Reemplaza lo que ADR-126 decía del logo. src/components/ui/SimboloMarca.tsx muestra el isotipo con los SVG del núcleo, copiados sin cambios en public/marca: simbolo-negativo sobre los estilos oscuros y simbolo-positivo sobre los claros, elegido en globals.css con data-esquema, antes de pintar. Mide 28 px o más, deja libre la mitad de su altura y lleva el nombre escrito al lado. icon.svg e icono.svg son simbolo-negativo con un cuadro #0f1729 de esquinas redondas detrás, porque sin fondo se pierde en una pestaña clara: el dibujo no cambia. favicon.ico, los PNG de 192 y 512, el de iPhone (apple-icon.png) y uno aparte para el recorte de Android (icono-maskable-512.png) salen del mismo SVG sobre #0f1729. La imagen para compartir usa el isotipo en lugar de «VS». El icono de escudo se quita de Icono.tsx. Una prueba compara los SVG de la app con los del núcleo; en los dos iconos, después de quitar ese cuadro. Colores: en Noche y Asfalto, Infraestructura usa #FDE047 en lugar de #FFC24D, que se parecía al ámbar de marca; Alto contraste conserva #FFC24D, porque ahí la marca es #FFE600 y se confundirían; en los claros sigue #7A4500. `borde` solo separa; todo botón, enlace con borde o tarjeta que se toca lleva `tenue`, con una regla en globals.css, y los bordes de estado van con su color entero, sin transparencia. El verde (`exito`) queda para lo hecho o confirmado (ADR-125).

**Consecuencias.**

- El logo no cambia con el estilo, tampoco con uno propio.
- Cambiar el logo es cambiar los SVG del núcleo, copiarlos y volver a generar los PNG y el favicon; si solo se hace una parte de los SVG, falla una prueba. De los PNG, una prueba mira solo que existan y midan lo que dice el manifest.
- En Asfalto, el borde del hexágono da 2.9:1 contra el fondo, algo menos de 3:1. Se deja así: es el dibujo oficial, lo que se reconoce es la V ámbar (7.8:1) y el nombre está escrito al lado.
- Los teléfonos con la app instalada pueden mostrar el icono anterior un tiempo.
- La app de Android toma el icono nuevo solo cuando esta versión esté en la dirección pública.
- Una prueba exige que en los tres estilos oscuros las categorías se distingan entre sí y del ámbar de marca, y otra que ningún control lleve un borde de color diluido.
- En Día, #7A4500 se parece al ámbar oscuro de marca. La categoría se reconoce por su icono y su nombre (ADR-128).

**Costo de revertir.** Bajo: volver a poner los archivos, el icono y los colores anteriores; no hay datos afectados.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `docs/design-system/marca/03-logo.md`, `public/marca/simbolo-negativo.svg`, `src/components/ui/SimboloMarca.tsx`, `src/components/ui/marca.test.ts`, `src/app/opengraph-image.tsx`, `src/app/globals.css`, `src/lib/estilos/fijos.ts`, `src/lib/estilos/validar.test.ts`, `src/components/ui/controles.test.ts`

> **Necesita decision humana:** José: mirar el logo en Ensayo, en un teléfono y con la app instalada. La regla de logo del núcleo sigue marcada como borrador. Kiara mantiene el Design System y tiene que enterarse de que su copia del repo se actualizó. El amarillo #FDE047 no está en el núcleo: falta decidir si se agrega allí.

---

## ADR-130

### Cuenta se ve en cuatro partes y el mapa se abre en el distrito elegido

`2026-12-24` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** QA midió Ensayo el 2026-12-24. Cuenta tenía diez secciones seguidas y los datos personales quedaban a 2.7 pantallas en un celular. El mapa abría encuadrando todos los avisos aunque la persona ya hubiera elegido su distrito en Inicio.

**Alternativas descartadas.**

- *Agregar pestañas a la barra (Estilos, Mis datos)* — Las seis pestañas son una regla de producto. Estas son partes de una sola pantalla.
- *Un índice con enlaces a cada sección* — Deja todo a un toque, pero la pantalla sigue igual de larga y mezclada.
- *Abrir el mapa en la ubicación de la persona cuando se conoce* — El distrito es algo que la persona eligió a propósito. Su ubicación sigue a un toque, en el botón redondo.

**Decision.** Cuenta muestra una parte a la vez con los mismos botones de los filtros: Cuenta, Estilos, Reportes y Datos. Las otras se ocultan sin desmontarse, para no perder un estilo a medio crear, y #datos en la dirección abre la suya. Si la persona eligió su distrito en Inicio, el mapa se abre en el centro de ese distrito, a zoom 13; si no, sigue el encuadre de siempre.

**Consecuencias.**

- Quien eligió un distrito lejos de donde está abre el mapa en ese distrito, no donde está.
- Los avisos fuera del distrito elegido no se ven al abrir el mapa: hay que alejarlo o mirar la lista, que sigue siendo de toda la red.
- Buscar texto con el navegador no encuentra lo que está en una parte oculta de Cuenta.

**Costo de revertir.** Bajo: quitar los contenedores de Cuenta y la vista inicial del mapa. No cambia datos guardados.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/components/cuenta/PanelCuenta.tsx`, `src/components/mapa/MapaReportes.tsx`, `src/lib/zona-elegida.ts`

> **Necesita decision humana:** José: confirmar que el mapa debe abrirse en el distrito elegido aunque la persona esté en otro sitio.

---

## ADR-131

### En pantalla ancha, el mapa y su lista van lado a lado

`2026-12-24` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** ADR-028 dejó el escritorio en una sola columna de 672 px y apuntó el panel a dos columnas para el mapa como siguiente paso. En un portátil el mapa ocupaba menos de la mitad del ancho, la lista empezaba fuera de la vista y el detalle se abría como una hoja de teléfono que tapaba el mapa del que hablaba (V2-057, B11).

**Alternativas descartadas.**

- *Seguir en una columna y solo ensancharla* — El mapa crece, pero la lista sigue debajo: hay que elegir entre mirar uno u otra.
- *La lista flotando encima del mapa* — Tapa avisos y choca con los filtros, el zoom y los créditos, que ya flotan ahí.
- *Dos pantallas distintas elegidas con JavaScript* — Duplica los estados de la pantalla y el servidor pintaría una y el navegador otra, el mismo motivo que ya dio ADR-028.
- *Mantener la hoja modal para el detalle* — Bloquea el mapa: para ver otro aviso habría que cerrar el primero.

**Decision.** Reemplaza la parte de ADR-028 que dejaba el mapa en una columna; la barra lateral y la columna de lectura de las demás pantallas siguen igual. Desde 1024 px el mapa ocupa la izquierda a todo el alto y no se desplaza. A la derecha, un panel de 22rem (28rem desde 1440 px) lleva el título, el buscador, la lista con su propio desplazamiento y, al elegir un aviso, su detalle encima de la lista. La disposición la resuelve el CSS; JavaScript solo decide si el detalle se abre en el panel o en la hoja. El panel no es modal: se cierra con Escape o «Volver a la lista» y el foco vuelve a lo que lo abrió. La pantalla que use todo el ancho se marca con data-pantalla-ancha y pone ella el pie legal. Por debajo de 1024 px no cambia nada.

**Consecuencias.**

- A 1024 px el mapa queda en 431 px de ancho, más angosto que antes, pero a todo el alto y con la lista a la vista; a 1440 px mide 751.
- El pie con las redes y los enlaces legales está dos veces en la página del mapa, y el CSS muestra solo uno.
- Con el zoom del navegador al 200 % en un portátil se vuelve a una columna: es el comportamiento esperado.
- Con menos de 480 px de alto la página se desplaza un poco para que el mapa siga siendo utilizable.

**Costo de revertir.** Bajo: quitar las clases lg: del mapa y del layout, y DetalleEnPanel.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/components/mapa/MapaReportes.tsx`, `src/components/mapa/useEscritorio.ts`, `src/components/mapa/escritorio.test.ts`, `src/components/reportes/HojaDetalleBajoDemanda.tsx`, `src/app/layout.tsx`

> **Necesita decision humana:** Mirar en un portátil si 22rem de panel a 1024 px deja suficiente mapa, y si se prefiere que el detalle tape la lista o que se abra en una tercera columna en monitores grandes.

---

## ADR-132

### Vercel le dice al backend la IP real, y el backend solo la cree con un secreto compartido

`2026-12-24` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** El límite por IP cuenta el primer valor de x-forwarded-for, que Vercel sobrescribe con la IP que se le conecta. El dominio de producción pasa por el proxy de Cloudflare (ADR-053), así que esa IP sería la de un nodo de Cloudflare y muchos vecinos compartirían un cupo. Además, quien llame directo a la URL pública de Cloud Run puede escribir cualquier x-forwarded-for y saltarse el límite. Ensayo no pasa por Cloudflare. No se ha comprobado con tráfico real.

**Alternativas descartadas.**

- *Pasar el dominio a «solo DNS» en Cloudflare* — No exige código, pero pierde la protección contra bots y la supervisión de scripts del ADR-053, y deja abierta la llamada directa a Cloud Run con una IP inventada.
- *Que el backend crea en CF-Connecting-IP si la IP que ve es de Cloudflare* — El backend no ve a Cloudflare sino a Vercel, y cualquiera que llame directo puede escribir las dos cabeceras.
- *Conservar la IP original con el proxy de confianza de Vercel* — Es una función de su plan Enterprise.
- *Quitar el límite por IP y dejar solo el de sesión* — Las lecturas no exigen sesión: quedarían sin ningún límite.
- *Creer en cualquier IP de Cloudflare, sin mirar el dominio* — Cualquiera con una cuenta de Cloudflare puede apuntarla a la dirección .vercel.app y mandar ahí la IP que quiera.
- *Contar cada dirección IPv6 por separado* — Una sola casa recibe al menos una red /64 completa: cambiando de dirección tendría cupos sin fin.

**Decision.** src/middleware.ts corre solo en /api (sin /api/auth). Si la IP que vio Vercel está en los rangos publicados por Cloudflare y se pidió un dominio propio (www.vecinoseguro.tech, o los de DOMINIO_CLOUDFLARE), toma CF-Connecting-IP; si no, la ignora. Reenvía la IP, con las IPv6 agrupadas por su red /64, en x-vecino-ip junto a PROXY_SECRET en x-vecino-proxy, y descarta lo que el cliente mande con esos nombres. El backend, si tiene PROXY_SECRET, solo cree en x-vecino-ip cuando el secreto coincide, comparado en tiempo constante; si no coincide, no cree en ninguna IP y esas llamadas comparten un cupo. Sin PROXY_SECRET todo se comporta como antes.

**Consecuencias.**

- Un secreto más, con el mismo valor en Vercel y en el backend, de 32 caracteres o más. Se pone primero en Vercel, se redespliega y después en el backend; al revés, todos los vecinos compartirían un cupo mientras tanto.
- Si los valores no coinciden, el backend lo registra una vez por instancia (proxy_no_verificado), sin IP ni secreto.
- Los rangos de Cloudflare están fijos en src/lib/ip-cliente.ts, leídos el 2026-12-24. Si Cloudflare agrega uno, quienes entren por él compartirán cupo hasta actualizarlos.
- Si cambia el dominio, o Ensayo pasa por Cloudflare, hay que poner DOMINIO_CLOUDFLARE; mientras tanto esos vecinos compartirían el cupo de su nodo.
- Quienes comparten una red /64 comparten cupo, como ya pasa con una IPv4 de una casa o de un operador.
- Cada llamada a /api ejecuta el middleware en Vercel, también con la variable vacía. Las páginas siguen estáticas.
- La IP sigue sin guardarse: a la tabla de cuotas solo llega su huella con secreto, y no aparece en los logs.

**Costo de revertir.** Bajo: quitar PROXY_SECRET del backend vuelve al comportamiento anterior sin tocar código.

**Sirve a.** Implementacion tecnica, Problema e impacto

**Evidencia en el codigo.** `src/middleware.ts`, `src/lib/ip-cliente.ts`, `src/lib/ip-cliente.test.ts`, `backend/src/http/proxy.ts`, `backend/src/ip-real.test.ts`, `src/lib/api/contrato.ts`

> **Necesita decision humana:** Decide cómo se trata la IP, que es dato personal, y agrega un secreto entre Vercel y el backend. Confirmar que se prefiere a la opción «solo DNS», y comprobar en el despliegue real que las IP que ve Vercel en el dominio propio son de Cloudflare.

---

## ADR-133

### Cloud Run llega a Cloud SQL por el socket /cloudsql, con un usuario que no administra Terraform

`2026-12-24` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** La revisión previa al día 26 (docs/DIA-26.md) encontró que infra/terraform creaba Cloud SQL en producción, pero el servicio y el job de migraciones no tenían cómo conectarse: ni montaje de Cloud SQL, ni roles/cloudsql.client, ni usuario. Además, sin edición explícita PostgreSQL 16 nace Enterprise Plus, que no admite db-g1-small, y el apply habría fallado. Terraform nunca se había validado.

**Alternativas descartadas.**

- *IP privada con VPC y conector o salida directa a la VPC* — Agrega red, reglas y costo (el conector cobra por hora) para una sola instancia; el socket de Cloud Run no necesita nada de eso.
- *Conector de Cloud SQL para Node dentro del backend* — Es una dependencia nueva y cambia cómo el código abre conexiones; el socket lo da Cloud Run sin tocar el código.
- *Crear el usuario con google_sql_user y la contraseña generada por Terraform* — La contraseña quedaría en texto plano en el estado de Terraform, que hoy vive en el equipo de quien aplica.
- *Autenticación IAM de base de datos, sin contraseña* — El socket que monta Cloud Run no hace el inicio de sesión IAM automático; exigiría el conector en el código.

**Decision.** El servicio y el job montan el socket de Cloud SQL en /cloudsql (volumen cloud_sql_instance) solo cuando crear_cloud_sql es true, y la cuenta vecino-api recibe roles/cloudsql.client. La instancia fija edition = ENTERPRISE y deja IP pública sin redes autorizadas, de modo que solo se entra por el conector (socket de Cloud Run o Cloud SQL Auth Proxy). El usuario de la base lo crea una persona con gcloud y DATABASE_URL queda postgresql://<usuario>:<clave>@/vecino?host=/cloudsql/<conexion>, cargada en Secret Manager. El webhook de la autoridad pasa a ser un secreto opcional (usar_webhook_autoridad, apagado): sin él el aviso sigue simulado. PROXY_SECRET (ADR-132) también es opcional (usar_proxy_secret, apagado): Terraform administra todas las variables del servicio, y una puesta a mano en Cloud Run desaparecería en el siguiente apply. La base vecino lleva prevent_destroy (la instancia ya tenía deletion_protection, la base no). El proveedor fija billing_project y user_project_override, que la documentación de google_billing_budget exige con credenciales de usuario para no recibir 403. El workflow de despliegue mueve el tráfico a la revisión nueva (--to-latest) y solo da por bueno /api/salud con la base conectada. Un job de CI corre terraform fmt -check, init -backend=false y validate, sin credenciales.

**Consecuencias.**

- pg y exigirConexionDirecta aceptan esa dirección (backend/src/db/conexion-directa.test.ts); migraciones y servidor no cambian.
- El usuario de la base queda fuera de Terraform: crearlo, rotar su clave o borrarlo es un paso manual documentado en docs/DIA-26.md.
- Cloud SQL conserva una IP pública, aunque sin redes autorizadas no acepta conexiones directas.
- Cada PR valida infra/terraform; un error de formato o de esquema del proveedor se ve antes del día del despliegue.
- Activar el webhook exige cargar una versión del secreto antes del apply, igual que con los otros dos.
- PROXY_SECRET se carga primero en Vercel (Production) y después en Secret Manager, antes del apply completo: si solo lo tiene el backend, ninguna petición trae el secreto y todas comparten un cupo.
- terraform destroy se detiene en el plan mientras exista la base; dar de baja producción es desvincular la facturación o borrar el proyecto a mano.
- Con user_project_override, Terraform cobra la cuota al propio proyecto: quien aplica necesita serviceusage.services.use en él (lo tiene el propietario).
- Una vuelta atrás con update-traffic --to-revisions ya no deja los despliegues siguientes sin tráfico, y la imagen de ejemplo de Google ya no pasa la comprobación de salud.

**Costo de revertir.** Bajo: nada de esto está aplicado en Google Cloud. Antes del primer apply se cambia el Terraform; después, otro apply.

**Sirve a.** Implementacion tecnica, Problema e impacto

**Evidencia en el codigo.** `infra/terraform/main.tf`, `infra/terraform/variables.tf`, `infra/terraform/outputs.tf`, `infra/terraform/versions.tf`, `.github/workflows/desplegar-backend.yml`, `backend/src/db/conexion-directa.test.ts`, `.github/workflows/ci.yml`, `docs/DIA-26.md`

> **Necesita decision humana:** Toca credenciales y la forma de entrar a la base de producción. Confirmar que el usuario se crea a mano con gcloud (y no en Terraform) y que el webhook de la autoridad queda apagado. Confirmar el orden de PROXY_SECRET: Vercel primero, Secret Manager después.

---

## ADR-134

### Con la app oculta, el Círculo solo sigue consultando si puede avisar de un reporte cerca de un contacto

`2026-12-24` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Los contactos del Círculo se leían cada 20 s y los sismos cada 2 min aunque la app estuviera oculta; los reportes ya se pausaban. Eso gasta batería, datos y servidor. Pero la notificación «Reporte cerca de…» sirve sobre todo cuando nadie está mirando la app, y con los reportes en pausa se comparaba contra una lista vieja.

**Alternativas descartadas.**

- *Pausar todo con la app oculta* — Apaga la notificación justo cuando más sirve. Es una función de cuidado y no se quita para ahorrar consultas.
- *Seguir igual con la app oculta, cada 20 s* — Consulta también cuando no hay de quién avisar o falta el permiso, y los navegadores frenan esos temporizadores a uno por minuto.
- *Notificaciones enviadas por el servidor (Web Push)* — Es lo único que avisaría con la app cerrada, pero el servidor no puede saber qué reporte está cerca: las posiciones le llegan cifradas. Pide un diseño propio.

**Decision.** Con la app oculta se pausan sismos, contactos y reportes, y al volver se consulta en el momento. Hay una excepción: si las notificaciones están permitidas y al menos un contacto comparte su ubicación por un vínculo cuyo plazo no venció, o tiene una invitación vigente que puede aceptar en cualquier momento, el Círculo lee contactos y reportes cada 60 s, y la notificación sale. Las dos condiciones se revisan en cada turno. Enviar la posición propia no se pausa por estar oculta, pero solo sale lo que el GPS leyó hace menos de un minuto (ADR-138). Está en src/lib/sondeo.ts.

**Consecuencias.**

- Un reporte cerca de un contacto puede tardar alrededor de un minuto en avisarse con la app oculta.
- Límite conocido: el sistema puede congelar o cerrar la página en segundo plano, sobre todo en iPhone y con ahorro de batería. Entonces no hay consultas ni notificación hasta volver a la app; el aviso no está asegurado.
- Quien tiene la app oculta sin permiso de notificaciones, o sin nadie que le comparta ni invitación vigente, no hace consultas de lectura.
- Con la app cerrada no llega ningún aviso, igual que antes.

**Costo de revertir.** Bajo: quitar la excepción o cambiar el intervalo en un archivo.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/lib/sondeo.ts`, `src/lib/sondeo.test.ts`, `src/components/proveedores/CirculoProvider.tsx`

> **Necesita decision humana:** José: confirmar los 60 s con la app oculta y que se acepta el límite: si el teléfono congela la página, el aviso no sale hasta volver a abrirla.

---

## ADR-138

### Con el GPS apagado, sin permiso o con la app oculta y sin lecturas, el Círculo deja de enviar el último punto

`2026-12-24` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** El teléfono conserva la última coordenada para el mapa y el Círculo la reenviaba cada 20 s con la hora del momento, también con el permiso quitado, el GPS en error o la app oculta sin lecturas nuevas. La familia veía «en línea» a la persona en un lugar donde quizá ya no estaba, y quien compartía leía que su ubicación se había enviado.

**Alternativas descartadas.**

- *Enviar el punto con la hora de su última lectura* — El GPS puede no dar lecturas nuevas mientras la persona está quieta: a los 15 minutos la familia la vería «Sin señal» aunque todo funcione.
- *No enviar nada con la app oculta* — Si el navegador sigue dando lecturas con la app oculta, el punto es verdadero: cortarlo le quita a la familia algo que sí funciona.
- *Cortar con el primer error* — Un tiempo agotado suelto es común dentro de una casa y se recupera solo: la pantalla alarmaría y dejaría de enviar a quien sí tiene señal.
- *Avisar a la familia de que el GPS está apagado* — Pide cambiar lo que viaja en el sobre y las dos pantallas. Hoy ve hace cuánto es el último punto y, a los 15 minutos, «Sin señal».

**Decision.** Sin permiso se deja de enviar en el momento, también si se restablece a «preguntar»; cuando vuelve, se sigue la ubicación otra vez. Con errores, se deja de enviar si pasa un minuto desde el primero sin ninguna lectura nueva. Con la app en pantalla, si el GPS lleva más de un minuto callado se pide una lectura suelta en cada turno de 20 s: a quien está quieto le llega, y con el GPS apagado falla y corre ese minuto. Con la app oculta solo sale lo leído hace menos de un minuto, y al volver se pide una lectura y se envía cuando llega. La lectura suelta no acepta una guardada ni abre la ventana del permiso. Al recuperarse se envía enseguida y la pantalla dice «Enviando…». Las reglas están en src/lib/circulo-publicador.ts y src/lib/seguidor-ubicacion.ts.

**Consecuencias.**

- La familia deja de ver «en línea» un punto viejo: ve hace cuánto es y a los 15 minutos «Sin señal». También a quien comparte con la app oculta en un teléfono que calla el GPS.
- Si el navegador sigue dando lecturas con la app oculta, la ubicación se sigue enviando. El texto que se acepta lo dice: si cambias de app, puede seguir viéndose un rato.
- Durante el primer minuto de errores, o de GPS callado, todavía puede salir el último punto con la hora actual.
- Límite conocido: qué navegadores callan el GPS con la app oculta, o no avisan al restablecer el permiso, solo se sabe probando en teléfonos.
- Mientras el GPS falla o calla, quien comparte gasta algo más de batería por las lecturas sueltas.

**Costo de revertir.** Bajo: una condición antes de enviar y una constante.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/lib/circulo-compartir.ts`, `src/lib/circulo-compartir.test.ts`, `src/lib/circulo-publicador.ts`, `src/lib/circulo-publicador.test.ts`, `src/lib/seguidor-ubicacion.ts`, `src/lib/seguidor-ubicacion.test.ts`, `src/components/proveedores/UbicacionProvider.tsx`, `src/components/proveedores/CirculoProvider.tsx`

> **Necesita decision humana:** José: confirmar el minuto de espera antes de dejar de enviar cuando el GPS solo da errores, y el mismo minuto para dar por vieja una lectura con la app oculta.

---

## ADR-139

### El Círculo se guarda por cuenta: quien entra después no comparte con los contactos de la persona anterior

`2026-12-24` · autor: **IA** · estado: **propuesta** · reversibilidad: **media**

**Contexto.** Los permisos para compartir la ubicación y los contactos se guardaban en el teléfono sin decir de qué cuenta eran, y cerrar sesión no los tocaba. Si otra persona entraba con su cuenta de Google, el teléfono enviaba su ubicación exacta a quienes había aceptado la anterior, sin que lo hubiera decidido, y le mostraba los nombres y teléfonos de esa familia.

**Alternativas descartadas.**

- *Borrar el Círculo al cerrar sesión* — Los contactos solo existen en el teléfono: quien sale y vuelve a entrar los perdería sin haberlo pedido.
- *Una sola lista con la cuenta anotada en cada permiso* — Cada escritura tendría que conservar lo de las demás cuentas, también con varias ventanas abiertas. Un olvido mezcla los datos, que es la falla que se corrige.
- *Pasar los contactos antiguos a la primera cuenta que entre, sin preguntar* — En un teléfono compartido, si otra persona entra primero, la dueña pierde los nombres y teléfonos de su familia, que no tienen otra copia.
- *Dar los permisos antiguos a la primera cuenta que entre* — No se sabe quién los aceptó. Si entra otra persona, se enviaría su ubicación sin su consentimiento.

**Decision.** Contactos, permisos y avisos ya vistos se guardan con la dirección seudónima derivada de la cuenta en la clave de `localStorage`; solo se lee lo de la cuenta que entró. Al cambiar de cuenta se suelta la memoria antes de cargar lo nuevo. Con los permisos guardados sin cuenta no se envía nada: Círculo e Inicio lo avisan, y «Entendido», «Vaciar mi círculo» o borrar la cuenta los quitan y los cortan en el canal. Inicio avisa también si hay contactos por responder. Por los contactos sin cuenta se pregunta «¿Son tuyos?», sin nombres ni teléfonos: «Sí» los suma por id a esa cuenta y «No» los deja para la siguiente; quien dijo «No» puede volver a revisarlos mientras sigan ahí. Si no caben, siguen donde estaban. Sin login configurado, los contactos y avisos se guardan sin cuenta, y los permisos aparte. Está en src/lib/circulo-repositorio.ts.

**Consecuencias.**

- Quien compartía su ubicación antes de este cambio tiene que aceptar un código nuevo.
- En un teléfono compartido, otra persona puede responder «Sí» y quedarse con contactos ajenos, con sus nombres, teléfonos y las claves de sus vínculos: antes de este cambio los veía sin preguntar.
- «Entendido» quita los permisos sin cuenta para todas las cuentas del teléfono: si lo toca otra persona, quien compartía ya no ve el aviso. Se prefiere a dejarlos, porque una versión anterior volvería a enviar con ellos.
- Lo de cada cuenta sigue guardado en el teléfono, sin cifrar: esto separa lo que muestra y envía la app, no protege de quien revise el almacenamiento del navegador.
- Si se vuelve a una versión anterior de la app, esta no ve los contactos ni los permisos nuevos. No se borran: reaparecen al actualizar, y por los contactos que se agregaron en ese rato se pregunta otra vez.

**Costo de revertir.** Medio: habría que decidir de qué cuenta son los datos al volver a una sola lista.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/lib/circulo-repositorio.ts`, `src/lib/circulo-repositorio.test.ts`, `src/components/circulo/AvisosDeAntes.tsx`, `src/components/proveedores/CirculoProvider.tsx`

> **Necesita decision humana:** José: confirmar que los permisos sin cuenta se vuelvan a aceptar y que por los contactos sin cuenta se pregunte «¿Son tuyos?» a cada cuenta que entre.

---

## ADR-140

### Solo se publica o confirma con un punto leído hace poco, y confirmar exige un margen de 150 m como mucho

`2026-12-24` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** El teléfono guarda el último punto aunque la persona se mueva, y un aviso queda fijo en el mapa. Se podía publicar con un punto de 10 o 15 minutos sin saberlo. Además, bajo techo el GPS preciso suele tardar o fallar, y la ubicación por wifi o antenas llega con más margen de error, mientras que confirmar un aviso ajeno exige estar a menos de 300 m.

**Alternativas descartadas.**

- *Dejar pasar cualquier punto y mostrar su edad* — Quien reporta apurado no lee la edad, y el aviso saldría donde ya no está.
- *Exigir siempre el GPS preciso* — Dentro de casa la persona quedaría repitiendo la misma lectura sin poder publicar ni confirmar.
- *Aceptar al confirmar un margen de hasta 300 m, igual que la regla* — Con ese margen la persona podría estar a 600 m del hecho: «estuve ahí» dejaría de significar algo.

**Decision.** Un punto vale 3 minutos para publicar y para confirmar. Si venció, la app usa el que sigue leyendo, si está al día y su margen no es peor, o lee otro: primero con el GPS preciso y, si falla por tiempo o por señal, una vez sin alta precisión. Publicar muestra el margen y no lo limita. Mientras se busca otra lectura, un punto de más de 150 m espera a que termine, o la persona lo acepta con «Usar este punto». Una lectura de más de 200 m no reemplaza un punto vigente y más preciso. Confirmar rechaza un margen mayor de 150 m, la mitad del radio de la regla, y lo dice. Está en src/lib/punto-para-reportar.ts.

**Consecuencias.**

- Quien usa una computadora sin GPS puede publicar, pero a menudo no podrá confirmar avisos ajenos.
- El margen lo revisa solo la app: el servidor recibe el punto sin su margen y aplica los 300 m como antes.
- Leer otra vez puede tomar hasta 20 segundos si fallan los dos intentos.

**Costo de revertir.** Bajo: son dos constantes en un archivo.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/lib/punto-para-reportar.ts`, `src/lib/punto-para-reportar.test.ts`, `src/components/reportar/FlujoReporte.tsx`

> **Necesita decision humana:** José: confirmar los 3 minutos, los 150 m de margen para confirmar y que publicar con un margen mayor espere la búsqueda o pida aceptarlo.

---

## ADR-142

### Con poco alto para el tamaño de la letra, «Publicar» deja de ir pegado abajo y queda al final del paso

`2026-12-24` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** ADR-029 ancla «Publicar» al pulgar: va pegado sobre la barra de pestañas. Con la letra al 200 % en una pantalla de 360 × 640, ese bloque mide 296 px y, con la barra, deja unos 190 px para el resto del paso. Al avanzar con Tab, casi todos los controles de Reportar quedaban tapados, entre ellos «Usar este punto» y el distrito (V2-080, R-41).

**Alternativas descartadas.**

- *Reservar más margen y dejar «Publicar» siempre pegado* — Con 190 px libres, el campo de texto y varios botones no caben enteros: seguirían tapados.
- *Achicar la letra o el relleno de «Publicar» cuando la letra es grande* — Va contra lo que pidió la persona al agrandar la letra, justo en el botón que más importa.
- *Que «Publicar» no vaya pegado nunca* — Con letra normal volvería a quedar bajo el pliegue, que es lo que ADR-029 resolvió.
- *Cortar en 30rem o en 24rem* — Con 30rem se soltaba en un iPhone de 320 × 568 con letra normal. Con 24rem seguía pegado a 360 × 800 con letra al 200 %, donde el aviso de punto vencido hace crecer el bloque y deja unos 220 px.

**Decision.** Con menos de 25,5rem de alto de pantalla (letra al 200 % en teléfonos de hasta 816 px de alto, letra al 125 o 150 % en los más bajos, o el teléfono echado) «Publicar» no se pega: queda al final del paso. El alto se mide en svh, que no cambia al esconderse la barra del navegador: así el botón no se pega y se suelta al bajar. En las demás pantallas sigue como dice ADR-029, y los controles del paso se detienen encima de él al recibir el foco. La regla vive en globals.css.

**Consecuencias.**

- Con letra muy grande o el teléfono echado hay que bajar hasta el final del paso para publicar.
- Con letra normal y el teléfono de pie, desde 408 px de alto, «Publicar» se ve igual que antes. Con letra al 200 % en un teléfono de más de 816 px sigue pegado, y ahí queda lugar.
- La regla depende de que el paso conserve el id paso-reporte y de que el botón lleve accion-inmediata; una prueba lo comprueba.

**Costo de revertir.** Bajo: quitar una regla de globals.css; «Publicar» vuelve a ir siempre pegado.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/app/globals.css`, `src/components/reportar/FlujoReporte.tsx`, `src/components/ui/controles.test.ts`

> **Necesita decision humana:** Confirmar en un teléfono, con la letra al máximo, que se entiende que hay que bajar para publicar. Cambia en parte ADR-029.

---

## ADR-135

### La app toma del núcleo los bordes, los espacios y los títulos, y una prueba la compara con sus tokens

`2026-12-24` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** El núcleo de marca pide 6 px de borde en controles y 10 px en paneles, espacios en múltiplos de 8 y títulos en Archivo de 700 a 800. La app usaba 12 y 16 px de borde, rellenos de 6, 10 y 14 px, y títulos con tres pesos distintos según la pantalla. Nada avisaba si los colores de la app y los del núcleo se separaban.

**Alternativas descartadas.**

- *Quitar la opción «Bordes» de los estilos y dejar una sola medida* — Rompería los estilos propios guardados y ADR-118, que permite elegir la forma. Alto contraste y Barrio no salen del núcleo.
- *Cambiar el peso del título en cada pantalla* — Son más de veinte sitios y el siguiente título volvería a salir distinto. Una sola regla los iguala a todos.
- *Copiar los colores del núcleo tal cual* — Cuatro de Día y dos de Asfalto no llegan a 4.5:1 sobre su propio tinte, que la app usa en etiquetas y avisos (ADR-126).

**Decision.** «Suaves», los bordes de Día, Asfalto y Noche, pasan a 6 px en controles y 10 px en paneles; «Rectos» baja a 2 y 4 px para que se siga notando la diferencia, y «Redondos» no cambia. Las píldoras de los filtros se quedan. Un estilo guarda el nombre de la forma y no su medida, así que el formato no cambia. Boton, Aviso, Tarjeta y GrupoChips usan espacios de 8 o 16 px, sin bajar de 44 px de alto; a los lados del texto casi no crecen con la letra grande, para no quitarle lugar. h1, h2 y h3 van en Archivo a 700 con -0,01em por una regla de globals.css fuera de las capas; los rótulos en mayúsculas suben a 0,75rem. Los filtros sin elegir llevan el borde en tenue y el elegido, en el color completo. src/lib/estilos/nucleo.test.ts compara Día y Asfalto con docs/design-system/tokens, lista cada diferencia permitida y comprueba que todavía haga falta.

**Consecuencias.**

- Quien usa «Suaves» o «Rectos», también en un estilo propio, ve esquinas más cerradas sin haber tocado nada.
- Un estilo propio elegido antes de este cambio se dibuja un instante con las esquinas viejas en cada carga, hasta que se vuelva a elegir: la app pone al día sola únicamente los incluidos.
- Una clase de peso o de separación de letras puesta en un título no tiene efecto: manda la regla común.
- Si el núcleo cambia un color, un radio o deja de hacer falta una diferencia, falla una prueba.
- Los filtros son unos 4 px más anchos cada uno.

**Costo de revertir.** Bajo: devolver las medidas de variables.ts y globals.css y las clases de cuatro piezas.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `docs/design-system/DESIGN.md`, `docs/design-system/tokens/tokens.json`, `src/lib/estilos/variables.ts`, `src/lib/estilos/nucleo.test.ts`, `src/app/globals.css`

> **Necesita decision humana:** José: mirar en Ensayo si te gustan las esquinas más cerradas y los títulos más gruesos, y que «Rectos», «Suaves» y «Redondos» se distingan en Crear mi estilo.

---

## ADR-136

### La app usa las tres letras del núcleo, servidas por ella misma y sin adelantar ninguna

`2026-12-24` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** El núcleo de marca pide Archivo en títulos, Public Sans en el texto y JetBrains Mono en códigos. La app usaba la letra de cada teléfono, así que no se parecía a las publicaciones ni se veía igual en dos teléfonos. Mucha gente la abre con un Android modesto y 4G lenta, a veces en una emergencia: una letra no puede hacer esperar la pantalla.

**Alternativas descartadas.**

- *Seguir con la letra del teléfono* — No pesa nada, pero no sigue el núcleo de marca y cambia de un teléfono a otro.
- *next/font/google o la hoja de Google Fonts* — La primera baja los archivos de internet en cada compilación. La segunda le diría a Google quién abre la app, y la CSP no lo permite.
- *Adelantar la descarga de Public Sans (preload)* — Medido en Inicio con 4G lenta y un procesador 4 veces más lento: le quita el turno al CSS y la primera pantalla sale entre 0,2 y 0,35 s más tarde. Sin adelantarla, sale igual que antes de tener letras propias.
- *Un archivo por cada peso* — Harían falta seis o más archivos y otra fuente de descarga. Los tres variables que ya usa Estudio-Contenido cubren todos los pesos y el ancho de Archivo.

**Decision.** src/app/letras.ts carga con next/font/local los tres archivos variables de src/app/letras (juego latino, con su licencia SIL OFL 1.1 al lado). Todos van con font-display swap y ninguno se adelanta. Mientras llegan, se lee con Roboto o Arial del propio teléfono, ajustadas en globals.css a las medidas de cada letra para que el texto no salte. Archivo va en h1, h2 y h3 con un ancho de 112 %; los rótulos en mayúsculas van en Public Sans. JetBrains Mono va sin ligaduras y solo se descarga en las pantallas que muestran códigos. El mapa base sigue con sus propias letras y la página sin conexión, con la del sistema.

**Consecuencias.**

- La primera visita a Inicio descarga 117 kB más (de 297 a 415 kB); luego quedan guardadas en el teléfono. JetBrains Mono suma 40 kB donde se usa.
- Durante uno o dos segundos con 4G lenta se ve la letra de respaldo y luego cambia. En la medición el cambio casi no movió el texto (CLS de 0 a 0,006).
- Archivo pesa 90 kB, más de la mitad del total, porque trae todos los anchos. Recortarlo pide una herramienta que hoy no está en el proyecto.
- Las flechas y otros signos que no traen estas letras salen con la del teléfono.
- Los títulos ocupan más ancho que antes.

**Costo de revertir.** Bajo: quitar la clase de layout.tsx y devolver las tres familias de globals.css.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `docs/design-system/marca/05-tipografia.md`, `src/app/letras.ts`, `src/app/letras.test.ts`, `src/app/globals.css`

> **Necesita decision humana:** José: mirar en Ensayo, en un teléfono Android y en un iPhone, si te gustan los títulos con Archivo y si se nota el cambio de letra al abrir la app por primera vez.

---

## ADR-137

### Al cambiar de pantalla el contenido entra con un fundido corto, puesto por una plantilla de Next

`2026-12-24` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Al pasar de una pestaña a otra solo cambiaba el color de la pestaña: el contenido se reemplazaba de golpe (V2-058). Se quiere una entrada corta que no retrase la primera pantalla, no tape los números de emergencia y no toque el mapa, la barra ni el foco.

**Alternativas descartadas.**

- *View Transitions, de React o a mano* — Sigue lo dicho en ADR-122: en Next 15.5 pide el canal experimental de React y a mano es frágil con las rutas.
- *Fundir toda la pantalla con una sola regla* — El 105, el 116, el 106 y el mapa quedarían transparentes los primeros cuadros: la opacidad de un bloque alcanza a todo lo que tiene dentro.
- *Poner el efecto en cada página* — Son once páginas, y la siguiente nacería sin él.
- *Mover el contenido unos píxeles además de fundirlo* — Un transform en un contenedor cambia la referencia de lo que va fijo a la pantalla.

**Decision.** src/app/template.tsx envuelve cada pantalla en un elemento sin caja (display: contents) y, solo si la ruta cambió dentro de la app, le pone 300 ms la clase pantalla-entra. La regla de globals.css funde en --dur-media los bloques más grandes que no contengan accion-inmediata, un enlace tel: ni el recuadro del mapa. Vive dentro de prefers-reduced-motion: no-preference.

**Consecuencias.**

- La primera carga no lleva la clase: su HTML se ve igual si el JavaScript falla o tarda.
- Un bloque con un número de teléfono o el mapa aparece al instante mientras lo que tiene al lado se funde.
- Lo que llega después de 300 ms, como un componente que se descarga, aparece sin fundido.
- Un navegador que no entienda :has() descarta la regla y cambia de pantalla como antes.
- Al ser una plantilla, un estado guardado en ella se perdería al cambiar de ruta; hoy solo guarda la clase.

**Costo de revertir.** Bajo: quitar template.tsx y una regla de globals.css.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/app/template.tsx`, `src/app/globals.css`, `src/components/movimiento-y-peligro.test.ts`

---

## ADR-141

### El sismo reciente sale en Inicio como una franja con el lugar ya reservado, y la pregunta se abre al tocarla

`2026-12-24` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** La tarjeta del IGP (ADR-042) llega después de pintar Inicio y empujaba todo unos 270 px. En un teléfono de 320 px, quien iba a tocar «Reportar un aviso» marcaba «Moderado» en «¿Cómo lo sentiste?», y esa respuesta no se puede corregir ahí (V2-079).

**Alternativas descartadas.**

- *Reservar siempre el alto de la tarjeta completa* — Casi nunca hay un sismo reciente y cercano: serían unos 270 px vacíos antes de «Reportar» y de los números de emergencia.
- *Ponerla más abajo, después de los números de emergencia* — Quedaría fuera de la primera pantalla y seguiría moviendo los hospitales y sus botones de llamar.
- *Mostrarla flotando sobre la pantalla* — Taparía botones y recibiría justo los toques que se quieren evitar.
- *No aceptar toques durante el primer segundo* — El contenido igual se movería y «Reportar» quedaría en otro sitio al volver a tocar.

**Decision.** La franja ocupa el lugar de la presentación de Inicio, encima de «Reportar un aviso». HuecoDeLaAlarma guarda desde el primer dibujo el alto de la franja con sus textos más largos, así que al llegar el dato no se mueve nada. Dice magnitud, que el dato es del IGP, hace cuánto y a qué distancia; al tocarla se abren la referencia y los cinco niveles. Al responder, o si llega otro sismo con la franja abierta, guarda el alto que tenía hasta que se vuelva a tocar; el sismo nuevo sale cerrado. Sigue vibrando una vez por sismo y anunciándose al lector de pantalla.

**Consecuencias.**

- Responder cómo se sintió pide un toque más, y pueden llegar menos respuestas.
- Mientras hay alerta no se lee la frase de presentación de Inicio.
- Al abrirla sí empuja lo de abajo, pero porque la persona lo pidió.
- Después de responder queda un espacio vacío en la franja hasta cerrarla.
- Si cambian los textos de la franja hay que revisar los del hueco: comparten clases, no contenido.

**Costo de revertir.** Bajo: volver a poner la tarjeta abierta en AlarmaSismo.tsx y su sección en page.tsx.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/components/sismos/AlarmaSismo.tsx`, `src/app/page.tsx`, `src/components/sismos/alarma-sismo.test.ts`

> **Necesita decision humana:** José: confirmar que está bien que la pregunta «¿Cómo lo sentiste?» quede a un toque y que la franja reemplace la frase de presentación mientras dura la alerta (una hora).

---

## ADR-143

### Motion para las pantallas, la hoja de detalle, el Mapa y las listas: se descarga después de abrir y la app no depende de él

`2026-12-25` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **media**

**Contexto.** José pidió adaptar las animaciones de Motion y no las encontraba: ADR-122 y ADR-137 habían descartado la librería y dejado fundidos de 120 a 200 ms, que casi no se notan. En escritorio, el panel de detalle aparecía y se iba de golpe. Además hay movimientos que el CSS no resuelve: una selección que se desliza de un filtro a otro, filas que se corren a su nuevo sitio y elementos que terminan de salir antes de desaparecer.

**Alternativas descartadas.**

- *Seguir solo con CSS (ADR-122)* — No hace lo que se pidió: no desliza una selección entre dos botones, no corre las filas a su sitio y no anima lo que se va de la lista.
- *Motion completo, con sus componentes `motion`* — Suma cerca de 58 kB (gzip) a la primera carga de cada pantalla, antes de poder tocar nada.
- *Motion con el paquete corto `domAnimation`* — Pesa unos 13 kB menos, pero deja fuera lo que más se nota: la selección que se desliza y las filas que se corren a su sitio.
- *View Transitions entre pantallas* — Sigue lo dicho en ADR-122: en Next 15.5 pide el canal experimental de React y a mano es frágil con las rutas.

**Decision.** Reemplaza la parte de ADR-122 que dejaba la app sin librería y con duraciones de 120, 200 y 280 ms, y la de ADR-137 que solo permitía fundir las pantallas. Lo demás de las dos sigue vigente: las duraciones son tokens, `accion-inmediata` no se anima, solo se mueve con transform y opacidad, nada espera a que termine una animación y todo se apaga con movimiento reducido. Se usa motion 15.0.3 con LazyMotion y los componentes `m`. El archivo con las animaciones (`domLayout`) se descarga cuando la página ya cargó, y nunca si la persona pidió menos movimiento. Motion solo añade el paso de un estado a otro: lo que se ve no depende de que haya bajado. Por eso lo que entra toma su punto de partida de `useEntrada`, que no lo pone en el servidor, ni sin la librería, ni con movimiento reducido. Las duraciones (140, 240 y 340 ms), las curvas y el resorte viven en src/lib/movimiento.ts y son iguales en globals.css. Tres movimientos van con CSS, con esas mismas duraciones y curvas: el cambio de pantalla y la pestaña elegida, porque ocurren justo cuando React monta la pantalla nueva y así no se traban, y la hoja de detalle del teléfono, porque su arrastre sigue siendo el de Base UI (ADR-120).

**Consecuencias.**

- El archivo con las animaciones pesa 42,9 kB (gzip) y baja una sola vez, después de cargar la primera pantalla.
- Hasta que baja, o si falla la descarga, la app cambia de estado sin moverse, igual que con movimiento reducido.
- En un equipo con los efectos de animación apagados en el sistema no se mueve nada, a propósito.
- Cada pantalla entra por el lado que le toca según su lugar en la barra, también con el botón atrás. Si el navegador ya la deslizó, no se repite.
- Una animación nueva se escribe con las piezas de src/components/movimiento. Un `initial` puesto a mano, una animación en bucle o una que cambie tamaños hacen fallar la prueba.

**Costo de revertir.** Medio: quitar el proveedor de layout.tsx y cambiar los componentes `m` por etiquetas normales. Como el estado no depende de Motion, nada deja de funcionar.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/movimiento.ts`, `src/components/movimiento/ProveedorMovimiento.tsx`, `src/components/movimiento/movimiento.test.ts`, `src/components/reportes/hoja-movimiento.test.ts`, `src/lib/pestanas.ts`, `src/components/navegacion/barra.test.ts`, `package.json`

> **Necesita decision humana:** José: ver la app en un teléfono y decir si el movimiento se nota lo suficiente y no cansa. En una PC con los efectos de animación de Windows apagados no se verá ninguno.

---

## ADR-144

### La repetición del toque que abre, cambia o cierra un aviso no activa nada: 500 ms y 24 px

`2026-12-26` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** La ficha de un aviso aparece bajo el dedo que la abre. En la revisión del Mapa, el segundo toque de un toque doble caía en el 116, en «Reportar este aviso» o en «Yo también lo vi», o cerraba la hoja (V2-094). Con «Ver más» abría un aviso que nadie eligió (V2-100).

**Alternativas descartadas.**

- *Apagar los botones de la ficha mientras entra* — Retrasa el 105, el 116 y el 106, que tienen que responder siempre al instante.
- *Ignorar todo clic que el navegador cuente como segundo (`event.detail`)* — El plazo lo pone cada sistema y seguiría valiendo con la ficha ya abierta, donde dos toques seguidos pueden ser a propósito.

**Decision.** Después de un toque que abre, cambia o cierra un aviso, o que muestra más filas, se ignora otro toque solo si llega en 500 ms o menos y a 24 px o menos del anterior. Cualquier otro punto de la pantalla responde al instante, y el teclado no cuenta.

**Consecuencias.**

- Quien toque dos veces una fila ve la ficha abierta y nada más.
- Un toque en el 105, el 116 o el 106 se ignora solo si cae en el mismo sitio y en el mismo medio segundo que el que abrió la ficha.

**Costo de revertir.** Bajo: quitar las llamadas a `useSinToqueRepetido`.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/lib/toque-repetido.ts`, `src/lib/toque-repetido.test.ts`, `src/components/ui/useSinToqueRepetido.ts`

> **Necesita decision humana:** José: tocar dos veces seguidas varios avisos en un teléfono real y comprobar que la ficha queda abierta y que el 105 responde.

---

## ADR-145

### El Mapa deja ver dónde fue un aviso y recuerda lo que se estaba mirando

`2026-12-26` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** La revisión del Mapa midió cuatro cosas. Al abrir un aviso desde la lista, la hoja tapa el mapa y al cerrarla volvía la vista de antes: el punto no se veía nunca. Con «Mi ubicación», los avisos más cercanos quedaban debajo de los filtros. Los avisos de una misma esquina se veían como una mancha en los zooms 15 y 16. Y al ir a Inicio y volver se perdían el filtro, la fecha y el lugar.

**Alternativas descartadas.**

- *Guardar en el teléfono lo que se miraba* — Dejaría escrito qué zona mira alguien. En memoria basta para ir y volver entre pantallas.
- *Volver a la vista de antes al cerrar un aviso* — Se pierde el lugar del aviso, que es lo que la persona acaba de abrir.
- *Abrir el aviso en zoom 16* — Con grupos hasta el zoom 16, el aviso elegido tapaba el número de su propio grupo. En el 17 los de su esquina ya se ven sueltos.
- *Mover la cámara con `offset` para esquivar los filtros* — Al arrastrar y luego saltar, el mapa se correría. El margen (`padding`) de MapLibre vale para todos los movimientos.

**Decision.** La hoja ofrece «Ver en el mapa»: se cierra, la página sube al mapa y el aviso queda marcado. Se cierre como se cierre, el mapa se queda en el aviso, en zoom 17. La cámara centra en la parte libre, entre los filtros y los créditos. Los avisos se agrupan hasta el zoom 16. Señalar una fila con el ratón o el teclado pone un anillo en su punto. El filtro, la fecha, la vista, la lista, sus filas y su desplazamiento se recuerdan solo en memoria. El distrito de Inicio manda la primera vez y cuando cambia; tras publicar, el Mapa empieza de cero.

**Consecuencias.**

- Para volver a la vista general después de abrir un aviso hay que alejar el mapa o buscar un distrito.
- Tres avisos en la misma esquina se ven como un grupo con su número y se abren en dos toques.
- Al recargar o cerrar la app se olvida todo.
- El mapa ligero (Leaflet) no tiene margen: centra en el recuadro entero.

**Costo de revertir.** Bajo: cada parte se quita por separado y no hay datos guardados.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/lib/mapa/memoria.ts`, `src/lib/mapa/memoria.test.ts`, `src/lib/mapa/camara.ts`, `src/lib/mapa/camara.test.ts`, `src/components/mapa/MapaMapLibre.tsx`

> **Necesita decision humana:** José: en un teléfono real, abrir un aviso de la lista, tocar «Ver en el mapa» y comprobar que el punto se ve. Después ir a Inicio y volver: el Mapa debe seguir igual. Decidir si conviene que, al cerrar un aviso, el mapa se quede ahí.

---

## ADR-146

### La lista del Mapa empieza por lo más cercano y dice cómo está ordenada

`2026-12-26` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Al tocar «Mi ubicación» o buscar un distrito, el mapa iba a ese lugar y la lista seguía igual: primero lo más reciente de toda la ciudad. El primer aviso podía estar a 15 km de lo que se miraba, y nada decía a qué distancia ocurrió cada uno.

**Alternativas descartadas.**

- *Esconder los avisos que quedan fuera del mapa* — Al mover el mapa sin querer desaparecerían avisos. Ordenar no esconde ninguno.
- *Reordenar cada vez que se mueve el mapa o cambia el GPS* — Las filas saltarían bajo el dedo mientras se lee.
- *Mostrar la distancia exacta* — Los avisos se guardan con unos 110 m de margen: decir «637 m» prometería una exactitud que no hay.
- *Medir la distancia desde el centro del distrito buscado* — No dice nada a quien lee: nadie está parado en ese centro.

**Decision.** Con «Mi ubicación», la lista va del aviso más cercano al más lejano y cada tarjeta dice «A unos 600 m», redondeado a 100 m; si la ubicación tiene un margen de más de 500 m, no se dice la distancia. Con un distrito, buscado o elegido en Inicio, van primero los que lo dicen en su tarjeta. El título dice el orden y un botón vuelve a «Más recientes». La ubicación que ordena es la del momento en que se pidió. Sin ubicación ni distrito, y tras publicar, todo queda como antes. La distancia se calcula en el teléfono.

**Consecuencias.**

- Un aviso recién llegado puede no salir primero si está lejos: para verlo se toca «Más recientes».
- El orden y el punto de referencia se recuerdan solo en memoria, como el resto de lo que se mira (ADR-145).
- «Ver el tráfico» usa el mismo lugar que ordena la lista.

**Costo de revertir.** Bajo: se quita la función que ordena y su botón; no hay datos guardados.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/lib/mapa/orden.ts`, `src/lib/mapa/orden.test.ts`, `src/lib/mapa/memoria.ts`, `src/components/mapa/MapaReportes.tsx`

> **Necesita decision humana:** José: tocar «Mi ubicación» en el Mapa y mirar si el orden y las distancias tienen sentido en tu zona. Decidir si conviene que lo cercano vaya antes que lo reciente.

---

## ADR-147

### Con el teléfono echado, el Mapa pone la barra a la izquierda y la lista o la ficha a la derecha

`2026-12-27` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Con el teléfono echado, el encabezado, el buscador y la barra de abajo dejaban el mapa en el 14 % de la pantalla a 740×360. El círculo de «Reportar» tapaba el botón de ubicación, con letra al 200 % los filtros tapaban «+» y, con el mapa caído, el 105, el 116 y el 106 quedaban debajo de la barra (V2-095, V2-099, V2-104 y V2-105).

**Alternativas descartadas.**

- *Arreglar cada fallo por separado y dejar la disposición* — Los cuatro salen de la misma falta de alto: el mapa seguía en el 14 % y el siguiente control que se agregue volvería a chocar.
- *Barra lateral también en Inicio, Reportar, Círculo y Cuenta* — Esas pantallas se leen bajando y ya se decidió que echadas conservan la barra de abajo (V2-062).
- *Que la lista tenga su propio desplazamiento, como en escritorio* — Con 360 px de alto el encabezado y el buscador no le dejarían sitio, y con letra grande nada.

**Decision.** Entre 600 y 1023 px de ancho, apaisado y con menos de 480 px de alto, el Mapa muestra la barra angosta a la izquierda, el mapa a todo el alto en el centro y, a la derecha, el buscador y la lista; la ficha se abre sobre esa columna en vez de subir como hoja. El mapa queda quieto y la página baja la lista. Las demás pantallas no cambian. Al girar el teléfono, la lista vuelve a la fila que se estaba leyendo.

**Consecuencias.**

- La barra cambia de sitio al pasar del Mapa a otra pantalla con el teléfono echado.
- En la columna del mapa angosta (menos de 45rem de pantalla) no sale el chip «Ver mi ubicación»; queda el botón redondo.
- Ver un aviso en el mapa pasa a costar un toque.
- Con la letra grande para el alto que hay (en teléfono echado, el alto no pasa de 20 veces la letra elegida; V2-113), la ficha ocupa también la columna del mapa, su cabecera queda con la categoría y «Cerrar», y el 105, 116 y 106 pasan arriba: mientras está abierta no se ve el mapa.
- Con esa misma letra, la franja del mapa ligero va bajo el buscador, con el botón primero: debajo del mapa lo dejaba sin alto.

**Costo de revertir.** Bajo: se quita la variante «apaisado» y sus clases; no hay datos guardados.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/app/globals.css`, `src/components/mapa/MapaReportes.tsx`, `src/components/navegacion/BarraPestanas.tsx`, `src/components/mapa/useEscritorio.ts`, `src/lib/mapa/ancla.test.ts`, `src/components/mapa/apaisado.test.ts`

> **Necesita decision humana:** José: abrir el Mapa con tu teléfono echado, abrir un aviso, girarlo y decidir si la barra a la izquierda se siente bien. Falta probarlo en un teléfono real y en Safari.

---

## ADR-148

### En Círculo, los avisos van juntos por persona: a la vista el más urgente y cuántos hay detrás

`2026-12-27` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Al aceptar una persona su código, podían salir de golpe de 7 a 10 alertas, una por cada aviso de los últimos 30 minutos, y el círculo y «Mostrar mi código» quedaban unas tres pantallas abajo (V2-112).

**Alternativas descartadas.**

- *Dejar una tarjeta por aviso* — Las tarjetas repiten el nombre, el teléfono y «Descartar», y entierran el resto de la pantalla.
- *Mostrar solo el número de avisos hasta que se despliegue* — Esconde lo que puede ser urgente detrás de un toque.
- *Juntar los avisos en el centro de la red o limitar cuántos se generan* — Perdería o retrasaría avisos y notificaciones; esto solo cambia cómo se muestran.
- *Elegir el que se ve solo por la distancia, como se ordenaban* — Un poste sin luz a 20 m taparía una actividad sospechosa a 400 m.

**Decision.** Cada persona del círculo tiene una sola tarjeta. Se ve su aviso más urgente (primero las categorías marcadas como urgentes en el catálogo; entre iguales, el más cercano a esa persona y luego el más reciente), con su distancia, su teléfono y «Descartar», y cuántos avisos más hay; «Ver todos» los despliega. Va primero quien tiene el aviso más urgente. El 105, el 116 y el 106 van arriba de las tarjetas. Los avisos, sus notificaciones y el total del rótulo no cambian. Un toque doble en «Descartar» descarta solo uno.

**Consecuencias.**

- Para leer los demás avisos de una persona hace falta un toque en «Ver todos».
- Un sismo sentido o un cable colgando no salen por delante de una actividad sospechosa, porque el catálogo no los marca como urgentes.
- Al descartar el que se ve, el siguiente puede ser menos urgente que el de otra persona y las tarjetas cambian de orden.
- Con letra al 200 % en una pantalla chica, los tres números empujan la primera tarjeta más abajo.

**Costo de revertir.** Bajo: se vuelve a dibujar una tarjeta por aviso; no cambia ningún dato guardado.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `src/lib/circulo.ts`, `src/lib/circulo.test.ts`, `src/components/circulo/PanelCirculo.tsx`, `src/components/circulo/avisos-juntos.test.ts`

> **Necesita decision humana:** José: acepta tu propio código entre dos cuentas de prueba con varios avisos recientes y decide si el aviso que queda a la vista es el que querrías ver primero (hoy manda la categoría sobre la distancia) y si los tres números deben ir arriba de las tarjetas.

---

## ADR-149

### El Mapa ayuda a volver a los avisos, cada grupo dice qué hay dentro y el aviso abierto se muestra como un lugar aproximado

`2026-12-27` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Con dos deslizamientos el mapa del teléfono quedaba sin ningún aviso y volver pedía alejar tres veces; en una pantalla grande abría como si fuera un teléfono. Un grupo era un disco oscuro que no decía qué había dentro, el punto azul de la persona tapaba su número y se parecía a un sismo, y el aviso abierto solo crecía un poco, como si marcara una puerta exacta cuando el lugar puede estar hasta 78 m más allá (mejoras 6, 7 y 11 de la revisión del Mapa).

**Alternativas descartadas.**

- *Que el mapa vuelva solo a los avisos cuando no queda ninguno a la vista* — El mapa se movería sin que nadie lo pida y no dejaría mirar una zona sin avisos, que también es un dato.
- *Un aro solo de colores en cada grupo* — El color sería la única señal del tipo.
- *Una insignia con el tipo que más hay* — Esconde los demás tipos: ocho focos apagados taparían un robo.
- *Dibujar cada grupo como un elemento HTML encima del mapa* — Se perdería el fundido entre filtros (ADR-143) y costaría más con 200 avisos.
- *Atenuar los demás avisos también en Alto contraste* — Bajaría el contraste a quien pidió más.

**Decision.** Si no queda ningún aviso en la parte libre del mapa sale «No hay avisos aquí · Ver todos», que encuadra todos sin recortar ninguno. Tocar «Mapa» estando en Mapa sube al inicio y vuelve al primer encuadre, sin cambiar los filtros. La tarjeta de «No pudimos cargar el mapa» suma «Ver los avisos» donde la lista queda debajo. El primer encuadre usa el tamaño real del mapa. Cada grupo lleva un aro con un arco por tipo, en proporción (12 partes), y debajo del número el icono de cada tipo presente; mide de 46 a 60 px y la agrupación pasa de 44 a 60 px. «Tu ubicación» es un anillo con cuatro marcas alrededor de lo que haya ahí, con su punto central debajo de los avisos. El aviso elegido lleva un aro de 3 px y un círculo a trazos de 80 m en la coordenada guardada; mientras está abierto, los demás bajan al 45 % de opacidad (salvo en Alto contraste) y la ficha dice «lugar aproximado».

**Consecuencias.**

- En una pantalla grande el mapa abre más cerca que antes.
- Con más radio de agrupación, los puntos sueltos aparecen un poco más tarde al acercar.
- Los grupos y el anillo de la ubicación son más grandes y tapan más calles y nombres de distrito.
- Tocar «Mapa» estando en Mapa descarta el lugar que se estaba mirando.
- El aro y el círculo de 80 m se quedan en el último aviso abierto al cerrarlo; la atenuación solo mientras está abierto.
- El mapa de respaldo (Leaflet) no agrupa, así que no tiene aros por tipo.
- No se guarda ni se envía nada nuevo, y no se muestra ningún punto más exacto que la coordenada redondeada.
- «Ver todos» y las pastillas de ubicación no salen si taparían el punto de un familiar: mirar a alguien manda sobre ofrecer volver a los avisos.

**Costo de revertir.** Bajo: es presentación; no cambia datos guardados ni el contrato con el servidor.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `src/components/mapa/MapaReportes.tsx`, `src/lib/mapa/a-la-vista.test.ts`, `src/lib/mapa/encuadre.test.ts`, `src/lib/mapa/marcas.test.ts`, `src/lib/mapa/ubicacion.test.ts`, `src/lib/mapa/elegido.test.ts`

> **Necesita decision humana:** José: en Ensayo y con tu teléfono, decidir si los iconos dentro de cada grupo se entienden, si el anillo de tu ubicación no resulta demasiado grande, si atenuar los demás avisos y el círculo de 80 m ayudan o estorban, y si tocar «Mapa» debe devolver el primer encuadre. Falta probarlo en un teléfono real, en Safari y con lector de pantalla.

---

## ADR-150

### El aviso abierto en el Mapa va en la dirección: «Atrás» lo cierra y, con la red compartida, se puede compartir

`2026-12-27` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** En iPhone, en Firefox y en una computadora, «Atrás» con un aviso abierto sacaba del Mapa. No había forma de mandar un aviso a otra persona y, tras publicar, «Ver en el mapa» abría la red entera y no el aviso nuevo (mejora 13 de la revisión del Mapa).

**Alternativas descartadas.**

- *Una ruta propia por aviso (/aviso/ID)* — Cambiar de ruta desmonta el Mapa: se perderían el lugar y la lista en cada aviso, y sería una pantalla más que mantener.
- *Una entrada en el historial por cada aviso* — Tras mirar cinco habría que tocar «Atrás» cinco veces para volver al Mapa.
- *Solo capturar «Atrás», sin cambiar la dirección* — Resuelve el botón, pero no deja mandar el aviso ni llegar a él después de publicar.
- *«Compartir» también en modo local* — El aviso está solo en ese teléfono: el enlace no le abriría a nadie.

**Decision.** Abrir un aviso pone /mapa?aviso=ID. El primero agrega una entrada al historial y los siguientes la cambian; cerrarlo, con su botón o con «Atrás», vuelve a la de antes. Si se llegó con un enlace, cerrarlo se queda en el Mapa y «Atrás» sale a donde se estaba. Un enlace quita los filtros que esconderían el aviso. Si el aviso no está, el Mapa lo dice arriba, sin contar por qué. «Compartir» abre el menú del teléfono o copia el enlace, con el tipo y el distrito, y solo sale en avisos del servidor que no estén en revisión. Tras publicar, «Ver en el mapa» abre ese aviso. Las estadísticas de visitas reciben la dirección sin el aviso. En Cuenta la ficha también es una entrada del historial, así «Atrás» la cierra sin salir de la pantalla; la dirección no cambia, porque desde ahí no se comparte.

**Consecuencias.**

- El historial del navegador guarda qué avisos se abrieron en ese teléfono, y quien recibe un enlace lo ve en su chat.
- Al abrir la app desde un enlace, los registros técnicos del alojamiento anotan la dirección con el id del aviso, que no dice quién lo publicó ni dónde.
- Un enlace deja de servir cuando el aviso se borra, pasa a revisión, cumple 30 días o queda fuera de los 500 más recientes que entrega la lista.
- Tocar «Mapa» estando en Mapa ya no navega: la pantalla se devuelve sola a su primer encuadre.
- La vista previa del enlace en un chat es la general de la app: no muestra el aviso.

**Costo de revertir.** Bajo: no hay datos guardados ni cambia el contrato con el servidor. Los enlaces ya mandados abrirían el Mapa sin el aviso.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `src/lib/mapa/enlace.ts`, `src/lib/mapa/enlace.test.ts`, `src/components/mapa/useEnlaceDeAviso.ts`, `src/components/reportes/CompartirAviso.tsx`, `src/components/proveedores/Estadisticas.tsx`, `src/lib/ficha-en-historial.ts`

> **Necesita decision humana:** José: decidir si está bien que un aviso se pueda mandar por WhatsApp y que el historial del navegador guarde cuáles se abrieron. En un iPhone y un Android reales, abrir cinco avisos y tocar «Atrás» una vez: debe quedar el Mapa. Falta probarlo en Safari, en Firefox y con la app instalada.

---

## ADR-151

### Leer varios avisos sin perder el mapa: lista por esquina, «Anterior» y «Siguiente», sin vuelos de más y ficha a media altura

`2026-12-27` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Los avisos de una misma manzana guardan la misma coordenada redondeada (ADR-115), así que acercar el mapa no los distingue: el mapa los reparte en un círculo solo para poder tocarlos. Con tres hacían falta varios toques, y con doce quedaban encimados (mejora 5 de la revisión del Mapa). Y en una computadora, leer cinco avisos pedía diez clics y diez vuelos, porque había que cerrar cada uno; ni el punto señalaba su tarjeta (mejora 12). En el teléfono la ficha subía hasta el 85 % de la pantalla, tapaba el mapa y lo oscurecía: para ver dónde pasó había que cerrarla con «Ver en el mapa» (mejora 2).

**Alternativas descartadas.**

- *Seguir acercando el mapa al tocar el grupo* — Mueve el mapa sin dar información: el sitio exacto de cada punto dentro del círculo es inventado.
- *Abrir los puntos en abanico (spiderfy)* — Pide otra librería o dibujarlo a mano, y no dice qué es cada aviso hasta tocarlo.
- *Filtrar la lista de abajo a esa esquina* — En el celular la lista queda fuera de la vista y sería un filtro más que quitar.
- *Volar siempre al aviso que se abre* — Entre avisos de la misma zona cada vuelo hace perder el sitio que se estaba mirando.
- *No mover nunca el mapa si el punto cae dentro del recuadro, aunque se vea toda Lima* — De lejos el aviso está dentro de un grupo de decenas: se sabría el distrito, no la cuadra.
- *Usar también las flechas de arriba y abajo* — Son las que desplazan la ficha.
- *Dejar la ficha alta en el teléfono, con «Ver en el mapa»* — Obliga a elegir entre leer el aviso y ver dónde pasó.
- *Ficha a media altura sin bloquear el mapa, para moverlo con ella abierta* — Pierde el foco atrapado y cerrar tocando fuera, y tocar otro punto con la ficha abierta pide otro diseño.
- *Dejar la página donde estaba al abrir desde la lista* — Encima de la ficha quedarían otras tarjetas y no el mapa, que es lo que se quiere ver.

**Decision.** Tocar un grupo cuyos avisos son todos de la misma esquina muestra «N avisos en esta esquina» sobre el mapa, sin moverlo, del más reciente al más antiguo. Si hay más de una esquina, el mapa se acerca como antes. El mapa de respaldo, que no agrupa, muestra la misma lista mientras los puntos están encimados. Al verlos sueltos, el círculo que los reparte crece con la cantidad para que dos vecinos queden a 28 px o más. Con la ficha al lado del mapa (computadora), «Anterior», «3 de 56» y «Siguiente» recorren la lista en su orden, igual que las flechas izquierda y derecha. El mapa se queda quieto si el aviso ya se ve en su cuadra (zoom 15 o más, en la parte libre) y vuela si no. Dejar el ratón sobre un punto resalta su tarjeta y la trae a la vista. En el teléfono la ficha se abre al 45 % de la pantalla, sin oscurecer el mapa, con el punto a la vista entre los filtros y ella. Sube entera al arrastrarla, con «Ver todo el aviso» o al llegar con el teclado a algo que no se ve; de entera baja primero a la mitad y luego se cierra. Si se abrió desde la lista, la página sube al mapa y al cerrar vuelve a donde estaba. A media altura el 105, 116 y 106 van justo después de la descripción. Con menos de 552 px de alto (34,5 em: el doble si la letra es del doble), con menos de 17,6 em de ancho, que es donde «Ver todo el aviso» deja de entrar entero, en Cuenta o si el mapa no cargó, se abre entera. Si es por el alto o el ancho, el 105, 116 y 106 van antes de la descripción, y el lugar y la hora, después de ellos. Ahí la cabecera, que es fija, es un solo renglón con «Cerrar»; si el nombre de la categoría no entra, sale entero junto al lugar.

**Consecuencias.**

- Cualquier aviso de la esquina se abre en dos toques.
- La lista tapa parte del mapa; se cierra con su botón, con Escape o al mover el mapa.
- Con muchos avisos en la misma esquina, el círculo dibujado llega hasta unos 78 m del centro: sigue dentro de lo que ya abarca el redondeo. No cambia lo que se guarda ni lo que se envía.
- Leer cinco avisos vecinos en la computadora son seis clics y ningún vuelo; si están en distritos distintos, el mapa sí vuela a cada uno.
- Al cerrar un aviso que ya se veía, el mapa queda como estaba y no en zoom 17 (cambia en parte ADR-145).
- Al cerrar, el foco va a la fila del último aviso leído.
- En el teléfono se ven a la vez el punto, la descripción y el 105, 116 y 106; confirmar o denunciar puede pedir subir la ficha. A media altura una descripción larga se corta en dos o cuatro renglones.
- Cerrar una ficha entera arrastrando son dos gestos; con Escape, «Atrás», la X o tocando fuera sigue siendo uno.

**Costo de revertir.** Bajo: es presentación; no cambia datos guardados ni el contrato con el servidor.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `src/lib/mapa/esquina.ts`, `src/lib/mapa/esquina.test.ts`, `src/components/mapa/ListaDeEsquina.tsx`, `src/lib/geo.ts`, `src/lib/mapa/recorrido.ts`, `src/lib/mapa/recorrido.test.ts`, `src/lib/mapa/camara.ts`, `src/components/reportes/HojaDetalleBajoDemanda.tsx`, `src/components/reportes/HojaDetalle.tsx`, `src/components/reportes/media-hoja.test.ts`

> **Necesita decision humana:** José: en un teléfono real, tocar un grupo de una sola esquina y decidir si la lista se entiende y si está bien que tape parte del mapa. Abrir un aviso desde la lista y decidir si la media altura basta o si «Yo también lo vi» debe quedar siempre a la vista. En la computadora, leer cinco avisos con «Siguiente» y decidir si el mapa se mueve cuando debe. Falta probarlo en Safari y con lector de pantalla.

---

## ADR-152

### Los sismos del IGP se ofrecen cuando hay servidor, aunque los avisos sigan en cada teléfono

`2026-12-27` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** La puesta en marcha (docs/DIA-26.md, paso 8) publica la versión nueva con BACKEND_URL y NEXT_PUBLIC_REGISTRO_MODO=simulado, y deja los avisos compartidos para después. CONFIG.haySismos solo miraba ese modo: con el servidor puesto y respondiendo /api/sismos, Inicio perdía la alarma de sismos y su frase, que la app pública sí tiene hoy. Se comprobó compilando la app con esas variables.

**Alternativas descartadas.**

- *Poner NEXT_PUBLIC_REGISTRO_MODO=api en el mismo paso* — Encendería los avisos compartidos a la vez que el servidor. La guía los separa para que José lo decida aparte y cada cambio se pueda deshacer solo.
- *Otra variable NEXT_PUBLIC_ que José marque a mano* — Es un paso más que se puede olvidar o contradecir a BACKEND_URL.
- *Mostrar siempre los sismos y avisar si /api/sismos no existe* — Sin servidor, la portada y los metadatos prometerían algo que no funciona.

**Decision.** next.config.ts fija al construir HAY_BACKEND: «1» si hay BACKEND_URL y vacía si no. CONFIG.haySismos es verdadero con HAY_BACKEND=1 o con el modo «api», que es el caso de Ensayo (sin BACKEND_URL, ADR-124). Dónde viven los avisos lo sigue diciendo solo CONFIG.modoRegistro.

**Consecuencias.**

- Al publicar el paso 8, Inicio conserva la alarma de sismos y los textos que la mencionan.
- El navegador puede saber si hay backend, pero no su dirección.
- Poner o quitar BACKEND_URL cambia los textos solo al volver a construir, igual que el reenvío.
- Si el servidor se cae, la app sigue ofreciendo los sismos y dice que no pudo cargarlos.

**Costo de revertir.** Bajo: una línea en src/lib/config.ts y otra en next.config.ts.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `next.config.ts`, `src/lib/config.ts`, `src/app/textos-por-modo.test.ts`, `docs/DIA-26.md`

> **Necesita decision humana:** José: confirmar que al publicar el paso 8 los vecinos deben seguir viendo la alarma de sismos de Inicio, aunque los avisos compartidos se enciendan después.

---

## ADR-153

### Cinco conexiones por instancia, y lo que el servidor no alcanza a atender recibe enseguida un mensaje claro

`2026-12-27` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** La base de producción (db-g1-small) admite 50 conexiones y PostgreSQL reserva 3 para superusuarios. El servicio abría hasta 10 por instancia y, al desplegar, conviven dos revisiones de hasta 3 instancias: 60. En una prueba local con ese límite, dos versiones solapadas ya recibían rechazos de la base (53300) con 2000 teléfonos, y el vecino leía «Algo salió mal». Además, si miles de vecinos abren la app a la vez, por ejemplo tras un sismo, más de la mitad de las peticiones pasaba 10 segundos en cola y la app culpaba a la conexión del vecino.

**Alternativas descartadas.**

- *Subir max_connections en Cloud SQL* — El cuello de botella es el procesador de la base, no las conexiones: con más conexiones respondía igual o más lento, y cada una gasta memoria de una base de 1,7 GB.
- *Pasar a una base con procesador propio* — Admite 100 conexiones, pero cuesta más cada mes y sin límites de espera el mismo problema vuelve con más vecinos. Queda como el paso siguiente si el uso real lo pide.
- *Un agrupador de conexiones (PgBouncer) delante de la base* — Es otra pieza que pagar y vigilar para un máximo de seis instancias.
- *Solo bajar las conexiones por instancia* — Evita el rechazo de la base, pero deja la cola de 10 segundos sin explicación.

**Decision.** Cada instancia abre como máximo 5 conexiones, espera 3 s por una libre y corta a los 5 s una consulta o una transacción detenida. Terraform acepta hasta 4 instancias, y una prueba comprueba que dos revisiones completas quepan en 47 conexiones. Cada instancia atiende 100 peticiones a la vez y responde a las demás, sin tocar la base, 503 servicio_ocupado: «Hay muchos vecinos conectados a la vez. Intenta de nuevo en un momento.»; lo mismo cuando la base no da abasto. Cloud Run deja entrar 250 por instancia para que ese mensaje lo dé la API y no una cola de Google. Los sismos se entregan siempre, porque salen de la memoria. La app distingue «la red de vecinos tarda» de «revisa tu conexión».

**Consecuencias.**

- Con el servicio lleno, parte de los avisos y ubicaciones del Círculo no se actualiza hasta la siguiente consulta (de 20 a 60 segundos).
- Publicar también puede recibir ese mensaje; el borrador se conserva y se puede reintentar.
- Mientras el servicio está lleno, las consultas de sismos no gastan cupo por IP.
- Una consulta que tarde más de 5 segundos se cancela. Las migraciones no usan este límite.
- La cantidad de vecinos que aguanta la base real es una estimación hasta medirla en Google Cloud.

**Costo de revertir.** Bajo: son cuatro valores y un control en la API; no cambia datos guardados.

**Sirve a.** Implementacion tecnica, Problema e impacto

**Evidencia en el codigo.** `backend/src/conexiones.test.ts`, `backend/src/db/postgres.ts`, `backend/src/config.ts`, `backend/src/app.ts`, `infra/terraform/main.tf`, `infra/terraform/variables.tf`, `src/lib/registro/api.test.ts`

> **Necesita decision humana:** José: decidir si te parece bien que, con el servicio lleno, la app pida reintentar en vez de dejar esperando, y si el texto se entiende. Al abrir al público, mirar en Cloud Run cuántas respuestas 503 salen: si son frecuentes en días normales, toca una base con procesador propio.

---

## ADR-154

### Los filtros del Mapa van en una sola fila, con la fecha en un botón

`2026-12-27` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** ADR-043 puso la fecha en una segunda fila, debajo del tipo de aviso. En un celular, las dos filas, los controles y los créditos dejaban libre el 25 % del mapa a 360×640 y el 13 % a 320×568, medido como el rectángulo más grande sin nada encima (mejora 1 de la revisión del Mapa). Al abrir, un grupo podía quedar debajo de un filtro, donde no se puede tocar (V2-107).

**Alternativas descartadas.**

- *Dejar las dos filas* — Es lo que más tapa el mapa en un celular, y la fecha se cambia menos que el tipo.
- *Tipos y fechas en la misma tira que se desliza* — Son dos elecciones distintas: mezcladas no se sabe cuál es cuál, y la fecha elegida quedaría fuera de la vista.
- *Un menú de Base UI o un <select> nativo para la fecha* — El menú descarga más código para cuatro opciones, y el select no deja ver las opciones con el estilo de la app. Los chips que ya había sirven igual dentro de un panel.
- *Alejar el primer encuadre hasta que entren todos los avisos* — Probado: a 360×640 los tres grupos de Lima se juntaban en uno solo, que no dice dónde pasa algo.

**Decision.** José aprobó el 27/12/2026 una sola fila de filtros con la fecha en un botón; en ese punto cambia ADR-043. Los tipos van en una tira que se desliza (dedo, rueda o teclado) y difumina el borde por donde sigue. Al final de la fila, un botón dice la fecha elegida y abre las cuatro opciones de siempre: se elige en dos toques, y se cierra al elegir, con Escape, tocando fuera o al salir con Tab. Con una fecha distinta de «Siempre» lleva la marca. Si el mapa mide 14 rem de ancho o menos (letra muy grande), el botón baja a una segunda fila. Ahí se quita «Ver mi ubicación», que hace lo mismo que el botón redondo. En los dos mapas, el zoom y la brújula van al primer sitio de una lista que no toca los filtros ni el botón redondo, medidos en la pantalla (`repartir`); con la fecha en su propia fila, el primero es a su lado. Mientras los créditos abiertos tapan la brújula, esta se esconde, para que tocarla no abra un enlace. Las pastillas de abajo («Ver todos» y las de ubicación) ocupan lo que dejan los filtros: si falta alto, bajan en vez de taparlos, y la de ubicación aproximada, que solo informa, se esconde de pie con menos de 17,5 em de alto de pantalla. Con menos de 120 px de alto libre, el primer encuadre se aleja un nivel más. El zoom y la brújula suben al sitio que dejó la segunda fila. El primer encuadre y «Ver todos» descuentan también la columna de controles y los créditos de dos renglones; los avisos de la orilla entran si basta alejarse medio nivel. Si no entran todos los avisos pero sí sus grupos, el mapa se centra en los grupos, sin alejarse. Si no caben las cuatro fechas (letra grande, teléfono acostado), se abren con la elegida a la vista y se difumina el borde por donde sigue la lista. «Sentido» solo sale si en el periodo elegido queda algún aviso así, porque ya no se reporta a mano (ADR-042); si estaba elegido y no queda ninguno, el filtro vuelve a «Todo».

**Consecuencias.**

- Mapa libre a 360×640: de 25 % a 48 %, y de 30 % a 58 % cuando ya se conoce la ubicación, porque se va el botón «Ver mi ubicación». A 320×568: de 13 % a 31 %, y a 33 % con ubicación.
- A 320×568 no se llega a la meta de 40 %: los créditos ocupan dos renglones (88 px). Sin ellos serían 41 % con ubicación.
- Cambiar la fecha cuesta un toque más que antes.
- A 360 px se ven enteros «Todo» y casi todo «Actividad»; a los otros dos tipos se llega deslizando, igual que antes.
- Al abrir el Mapa a 360×640 y a 640×360, con 60 avisos de prueba repartidos por Lima, todos los grupos se pueden tocar en su centro, aunque alguno roza un filtro o los créditos. No es una garantía para cualquier reparto de avisos.
- A 320×568, con esos mismos avisos, el grupo del sur abre bajo los créditos y otros dos se ven en parte: quedan 128 px de alto libre y los grupos ocupan 178 entre sus centros. Se llega a ellos arrastrando el mapa o por la lista.
- Con la letra al doble, el mapa libre pasa de 13 % a 22 % a 320×568 y de 10 % a 34 % a 360×640. A cambio, en esos dos tamaños Lima abre en un solo grupo, que sí se puede tocar.

**Costo de revertir.** Bajo: es presentación. Se vuelve a poner el grupo de fechas como segunda fila y se corrige desde dónde bajan los controles.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `src/components/mapa/FiltroFecha.tsx`, `src/components/mapa/filtro-fecha.test.ts`, `src/components/mapa/MapaReportes.tsx`, `src/lib/mapa/controles.ts`, `src/components/mapa/observarReparto.ts`, `src/lib/mapa/encuadre.ts`, `src/app/globals.css`

> **Necesita decision humana:** José: ya aprobaste la fila única con la fecha en un botón. Falta que la pruebes en un teléfono real y decidas si se nota que hay más tipos hacia la derecha. Siguen sin decidir los créditos plegables, que son lo que falta para la meta a 320×568, y dejar un solo control de ubicación, que a 360×640 daría 58 % también antes de ubicarse.

---

## ADR-155

### Leer se cuenta por persona y no por dirección de internet; avisos y sismos salen de la memoria

`2026-12-27` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** La API contaba 120 lecturas por minuto por dirección IP, y en el Círculo 120 consultas y 60 envíos. Muchos vecinos pueden salir a internet con la misma dirección: el wifi de un edificio o de un mercado, o datos móviles cuando la operadora reparte una dirección entre varios clientes (CGNAT). En el navegador, un teléfono con la app a la vista pide 1 vez por minuto los avisos y 1 vez cada dos los sismos, y con el Círculo suma 3 consultas por minuto por cada persona que ve y 3 envíos por cada una a la que comparte. Con eso cabían 80 teléfonos por dirección mirando Inicio o el Mapa, y 10 o 6 compartiendo con dos o tres personas. Tras un sismo un barrio entero podía leer «Demasiadas solicitudes». No encontramos una cifra pública de cuántos clientes comparten dirección en el Perú.

**Alternativas descartadas.**

- *Solo subir el tope por IP* — Cualquier número sería una apuesta sobre cuántos vecinos comparten dirección, y cada lectura seguiría escribiendo un contador en la base.
- *Quitar los límites de lectura* — Un solo equipo podría pedir la lista de avisos sin parar: ocupa el servidor y se paga cada respuesta que sale.
- *Guardar la respuesta en la red de Vercel* — La lista dice cuáles avisos son míos y cuáles confirmé: guardarla fuera de la API obliga a separar esos datos y cambiar la app. Queda como paso siguiente si el uso lo pide.
- *Un almacén de contadores compartido (Redis)* — Da una cuenta exacta entre instancias, pero es otro servicio que pagar y vigilar para frenar abusos de lectura.

**Decision.** Con sesión, cada persona tiene su propio cupo de lectura: 60 por minuto para avisos y sismos juntos, 60 para consultar el Círculo y 30 para enviar, y todas las sesiones de una misma IP comparten un tope de 10 000. Sin sesión solo se conoce la IP: 1200 lecturas por minuto. Los topes de lectura por IP se cuentan en la memoria de cada instancia y no en la base. La lista de avisos se lee de la base una vez cada 2 segundos y se reparte a todos; lo propio de cada quien se agrega al responder. Tras publicar, confirmar, denunciar o borrar, la app pide durante 10 segundos la lista recién leída. Publicar, confirmar, denunciar, borrar y los datos propios conservan su tope bajo por IP, pero primero se cuenta a la persona: quien insiste ya no gasta el cupo de quienes comparten su dirección. Si una instancia atiende demasiadas peticiones a la vez, los avisos ya no se rechazan, igual que los sismos; si la base no responde, sí. Cambia en parte ADR-153.

**Consecuencias.**

- Un aviso de otra persona puede tardar hasta 2 segundos más en aparecer, o en dejar de mostrarse si se oculta o se borra.
- Cada instancia cuenta lo suyo: con 3 instancias, el tope real por IP de las lecturas puede ser el triple. El cupo por persona del Círculo sigue en la base y es exacto.
- Más de 800 teléfonos sin sesión mirando Inicio o el Mapa detrás de una misma dirección, o más de unos 500 con sesión y el Círculo abierto con tres personas, pueden volver a ver el rechazo.
- Publicar sigue limitado a 30 por minuto por IP: tras un sismo, el vecino número 31 de una misma dirección espera hasta un minuto para publicar.
- Leer avisos y sismos ya no escribe en la base.

**Costo de revertir.** Bajo: son valores de configuración, un contador y una lista en memoria; no cambia datos guardados.

**Sirve a.** Implementacion tecnica, Problema e impacto

**Evidencia en el codigo.** `backend/src/limites-compartidos.test.ts`, `backend/src/config.ts`, `backend/src/http/cupos.ts`, `backend/src/http/memoria-corta.ts`, `backend/src/app.ts`, `src/lib/registro/api.ts`

> **Necesita decision humana:** José: decidir si 30 publicaciones por minuto por dirección alcanza cuando muchos vecinos la comparten. No se subió porque ese tope frena avisos falsos. Al abrir al público, mirar cuántas respuestas 429 salen y en qué rutas.

---

## ADR-156

### Un contacto guardado solo con su teléfono no tiene ubicación, y una posición inventada no suena en el teléfono

`2026-12-27` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** La ficha de un contacto agregado a mano traía el interruptor «Comparte su ubicación». Al encenderlo, la app inventaba un punto en Lima, lo cruzaba con avisos reales y podía notificar «Reporte cerca de Rosa» sin decir que era una prueba. ADR-046 ya dejaba el movimiento simulado solo para los contactos de demostración.

**Alternativas descartadas.**

- *Dejar el interruptor y decir en la notificación que es una prueba* — Una familia no necesita ver a alguien donde no está, ni siquiera rotulado.
- *Mostrar el interruptor solo con datos de demostración también para los agregados a mano* — Quien guardó a una persona real seguiría pudiendo ponerla en un punto inventado.
- *Que «Enviarle un código» cree un segundo contacto* — Quedaría la misma persona dos veces en el círculo.

**Decision.** Solo tienen ubicación los contactos vinculados por un código y los de demostración. Un contacto agregado a mano muestra «Solo guardaste su teléfono» y un botón para enviarle un código; al generarlo, ese mismo contacto pasa a vinculado. El punto inventado que ya estuviera guardado se quita al abrir el Círculo, sin borrar el contacto. Los avisos de contactos de demostración se ven en la pantalla, pero no mandan notificaciones al teléfono (cambia ADR-101 solo en la demostración).

**Consecuencias.**

- Ningún aviso ni punto del mapa sale de una posición inventada de una persona agregada a mano.
- Con datos de demostración ya no se puede enseñar la notificación del teléfono con un contacto sembrado: hace falta un vínculo de verdad.
- Quien volviera a una versión anterior podría encender otra vez el interruptor; al actualizar, el punto se vuelve a quitar.

**Costo de revertir.** Bajo: devolver el interruptor y la notificación; los puntos quitados eran inventados y no se pierde ningún dato real.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `src/lib/circulo.ts`, `src/lib/circulo-repositorio.ts`, `src/components/circulo/PanelCirculo.tsx`, `src/components/proveedores/CirculoProvider.tsx`, `src/lib/circulo.test.ts`

---

## ADR-157

### Al reintentar un envío sin respuesta, la app recibe el aviso que ya se publicó y no crea otro

`2026-12-28` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Con una conexión inestable, el servidor puede guardar el aviso y la respuesta no llegar al teléfono. La persona tocaba «Reintentar» y leía «Ya reportaste en esta zona hace poco. Puedes volver a reportar aquí en 15 min». El aviso estaba publicado, pero nada lo decía. El servidor no tenía cómo distinguir un reintento de un aviso nuevo.

**Alternativas descartadas.**

- *Guardar el identificador del envío en una columna o tabla nueva* — Pide una migración y otra regla de borrado. La clave primaria de los avisos ya impide que haya dos iguales.
- *Que el servidor compare el contenido con el último aviso de esa persona* — Sin un identificador, dos avisos sin texto de la misma categoría se confunden y el segundo se perdería sin que nadie lo note.
- *Cambiar solo el mensaje por «puede que tu aviso ya se haya publicado»* — Deja a la persona con la duda y la obliga a buscar su aviso en el Mapa.
- *Mandar el identificador en el cuerpo del aviso* — El servidor rechaza los campos que no conoce: una app nueva con un servidor anterior no podría publicar. Una cabecera desconocida se ignora.

**Decision.** La app acompaña cada aviso con un identificador al azar en la cabecera `idempotency-key` y lo repite si reintenta. El servidor calcula el id del aviso con la persona de la sesión, ese identificador y lo que dice el aviso (categoría, texto, zona elegida a mano y foto). Si ese aviso ya existe, responde 200 con él, antes de revisar la espera de 15 minutos. Si dos envíos iguales llegan a la vez, se guarda uno y el otro recibe el mismo aviso. El punto no entra en el id. Mientras no pasen 15 minutos del último intento sin respuesta, lo que la app ofrece primero es «Comprobar mi aviso»: repite ese envío tal cual salió (categoría, texto, foto, distrito, punto e identificador), esté donde esté la persona. Ahí no aplica su propia revisión de los límites, porque su lista puede traer ya el aviso: decide el servidor. La regla del id está en `src/lib/envio.ts` y la usan los dos lados: si un aviso con ese id aparece en la lista, la app dice «Tu aviso sí salió» y olvida lo escrito. Con otro texto, categoría, foto o lugar es otro aviso, y la pantalla lo dice antes de publicar. El identificador es opcional: sin él todo funciona como antes. No hace falta migración.

**Consecuencias.**

- El reintento gasta el cupo por minuto como cualquier envío, y un aviso distinto sigue esperando sus 15 minutos.
- Con el identificador de otra persona sale otro id, así que no se puede saber si ese envío existe.
- La app guarda el envío solo en memoria: si se cierra o se recarga antes de reintentar, vuelve a salir el mensaje de los 15 minutos.
- Alejarse no cambia el envío. Si la persona cambia la categoría, el texto o la foto, o pide usar su ubicación de ahora, es un aviso distinto: se le aplican los límites y nada se promete sobre el primero.
- Se haya guardado o no el primer intento, el aviso queda con el punto donde se mandó. Si no se había guardado, sale con la hora en que se comprueba, hasta 15 minutos después del último intento.
- Si la persona borra el aviso desde otra pestaña u otro teléfono y luego toca «Reintentar», se publica de nuevo: evitarlo exige guardar rastro de lo borrado, y se prefirió que borrar no deje ninguno. En la misma pestaña no pasa, porque al borrar ese aviso se olvida también lo que quedó a medio enviar.
- La duda se aclara solo si el envío se publica o si su aviso aparece en la lista. Ningún fallo la borra, tampoco «Ya reportaste en esta zona», que puede venir de ese mismo aviso. Pasados los 15 minutos la app pide buscarlo en el Mapa antes de publicar, porque entonces sí saldría otro.
- Con un envío en duda, entrar en Reportar, Mapa o Cuenta lee la lista en el momento, como mucho una vez cada 10 segundos por intento. Sin duda no hay lecturas de más.
- La foto se limpia y se reduce una sola vez, al elegirla, y su identificador sale de sus bytes: el reintento manda el mismo. Volver a elegirla puede dar otro.
- La respuesta del reintento no dice a qué otros avisos confirmó; la app lo ve al volver a leer la lista.

**Costo de revertir.** Bajo: se deja de mandar la cabecera y el servidor vuelve a usar un id al azar; los avisos guardados no cambian.

**Sirve a.** Implementacion tecnica, Problema e impacto

**Evidencia en el codigo.** `backend/src/reintento.test.ts`, `backend/src/db/postgres.test.ts`, `backend/src/http/envio.ts`, `backend/src/app.ts`, `src/lib/registro/api.ts`, `src/lib/registro/api.test.ts`, `src/lib/envio.ts`, `src/lib/flujo-reporte.ts`

---

## ADR-158

### Enviar otro código reutiliza el contacto y da de baja el vínculo anterior

`2026-12-28` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Si el código vencía, se perdía o la otra persona dejaba de compartir, el contacto quedaba sin salida y «Quiero ver a alguien» creaba otro igual (V2-132).

**Alternativas descartadas.**

- *Generar siempre un código nuevo, también con uno vigente* — El enlace que ya se envió dejaría de servir sin necesidad.
- *Ofrecerlo también con «Sin señal»* — La persona puede seguir compartiendo con la app cerrada y se la cortaría por error.
- *Borrar el contacto y crear otro* — Se perderían el nombre, el teléfono, la relación y el radio.

**Decision.** Con el código vigente y sin aceptar se vuelve a mostrar el mismo. Vencido, cortado o con su plazo acabado, «Enviarle otro código» conserva el contacto. El vínculo anterior se revoca en el canal solo después de registrar el nuevo, y las lecturas se aplican por vínculo, no por contacto.

**Consecuencias.**

- Si falla el registro, el contacto queda como estaba.
- La revocación es de mejor esfuerzo: si esa llamada falla, no se reintenta.
- Desde el 2026-12-31, al acabar el plazo el punto sale del mapa y el botón aparece a esa misma hora. Antes el punto podía verse hasta 15 minutos más, y el botón esperaba a que saliera.
- «Quitar del círculo» sigue borrando solo en el teléfono, sin revocar en el canal: esta decisión no lo cambia.

**Costo de revertir.** Bajo: quitar los botones y la revocación; no cambia el formato de nada guardado.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `src/lib/circulo-invitacion.ts`, `src/lib/circulo-invitacion.test.ts`, `src/components/proveedores/CirculoProvider.tsx`, `src/components/circulo/VincularCirculo.tsx`

---

## ADR-159

### Con una ubicación imprecisa se dice el margen y no se afirma la distancia a una persona

`2026-12-28` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** El sobre del Círculo ya traía el margen del punto, pero ninguna pantalla lo usaba: con ±5 km la familia veía «a 60 m» (V2-118). Hospitales e Inicio daban distancias sin decir que el punto era impreciso o viejo (V2-122).

**Alternativas descartadas.**

- *Mostrar el margen junto a la distancia* — «A 60 m» y «puede fallar por 5 km» se contradicen; el Mapa ya calla la distancia con margen amplio.
- *No avisar de reportes cercanos con margen amplio* — Cambiaría cuándo suena un aviso, que es otra decisión.

**Decision.** Desde 500 m de margen (el umbral del Mapa) la tarjeta del contacto, sus avisos y la notificación dicen «puede fallar por unos X» sin distancia. Hospitales conserva las distancias y dice antes el margen y, si el GPS se cortó, que salen del último punto conocido. El consentimiento ya no promete una «ubicación exacta»: dice que se ve sin redondear, tan precisa como la dé el teléfono.

**Consecuencias.**

- El radio de los avisos se sigue midiendo desde el punto, aunque sea impreciso.
- La política de privacidad y su resumen siguen diciendo «ubicación exacta» para distinguirla del redondeo de los avisos.

**Costo de revertir.** Bajo: quitar las frases.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `src/lib/margen-ubicacion.ts`, `src/components/circulo/PanelCirculo.tsx`, `src/components/emergencia/HospitalesCercanos.tsx`, `src/lib/circulo-compartir.ts`, `src/components/circulo/codigo-y-margen.test.ts`

> **Necesita decision humana:** José: revisar la frase que se lee antes de aceptar compartir («verá tu ubicación sin redondear, tan precisa como la dé tu teléfono»). La privacidad sigue diciendo «ubicación exacta»; no se tocó.

---

## ADR-160

### «Atrás» en el paso 2 de Reportar vuelve al paso 1

`2026-12-28` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Los pasos no entraban en el historial: «Atrás» salía de Reportar y el borrador se olvidaba (V2-120).

**Alternativas descartadas.**

- *Guardar el borrador al salir de Reportar* — El texto y la foto quedarían en el teléfono después de irse. ADR-178 lo revisa: siguen un rato, solo en memoria.
- *Una ruta o un parámetro por paso* — Cambiaría las direcciones de la app para un solo salto.

**Decision.** Al entrar al paso 2 se deja una entrada de historial sobre la misma dirección; «Atrás» la consume y vuelve al paso 1 con el texto y la foto. Volver con un botón retira la entrada.

**Consecuencias.**

- Desde el paso 2, salir de Reportar con «Atrás» toma un toque más.
- Tras publicar, «Atrás» deja Reportar listo para un aviso nuevo.

**Costo de revertir.** Bajo: quitar la entrada de historial.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `src/lib/atras-reporte.ts`, `src/lib/atras-reporte.test.ts`, `src/components/reportar/FlujoReporte.tsx`

---

## ADR-161

### Los nombres de distrito esquivan los grupos del Mapa sin salir de su zona

`2026-12-28` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Los grupos se dibujaban encima de los nombres de distrito, que quedaban pisados e ilegibles justo donde hay más avisos.

**Alternativas descartadas.**

- *Ocultar el nombre cuando choca, sin moverlo* — A 1280×800 y nivel 10, en la misma vista, se leían 15 nombres; corriéndolos un poco, 19.
- *Moverlo a cualquier lado del grupo, también a la izquierda y a la derecha* — Salían más nombres, pero a 390×844 y nivel 10 la mitad quedaba más cerca de otro distrito que del suyo.
- *Correrlos todos lo mismo, arriba o abajo* — Con Lima entera, Barranco quedaba en Chorrillos y Bellavista en La Perla: un nombre que parece del vecino es peor que uno oculto.

**Decision.** Los grupos guardan su sitio en el mapa. Un nombre de distrito que choca con uno prueba un poco más abajo o más arriba y, si no cabe, no sale hasta acercar el mapa. Cada nombre se corre solo mientras su medio siga más cerca de su distrito que de cualquier otro, así que al acercar puede correrse más. De lejos también esquivan los avisos sueltos.

**Consecuencias.**

- Ningún nombre queda debajo de un grupo, y un grupo nunca se esconde por un nombre.
- De lejos, algún distrito con un grupo encima no muestra su nombre; el buscador lo encuentra siempre. A 360×640 con Lima entera se leen 8 nombres en vez de 10.
- «Su distrito» es el punto central de la lista de la app, no el límite real: en un distrito muy irregular puede fallar.
- Los nombres del mapa base no se corren: si chocan con un grupo, se ocultan.

**Costo de revertir.** Bajo: volver a ignorar el sitio de los grupos y quitar los corrimientos.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/lib/mapa/nombres.ts`, `src/lib/mapa/nombres.test.ts`, `src/components/mapa/mapcn/mapa.tsx`, `src/components/mapa/mapa-maplibre.test.ts`

---

## ADR-162

### El canal dice por qué un código del Círculo ya no sirve y la app deja de insistir

`2026-12-28` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Con el código vencido, dado de baja o usado por otro teléfono, quien compartía leía «revisa tu conexión», se reintentaba cada 20 s y al aceptar uno nuevo quedaban dos renglones iguales (V2-140). Dos de los tres casos responden con el mismo 403 «prohibido».

**Alternativas descartadas.**

- *Guiarse por el texto del mensaje* — Es para la persona y puede cambiar sin aviso.
- *Guiarse por el 403 o el 410* — No distingue los casos, y un intermediario también puede responder 403.
- *Un código de error nuevo para cada caso* — Una app anterior no los conocería.
- *Retirar el renglón viejo con solo aceptar otro del mismo alias* — El alias lo puede copiar cualquiera: un código ajeno cortaría uno que funciona.

**Decision.** El error de escritura del buzón agrega «motivo»: invitacion_vencida, token_invalido o revocado. Con uno de ellos el teléfono anota el permiso, deja de enviar con él y lo muestra aparte, con qué pasó y qué hacer. Al aceptar un código salen solo los del mismo alias que ya se sabe que no sirven. Sesión vencida, límites y fallos del servidor se reintentan como antes.

**Consecuencias.**

- Una app anterior ignora el campo. Con un servidor anterior, la app nueva reintenta como antes.
- Si la persona acepta el código nuevo antes de que un envío descubra que el viejo no sirve, el viejo queda aparte hasta que lo quite.
- Un buzón que nadie reclamó no se da de baja: si aún no vence, quien aceptó ese código puede escribir en él aunque el otro ya use uno nuevo.

**Costo de revertir.** Bajo: quitar el campo del error y la marca del permiso; lo guardado sigue leyéndose.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/api/contrato.ts`, `backend/src/circulo.test.ts`, `src/lib/circulo-canal.test.ts`, `src/lib/circulo-publicador.test.ts`, `src/lib/circulo-vinculos.test.ts`

> **Necesita decision humana:** Cambia la respuesta de la API: el servidor y la app deben desplegarse con este campo para que se note.

---

## ADR-163

### El aviso y todas sus confirmaciones se guardan en una sola escritura

`2026-12-28` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Un aviso confirma a los de la misma categoría a menos de 300 m y 30 minutos, y ellos lo confirman a él (ADR-014). Cada confirmación era una escritura aparte, y todas esperan el mismo turno para no romper el registro encadenado: el aviso número 50 de una cuadra hacía 99. En una prueba local con 500 vecinos y una demora simulada de unos 15 ms por escritura, 50 avisos de sismo en la misma cuadra sumaban unas 2500 escrituras: los últimos esperaban de 6 a 10 segundos, la app se rendía y, con el Círculo abierto, otras peticiones recibían «Hay muchos vecinos conectados a la vez». Pasa igual con más instancias, porque el turno está en la base. Es justo lo que ocurre tras un sismo. Con este cambio, la misma prueba da 38 ms en vez de 9 segundos (percentil 95 de publicar).

**Alternativas descartadas.**

- *Subir las conexiones o las instancias* — Todas esperan el mismo turno en la base: con dos instancias fallaba igual.
- *Guardar las confirmaciones después de responder* — La persona no vería cuántos vecinos lo confirmaron, y Cloud Run casi no da procesador fuera de una petición: se podrían perder.
- *Poner un tope de confirmaciones automáticas por aviso* — Cambia una regla que la gente ve, el número de vecinos que lo confirmaron. Queda como paso siguiente si un barrio entero publica a la vez.
- *Quitar las confirmaciones del registro encadenado* — Cambia lo que el registro promete (ADR-105).

**Decision.** `insertarReporte` recibe los avisos que coinciden y guarda, en una sola transacción, el aviso, todas sus confirmaciones y sus entradas del registro. Usa la misma cantidad de consultas con dos vecinos que con doscientos. Las entradas, su orden y su codificación son los mismos de antes: el registro anterior sigue siendo válido y no hace falta migración. Con el turno tomado se vuelve a mirar cada aviso: si ya se borró o quedó oculto, no se confirma ni confirma.

**Consecuencias.**

- El aviso y sus confirmaciones se guardan todos o ninguno: antes, un corte a la mitad dejaba confirmaciones sueltas.
- Qué avisos coinciden se decide con el turno de escritura ya tomado (ADR-166).
- Las confirmaciones siguen creciendo con el cuadrado de los avisos: 200 en una cuadra y en media hora son unas 40 000 filas. Se escriben rápido, pero ocupan espacio.
- El botón «Yo también lo vi» no cambia: es una sola confirmación.

**Costo de revertir.** Bajo: volver al bucle en la ruta de publicar; lo guardado no cambia.

**Sirve a.** Implementacion tecnica, Problema e impacto

**Evidencia en el codigo.** `backend/src/db/postgres.ts`, `backend/src/db/postgres.test.ts`, `backend/src/app.ts`, `backend/src/antisybil-servidor.test.ts`

---

## ADR-164

### La lista de avisos solo viaja cuando cambió, y de la base solo sale lo que cambió

`2026-12-28` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Cada app a la vista pide la lista de avisos cada minuto. Con 300 avisos son 206 KB, aunque nada haya cambiado: 12 MB por persona y por hora. El servidor, además, relee la lista entera de la base cada 2 segundos mientras alguien pregunte: 145 KB cada vez, hasta 260 MB por hora, y el plan gratuito de Ensayo incluye 5 GB al mes. Con hasta 500 avisos por categoría (ADR-170) cada relectura son 677 KB: tras un sismo, con un aviso nuevo por segundo, saldrían de la base más de 3 GB por hora.

**Alternativas descartadas.**

- *Solo comprimir la respuesta* — Baja de 206 a entre 35 y 55 KB, pero se sigue mandando todo cada minuto y no cambia nada entre el servidor y la base. Se usa además, para cuando la lista sí cambió.
- *ETag, If-None-Match y 304* — Vercel documenta que puede quitar If-None-Match antes de llamar a una función, que es como corre Ensayo, y no dice qué hace al reenviar a otro servidor.
- *Mandar solo los avisos nuevos* — Hay que contar también borrados, ocultos y confirmaciones nuevas. Con 300 avisos ahorra unos 40 KB más por cada cambio, a cambio de que un error deje a la vista un aviso borrado.
- *Usar la cabeza del registro como versión de la base* — Ocultar un aviso por denuncias no entra en el registro: seguiría a la vista.
- *Releer la lista cada 10 segundos cuando es grande* — Quien publica necesita una lista recién leída, y con un aviso por segundo esas lecturas solas suman más de 2 GB por hora. Además, los avisos nuevos y los ocultos tardarían más en notarse justo tras un sismo.
- *Traer solo los avisos con secuencia mayor que la última vista* — No dice qué se borró, se ocultó o se confirmó: haría falta otra regla para cada caso.

**Decision.** La respuesta de `GET /api/reportes` lleva `version`, una huella de la lista tal como la ve quien pregunta. La app la devuelve en `&version=` y, si coincide, recibe `sinCambios` en vez de la lista. El servidor pregunta primero a la base si algo cambió, con la cabeza del registro y la marca de escritura (`xmin`) de cada aviso, y si es así pide una huella por grupo de avisos: se reparten en 256 grupos según su identificador, y solo se leen de nuevo los grupos cuya huella cambió. Cada instancia hace una sola de estas lecturas a la vez: quienes publican mientras tanto comparten la siguiente. El contenedor comprime la lista con gzip para quien lo acepte.

**Consecuencias.**

- Si nada cambió, la app baja 0,6 KB en vez de 206 y de la base salen 0,1 KB en vez de 145.
- Un aviso borrado, oculto o confirmado se ve en los demás teléfonos en el mismo tiempo que antes: la base se sigue consultando cada 2 segundos como máximo.
- La huella sale de lo que ve cada persona (`esMio`, `corroboradoPorMi`): la versión de una cuenta nunca da por buena la lista de otra. La respuesta sigue sin poder guardarse en cachés.
- Una app anterior no manda versión y recibe la lista entera; un servidor anterior no la devuelve y la app sigue pidiéndola entera.
- Justo después de un sismo la lista cambia todo el tiempo: hacia los teléfonos ahí ahorra la compresión, no la versión; cada uno baja la lista entera una vez por minuto.
- Medido en local con dos instancias, 1500 avisos en la lista y 60 publicaciones por minuto: con muchas confirmaciones, de unos 5 a 0,16 GB por hora; con 240 por minuto, 0,7 GB por hora.
- Cada cambio cuesta dos consultas cortas más: la de las huellas, de unos 16 ms y 10 KB con la lista llena, y otra vez la versión, para notar lo que cambió mientras se leía.
- Borrar a mano una fila de `corroboraciones` en la base, sin pasar por la API, no se nota hasta el siguiente cambio.

**Costo de revertir.** Bajo: dejar de mandar `version` devuelve el comportamiento anterior. No hay migración.

**Sirve a.** Implementacion tecnica

**Evidencia en el codigo.** `src/lib/api/contrato.ts`, `src/lib/registro/api.ts`, `backend/src/app.ts`, `backend/src/db/postgres.ts`, `backend/src/lista-version.test.ts`, `backend/src/lista.ts`, `backend/src/http/memoria-corta.ts`, `backend/src/db/postgres.test.ts`

---

## ADR-165

### Un permiso del Círculo que sirve no se reemplaza con otra clave

`2026-12-28` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Faltaba la regla para un código cuya id ya está guardada en el teléfono pero cuya clave es distinta (V2-146). Además, dos renglones con el mismo alias eran iguales a la vista (V2-147).

**Alternativas descartadas.**

- *Guardar los dos permisos con la misma id* — La lista, el corte y los envíos van por la id: se mezclarían.
- *Reemplazar tras una confirmación* — Cada código nuevo trae id y clave propias: no hay caso legítimo que pedir.
- *Rechazar también cuando el guardado ya no sirve* — No protege nada y dejaría a la persona sin poder aceptar.

**Decision.** Antes de reemplazar un permiso se compara la clave. Con la misma clave se renueva el plazo. Con otra, mientras el guardado sirva, el código no se acepta y la persona lee por qué; si ya se sabe que no sirve, se reemplaza. Antes de aceptar se avisa si ya se comparte con alguien del mismo alias, y los renglones con nombre repetido dicen cuándo se aceptaron.

**Consecuencias.**

- Un permiso que se dejó de compartir sigue sin poder reabrirse, como antes.
- La lista de contactos de quien observa no cambia: solo crece con códigos que genera esa persona, cada uno con id y clave nuevas.

**Costo de revertir.** Bajo: es una regla de la app; no cambia lo guardado ni la API.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/circulo-vinculos.ts`, `src/lib/circulo-vinculos.test.ts`

> **Necesita decision humana:** Regla de seguridad del Círculo: confirmar que rechazar el código es lo que se quiere.

---

## ADR-166

### Los límites y las coincidencias se deciden con el turno de escritura tomado

`2026-12-29` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Tras un sismo muchos vecinos publican lo mismo en el mismo instante. El servidor buscaba los avisos cercanos antes de esperar su turno para escribir, así que dos avisos simultáneos no se veían y no se confirmaban. El número de vecinos que lo confirmaron, lo que más sirve a quien mira, salía más bajo de lo real: en una ráfaga local de 50 avisos en 2 segundos de 2450 confirmaciones faltaban de 2 a 4 con la base desocupada y de 338 a 444 con la PC cargada, cuando la espera por el turno es larga.

**Alternativas descartadas.**

- *Leer antes y completar después con lo que entró mientras tanto* — La regla se aplicaría dos veces y por dos caminos. Leer una sola vez, con el turno tomado, es más simple y no tarda más.
- *Escribir la regla en SQL, dentro del INSERT* — Serían dos versiones de la misma regla, la de la base y la de `src/lib/antisybil.ts`, que pueden terminar distintas.
- *Repasar cada cierto tiempo y confirmar los que faltan* — Necesita un proceso aparte, y los números cambiarían minutos después de publicar.

**Decision.** `insertarReporte` recibe la política como función. Con el turno tomado, lee los avisos de la última hora que la política puede necesitar (los propios, y los ajenos dentro de un rectángulo algo mayor que el radio de confirmación), solo con los campos que mira, y le pregunta si el aviso entra y con cuáles se confirma. La regla sigue únicamente en `src/lib/antisybil.ts`. Para compararlos, la hora es la del aviso más reciente ya guardado si es posterior a la del nuevo: lo que entró mientras esperaba cuenta como anterior.

**Consecuencias.**

- Todos los que publican lo mismo a la vez se confirman entre sí, una sola vez.
- Los límites por cuenta y por zona cuentan todo lo que ya se guardó.
- Un aviso rechazado por los límites también espera su turno; el cupo de publicar por minuto acota cuántas veces.
- La lectura ocurre con el turno tomado: con 2000 avisos en una hora la base tarda cerca de 1 ms.

**Costo de revertir.** Bajo: volver a leer antes de `insertarReporte`. No hay migración y lo guardado no cambia.

**Sirve a.** Implementacion tecnica, Problema e impacto

**Evidencia en el codigo.** `backend/src/app.ts`, `backend/src/puertos.ts`, `backend/src/db/postgres.ts`, `backend/src/db/postgres.test.ts`, `src/lib/geo.ts`

---

## ADR-167

### El Mapa promete solo lo que muestra: fechas según el servidor, el tipo en cada tarjeta y brújula solo al girar

`2026-12-29` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Faltaban tres puntos de la revisión del Mapa (mejoras 1, 9 y 15). Con el servidor, «30 días» y «Siempre» mostraban lo mismo, porque la API entrega como mucho los últimos 30 días. En un celular de 390×844 la primera tarjeta quedaba cortada por la barra, y ninguna decía el tipo de aviso en palabras. La brújula ocupaba sitio con el norte ya arriba.

**Alternativas descartadas.**

- *Quitar «30 días» y dejar «Siempre»* — «Siempre» promete avisos que el servidor no entrega.
- *Dejar las cuatro fechas* — Dos opciones que muestran lo mismo hacen creer que hay avisos más viejos.
- *Que el servidor entregue todo el historial* — Cambia el contrato, el peso de la lista y cuánto tiempo se muestra un aviso: es otra decisión.
- *Sumar el tipo a la tarjeta sin quitar nada* — Con letra grande la tarjeta crece un renglón.
- *Llamar «Sismos» al filtro y a la lista del IGP* — Son datos distintos, con números distintos bajo el mismo nombre.

**Decision.** Con el servidor las fechas son «24 h», «7 días» y «30 días»; la última es la de entrada y va sin marca, porque no esconde nada. Sin servidor siguen las cuatro. En la tarjeta del Mapa va el tipo en una palabra en lugar de quién ve el aviso, que lo dice la cabecera; en «Tus avisos» de Cuenta no cambia. El filtro de sismos se llama «Sismos» y cuenta avisos de vecinos; la lista de abajo se llama «Sismos IGP». La cabecera del Mapa lleva un solo renglón. La brújula sale solo con el mapa girado. Filtrar, cambiar de lista y «Ver más» duran 180 ms, con todas las filas a la vez, y el número se anuncia al lector de pantalla. En el mapa de respaldo, un vuelo de la pantalla ya no cuenta como movido por la persona: si los avisos llegan después, se encuadran.

**Consecuencias.**

- A 390×844 la primera tarjeta se lee entera sin deslizar si su texto ocupa un renglón y no hay un distrito elegido; si no, la barra tapa su pie. Darle ese sitio achicaría el mapa en todos los teléfonos. Ninguna tarjeta crece.
- Con letra grande, «Avisos» y «Sismos IGP» se apilan si no caben en un renglón.
- Si cambia la ventana del servidor hay que cambiar el texto «30 días»: una prueba lo vigila.
- El servidor manda 500 avisos como mucho: con más en 30 días, los más viejos no se ven.

**Costo de revertir.** Bajo: son textos y reglas de la pantalla; no cambian los datos ni la API.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/mapa/filtros.ts`, `src/lib/mapa/filtros.test.ts`, `src/components/reportes/TarjetaReporte.tsx`, `src/components/mapa/ListaPorPartes.tsx`, `src/components/mapa/mapcn/mapa.tsx`, `src/lib/mapa/camara.ts`

> **Necesita decision humana:** Confirmar que con el servidor se ofrezcan tres fechas, sin «Siempre».

---

## ADR-168

### Sin cuenta, la ficha del aviso ofrece entrar con Google y vuelve al mismo aviso

`2026-12-29` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Un vecino nuevo que tocaba «Yo también lo vi» solo leía «Necesitas iniciar sesión para hacer esto», sin forma de entrar, y «Denunciar» le dejaba llenar todo el formulario antes de decirlo (V2-152).

**Alternativas descartadas.**

- *Mostrar el botón de entrar después de intentar confirmar* — Puede pedir la ubicación a quien todavía no puede confirmar.
- *Confirmar solo al volver de Google* — Confirmar dice «yo lo vi»: lo tiene que hacer la persona, no la app.
- *Volver a la dirección que estaba abierta* — Puede venir de un enlace ajeno: el destino se arma solo con el id del aviso ya cargado.
- *Dejar el enlace a la pestaña Cuenta* — Al entrar por ahí se pierde el aviso.

**Decision.** Cuando los avisos se comparten, hay Google configurado y no hay sesión, la ficha cambia «Yo también lo vi» por «Entrar con Google» y «Denunciar» lo dice antes del formulario. Se vuelve a `/mapa?aviso=ID` y la persona toca otra vez. En modo simulado o sin Google configurado no cambia nada.

**Consecuencias.**

- A quien no tiene cuenta ya no se le pide la ubicación para confirmar.
- Si es su primera vez, al volver acepta los Términos y después ve el aviso.
- Si cancela en Google, vuelve al mismo aviso. Para eso se guardan el id y la hora en la pestaña: sirven una vez y caducan a los 10 minutos.
- Si la sesión caducó con la app abierta, la ficha ofrece entrar cuando el servidor lo dice; hasta entonces no se sabe, y la ubicación ya se pidió.

**Costo de revertir.** Bajo: es un componente de la app; no cambia la API ni los datos.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/components/acceso/EntrarParaSeguir.tsx`, `src/components/acceso/entrar-para-seguir.test.ts`, `src/components/reportes/HojaDetalle.tsx`, `src/components/reportes/ReportarAviso.tsx`

---

## ADR-169

### Inicio dice qué se ve cerca de casa y sube «Tu zona»; las fuentes de hospitales quedan a la vista y su detalle se pliega

`2026-12-31` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Para un vecino nuevo, la frase de Inicio hablaba de sismos y hospitales, y «Tu zona», la respuesta más clara a «¿qué pasó cerca?», estaba en la tercera pantalla, detrás de las fuentes y licencias de hospitales. Además, con letra 18 a 360×560 y 20 a 360×640 los tres números de emergencia salían cortados al abrir.

**Alternativas descartadas.**

- *Dejar la línea «Tres toques. Tu nombre no se muestra.» bajo el botón* — Repite el título, la primera publicación pide más de tres toques y ocupaba el sitio que necesitan los tres números.
- *Achicar la letra o el título para ganar sitio* — Va contra quien usa letra grande, y el título es el mensaje principal de la app.
- *Poner «Tu zona» antes de los tres números* — Los números tienen que verse y tocarse al abrir.
- *Plegar toda la atribución de hospitales* — ODbL 1.0 y ODC-By (4.3) piden un aviso que llegue a quien ve el resultado, y la guía de la fundación de OpenStreetMap pide que no haga falta tocar nada para verlo.

**Decision.** En el celular el orden es: reportar, los tres números, «Tu zona», los accesos al mapa y a la familia, el último sismo, los avisos legales con los hospitales y la tarjeta de familia. La frase de arriba dice «Mira qué pasó cerca de tu casa y avisa a tus vecinos» solo con la red compartida; sin servidor dice que los avisos quedan en el teléfono. En los hospitales se ven siempre la advertencia de urgencias y, de cada fuente, el nombre y la licencia corta; las fechas, el nombre completo y el texto de cada licencia van en un desplegable. De los hospitales salen los tres más cercanos y un botón muestra hasta cinco. En pantalla ancha el orden del código es el del celular: reportar y los números van junto a «Tu zona», y debajo, a todo el ancho, los hospitales (en tres columnas) y la tarjeta de familia. «Tu zona» muestra el aviso más reciente de la semana con su texto, cortado a dos renglones, y si alguien lo confirmó; al tocarlo se abre en el Mapa. Los ocultos por denuncias no salen ni se cuentan. Si el permiso de ubicación ya estaba dado y no hay distrito elegido, «Tu zona» lo propone («¿Vives en …?») y la persona confirma o elige otro; nada se guarda hasta entonces ni sale del teléfono, y al abrir no se pide el permiso.

**Consecuencias.**

- Con letra 18 a 360×560 y 20 a 360×640 los tres números se ven enteros al abrir.
- Siguen cortados al abrir con letra 20 a 360×560, 22 a 360×640 y 24 a 360×780.
- Los hospitales quedan más abajo en el celular.
- «Cómo funciona», la portada y los metadatos dicen «con unos toques», sin un número: la cantidad cambia con la cuenta y los permisos.

**Costo de revertir.** Bajo: es el orden y el texto de dos componentes; no cambia la API ni los datos.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/app/page.tsx`, `src/components/emergencia/HospitalesCercanos.tsx`, `src/components/emergencia/emergencia-en-pantallas.test.ts`, `src/components/emergencia/hospitales-cercanos.test.ts`, `src/components/inicio/AvisoMasReciente.tsx`, `src/lib/zona-resumen.ts`, `src/components/inicio/PropuestaDeDistrito.tsx`

> **Necesita decision humana:** Validar que se quite «Tres toques. Tu nombre no se muestra.» de Inicio, y que basta con ver el nombre de cada fuente y su licencia corta: es una lectura del texto de las licencias, no una opinión legal.

---

## ADR-170

### La lista de avisos trae los 500 más nuevos de cada categoría y dice desde cuándo está completa

`2026-12-31` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** `GET /api/reportes` entregaba los 500 avisos más nuevos de los últimos 30 días. Con más, faltaban los más viejos y nadie lo sabía: el Mapa ofrece «30 días» e Inicio compara una semana con la anterior. Y el tope era de todos juntos: tras un sismo, cientos de avisos de «sismo sentido» sacaban de la lista los robos y los postes caídos de todo el mes. Cada aviso llevaba además dos hashes del registro que ninguna pantalla muestra.

**Alternativas descartadas.**

- *Pedir solo la zona que se ve en el mapa* — Cada movimiento del mapa sería una consulta, y el servidor sabría qué zona mira cada persona. Inicio también necesita la lista.
- *Pedir solo el periodo elegido* — El Mapa se abre en «30 días»: se bajaría todo igual.
- *Subir el tope único a 2000* — No resuelve que una categoría desplace a las otras, y hoy se publica mucho menos. Queda como lo siguiente.
- *Numerar los avisos por categoría con una función de ventana* — Ordena todos los avisos de 30 días en cada pregunta: con 5000 tarda 14 ms, contra 3 ms buscando los primeros de cada categoría.
- *Saber qué categoría se recortó contando en la app los avisos recibidos contra el tope* — El servidor quita los ocultos después de recortar: una categoría recortada puede llegar con menos de 500 y se daría por completa.

**Decision.** La lista trae los 500 más nuevos de cada una de las tres categorías, todos juntos y del más nuevo al más viejo. `limite` cuenta por categoría, así que una app que ya estaba abierta también los recibe sin cambiar nada. `completaDesde` dice desde qué momento no falta ninguno de ninguna categoría, o `null` si están todos; forma parte de la versión de la lista (ADR-164). `completaDesdePorCategoria` dice lo mismo para cada categoría recortada, sin las que están enteras, y también forma parte de la versión: con una categoría elegida, el Mapa solo avisa si falta algo de esa. No dice cuántos avisos quedan fuera. Los avisos de la lista ya no llevan `hashEntrada` ni `hashAnterior`, que siguen en `/api/registro` y en los datos propios.

**Consecuencias.**

- Con 500 avisos en total, la lista baja de 92 a 54 KB comprimida y de 362 a 278 KB sin comprimir.
- En el peor caso, con las tres categorías llenas, son 1500 avisos y 160 KB comprimidos. Si algo cambia, cada app a la vista los vuelve a bajar, una vez por minuto como máximo.
- En ese peor caso salen de la base 677 KB cada vez que cambia algo, contra 297 antes. Si cambia sin parar, como justo después de un sismo, son hasta 1,2 GB por hora y por instancia.
- Con la lista recortada dentro del periodo elegido, el Mapa dice que pueden faltar avisos de ese día y anteriores, en «Todo» y en la categoría recortada; con un servidor anterior, que no lo dice por categoría, en todas. Inicio no compara con la semana anterior si no están los 14 días enteros y, si falta algo de esta semana, lo dice y no afirma que no haya avisos en la zona: sin ninguno del distrito, dice que no llegó ninguno. Cuenta dice que sus números salen de los avisos de los últimos 30 días y, con la lista recortada, que pueden faltar algunos propios.
- Lo siguiente, 1: releer de la base solo los días que cambiaron. Toca cuando lo que sale de la base pase de la mitad de lo que incluye el plan en un mes.
- Lo siguiente, 2: subir el tope a 2000. Toca cuando `completaDesde` deje de ser `null` sin que haya habido un sismo: más de 17 avisos al día de una misma categoría.

**Costo de revertir.** Bajo: volver al tope único en dos consultas. `completaDesde` es opcional y no hay migración.

**Sirve a.** Implementacion tecnica, Problema e impacto

**Evidencia en el codigo.** `src/lib/api/contrato.ts`, `backend/src/app.ts`, `backend/src/db/postgres.ts`, `backend/src/http/publico.ts`, `backend/src/lista-version.test.ts`, `src/lib/mapa/filtros.ts`, `src/lib/mapa/filtros.test.ts`

---

## ADR-172

### Antes de publicar un aviso sin texto se pregunta una vez qué se vio

`2026-12-31` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Un aviso se podía publicar sin decir nada: los demás leían solo «Infraestructura en riesgo», sin saber qué pasó. QA lo propuso como mejora el 29/12 (VS-58).

**Alternativas descartadas.**

- *Exigir una opción o un texto* — Traba a quien está en peligro o no encuentra su caso en la lista.
- *Cambiar solo el título, sin preguntar* — Quien toca «Publicar» sin mirar las opciones seguiría publicando vacío.
- *Preguntar en una ventana aparte* — Tapa lo que ya se llenó y repite las mismas opciones.
- *Elegir la opción y volver a tocar «Publicar»* — Serían dos toques de más para quien contesta la pregunta.

**Decision.** «¿Qué viste? Toca una» es la pregunta del paso 2. Si se toca «Publicar aviso» sin opción ni texto, se pregunta una sola vez: el botón pasa a «Publicar así» y tocar una opción la publica, dicho en la pantalla. El texto propio cuenta como respuesta y tocar una opción ya no lo borra. Las opciones describen hechos: «Personas merodeando la cuadra» pasa a «Dan vueltas mirando casas o autos» y «Vehículo sospechoso estacionado» a «Vehículo sin placa dando vueltas». La tarjeta «Actividad sospechosa» sigue la misma regla: «Un robo o algo peligroso que está pasando», con ejemplos de hechos y sin «Alguien merodeando» ni «Personas vigilando casas»; el nombre de la categoría no cambia.

**Consecuencias.**

- Publicar sin decir nada cuesta un toque más; con una opción elegida antes, los mismos que hoy.
- Mientras se pregunta, una opción tocada por error se publica: se puede borrar desde el aviso.
- Un doble toque en «Publicar» no contesta la pregunta; hay que tocar otra vez pasado medio segundo.
- No cambia lo que se envía ni el contrato: la opción sigue siendo el texto del aviso.
- Con muy poca altura (letra al 200 %) la pantalla no sube sola a la pregunta: junto al botón se ofrece «Subir a las opciones».

**Costo de revertir.** Bajo: es la pantalla de Reportar y dos textos; no cambia la API ni los datos.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `src/components/reportar/FlujoReporte.tsx`, `src/components/reportar/que-viste.test.ts`, `src/lib/categorias.ts`, `src/lib/categorias.test.ts`

> **Necesita decision humana:** Confirmar las dos opciones reescritas, los textos de la tarjeta «Actividad sospechosa» y que, durante la pregunta, tocar una opción publique sin otro toque.

---

## ADR-173

### El plazo del Círculo se mide con la hora del servidor y al terminar se borra el punto

`2026-12-31` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Quien comparte su ubicación elige por cuánto tiempo, y las dos personas tienen que ver el final a la misma hora, tengan como tengan puesto el reloj del teléfono.

**Alternativas descartadas.**

- *Agregar la hora al contrato, en las respuestas de /api/circulo* — Cada respuesta ya trae la cabecera `Date`, también las de error. Se puede agregar si hiciera falta más precisión que un segundo.
- *Que el servidor corte al terminar el plazo* — Tendría que conocer el plazo, que hoy viaja cifrado y solo leen los dos teléfonos (ADR-046).
- *Seguir con el último dato si no se sabe la hora* — Ante la duda es mejor no mostrar una ubicación que mostrarla de más.

**Decision.** La hora sale de la cabecera `Date` de cada respuesta del canal y, entre respuestas, avanza con el reloj del navegador que no cambia al mover la hora (`performance.now()`). No se sabe antes de la primera respuesta, ni si ese reloj y el del teléfono se separan más de 2 segundos. Sin saberla no se muestra ninguna ubicación, no se envía la propia y no se acepta ni se crea un código. Con ella se miden el plazo, la edad del punto y el vencimiento del código. Al terminar el plazo, el teléfono de quien mira borra el punto y guarda solo a qué hora terminó.

**Consecuencias.**

- Los dos teléfonos leen la misma hora de fin, con un segundo de diferencia como mucho si la red responde rápido.
- Al abrir la app, la ficha dice «Buscando su ubicación…» hasta la primera respuesta; sin conexión, se queda así.
- Lo mismo pasa un momento al volver, si el teléfono detuvo su reloj mientras dormía.
- Aceptar un código necesita conexión.
- Si la cabecera `Date` no llegara, el Círculo no mostraría ni enviaría ubicaciones.
- No cambia el contrato ni lo que viaja en el sobre.
- Al terminar el plazo, el Mapa dice durante una hora que esa persona dejó de compartir porque terminó el tiempo que eligió, sin lugar ni hora.
- Esa frase se puede cerrar. El teléfono recuerda solo a qué hora terminó el plazo y el código interno del contacto, sin nombre ni ubicación, Lo de hace más de una hora se descarta al cerrar otra frase, y «Borrar mis datos» lo quita todo.

**Costo de revertir.** Bajo: es un módulo del cliente y las reglas que lo usan; no cambia la API ni el formato guardado.

**Sirve a.** Problema e impacto, Producto y UX

**Evidencia en el codigo.** `src/lib/hora-servidor.ts`, `src/lib/hora-servidor.test.ts`, `src/lib/circulo.ts`, `src/lib/circulo-publicador.ts`, `src/components/proveedores/CirculoProvider.tsx`

> **Necesita decision humana:** Confirmar que, sin conexión desde que se abre la app, sea mejor no mostrar la última ubicación conocida de un familiar.

---

## ADR-174

### Los créditos del mapa abren completos y se pliegan en un botón «i»

`2026-12-31` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** A 360 px de ancho la franja «OpenFreeMap, OpenMapTiles, OpenStreetMap» ocupa casi todo el ancho del mapa y tapa a un familiar que esté en los últimos 45 px. Los créditos son obligatorios, así que solo se pueden plegar como lo permite quien los pide. La guía de atribución de OpenStreetMap que se leyó es el borrador 0.9, de junio de 2021, marcado como aceptado por la fundación: admite plegarlos si al abrir se ven unos segundos o hasta que la persona usa el mapa, y si después se pueden volver a ver. La página final no se pudo leer: no está confirmado que diga lo mismo.

**Alternativas descartadas.**

- *Dejarlos siempre visibles (ADR-119)* — Tapan a un familiar cerca del borde de abajo, que es lo que más importa ver.
- *El modo compacto que trae MapLibre* — Pliega al arrastrar, pero no al tocar ni por tiempo, su botón mide 24 px y el mapa ligero no lo tiene.
- *Sacarlos del mapa, a una línea debajo* — Quita alto a la lista en todos los tamaños y los aleja de lo que acreditan.
- *Que la «i» suba o cambie de lado cuando hay un familiar debajo* — A la derecha está el botón de ubicación, y arriba quedaría suelta en medio del mapa. Correrse por el borde la deja donde se la busca.

**Decision.** Reemplaza, de ADR-119, solo que los créditos estén siempre visibles. En los dos mapas y en todos los anchos abren completos y se pliegan a los 5 segundos, o en cuanto la persona mueve, acerca o toca el mapa. Mientras están abiertos se leen enteros: si la barra de la app o el botón «Reportar» tapan el borde de abajo del mapa, los créditos y la «i» suben lo justo para quedar encima. El tiempo corre con el mapa ya dibujado y solo mientras se leen enteros; antes de eso, tocar el mapa tampoco los pliega. Plegados queda una «i» de 44 px abajo a la izquierda, que los abre y los cierra; si la persona los abrió, el tiempo no los cierra, pero volver a usar el mapa sí. Con el foco del teclado dentro no se pliegan: esperan a que salga. Si debajo de la «i» hay un familiar, se corre por el borde de abajo hasta el primer hueco y, si no queda ninguno antes del botón de ubicación, sube un renglón. Es una sola pieza (`Creditos`) para MapLibre y Leaflet; el texto y los enlaces los sigue poniendo cada biblioteca según la fuente del mapa. Lo que tapan se mide: abiertos, su alto; plegados, nada.

**Consecuencias.**

- Durante los primeros 5 segundos los créditos todavía pueden tapar a un familiar en los últimos 44 px (88 con menos de 360 px de ancho), salvo que la persona use el mapa antes.
- Cada vez que se vuelve a la pantalla Mapa se ven completos otra vez.
- Al plegarse, el dibujo no se corre: el centro del mapa se recalcula cuando la persona suelta y el mapa queda quieto.
- Las pastillas y tarjetas de abajo suben 12 px para no pisar la «i».
- Con los créditos abiertos y subidos, la pastilla de abajo se esconde; el botón redondo de ubicación hace lo mismo. Con la «i» subida, la «i» va al lado de la pastilla.
- Si de la parte del mapa que está en la pantalla no queda sitio bajo los filtros (88 px para los créditos, 44 para la «i»), no se suben: pasa con letra grande antes de desplazar la página. Se quedan abiertos hasta que se puedan leer.
- En un mapa tan bajo que los filtros nunca dejan sitio (menos de 88 px libres), el tiempo corre igual.
- Con familiares repartidos por todo el borde de abajo, en dos renglones, la «i» vuelve a la esquina y puede tapar a uno.

**Costo de revertir.** Bajo: basta con que `pasarCreditos` no los pliegue nunca.

**Sirve a.** Producto y UX

**Evidencia en el codigo.** `src/components/mapa/Creditos.tsx`, `src/lib/mapa/creditos.ts`, `src/lib/mapa/creditos.test.ts`

> **Necesita decision humana:** Leer la versión final de la guía de atribución de OpenStreetMap y confirmar que permite plegarlos así; lo leído es un borrador de 2021.

---

## ADR-175

### Con una ubicación muy imprecisa, los hospitales salen del distrito elegido

`2026-12-31` · autor: **IA+Humano** · estado: **aceptada** · reversibilidad: **alta**

**Contexto.** Completa ADR-113 y ADR-159. Con un margen de decenas de kilómetros, la tarjeta avisaba que la ubicación podía fallar y aun así ordenaba los hospitales desde ese punto y afirmaba distancias de metros: alguien podía ir a uno que no es el más cercano.

**Alternativas descartadas.**

- *Seguir con las distancias y el aviso del margen* — El aviso no corrige el orden de la lista, que es lo que la persona usa.
- *No mostrar ningún hospital* — En una urgencia, una lista aproximada con su origen a la vista ayuda más que nada.
- *Usar el distrito también con el permiso apagado* — Es otro caso y queda como estaba: la tarjeta dice cómo activar la ubicación.

**Decision.** Con un margen de más de 5 km, la lista se ordena desde el centro del distrito de «Tu zona», en el teléfono, y lo dice; las distancias se redondean a kilómetros desde ese centro. Sin distrito elegido no se muestra lista: se pide ahí mismo y se guarda como «Tu zona». Se puede cambiar desde la tarjeta y el 106 queda a la vista. Con 5 km o menos no cambia nada; si llega una lectura buena, vuelve la lista normal. Tampoco se toma el distrito de «Tu zona» de un punto así: no se propone, y «Usar mi ubicación» espera hasta 10 segundos una lectura mejor y, si no llega, no guarda ninguno y pide elegirlo de la lista. Un distrito ya guardado no se toca.

**Consecuencias.**

- Elegir el distrito ahí cambia también el resumen de «Tu zona» y dónde abren el Mapa y el tráfico.
- Quien esté lejos de su distrito tiene que cambiarlo: la tarjeta dice desde dónde mide.
- Desde el centro de un distrito grande, el orden sigue siendo aproximado.
- No sale nada nuevo del teléfono.
- En un equipo que no afina, «Usar mi ubicación» tarda 10 segundos en contestar que elija de la lista.

**Costo de revertir.** Bajo: es la tarjeta de hospitales y dos reglas puras; no cambia la API ni el formato guardado.

**Sirve a.** Problema e impacto, Producto y UX

**Evidencia en el codigo.** `src/lib/hospitales.ts`, `src/components/emergencia/HospitalesCercanos.tsx`, `src/components/emergencia/hospitales-por-distrito.test.ts`, `src/lib/pedido-de-zona.ts`, `src/lib/pedido-de-zona.test.ts`, `src/components/inicio/MiZona.tsx`

> **Necesita decision humana:** José aprobó el 31/12 los 5 km y el distrito para los hospitales. Confirmar la extensión: con más de 5 km «Tu zona» tampoco propone ni guarda un distrito, después de esperar hasta 10 segundos.

---

## ADR-176

### Lo que cruza la entrada con Google se guarda en localStorage, por minutos

`2026-12-31` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Entrar con Google sale de la app y la recarga. Lo que debía esperar a la vuelta estaba en sessionStorage y, con el service worker instalado, Chrome podía entregar al volver una copia vieja: se perdía lo recién escrito o reaparecía lo ya borrado. Medido en la app con Chrome y perfil nuevo: 1 de 8 escrituras y 1 de 8 borrados conservados; sin service worker, y con localStorage, 8 de 8.

**Alternativas descartadas.**

- *Quitar el service worker* — Es lo que muestra los teléfonos de emergencia sin conexión (ADR-127).
- *Añadir a localStorage una marca por pestaña* — La marca tendría que vivir en sessionStorage, que es lo que falla, y la sesión es la misma en todas las pestañas: no separa a nadie.
- *Llevarlo en la dirección de vuelta* — El nombre, el teléfono y la clave de una invitación quedarían en direcciones y en registros del servidor.

**Decision.** El código que quedó a medias, el aviso del que se salió y la invitación abierta sin sesión van a localStorage con su hora. Valen 10 minutos y un solo uso; las vencidas se borran al cargar la app y todas al cerrar sesión o con «Borrar mis datos». La invitación es de quien entre a continuación desde ese teléfono; sus 10 minutos cuentan desde la última salida de la puerta de acceso, hacia Google o a Inicio, y al salir la dirección queda sin el enlace. La puerta es la misma en Círculo, Reportar y Cuenta: salir de cualquiera de las tres vuelve a contarlos. Con sesión, se borra cuando consta que aceptó los Términos o al decidir: hasta entonces queda guardada y no en la dirección, y leerla otra vez no alarga sus 10 minutos. Leída con sesión, es de esa cuenta: solo ella la vuelve a recibir. Si vence sin decidirse queda una marca, sin el enlace ni nada de quien invita, y el Círculo dice una vez que se cerró: a quien entre si nadie la había leído, o a la cuenta que la leyó. La marca vale una hora desde que empezó a valer la invitación, y se borra al decirlo, al abrir otra, al cerrar sesión y con «Borrar mis datos».

**Consecuencias.**

- Ya no mueren al cerrar la pestaña: hasta la siguiente carga de la app, una nota vencida sigue en el teléfono, sin usarse.
- Con dos pestañas, la primera que las lea las gasta; si otra carga mientras se está en Google, quien cancele se queda en Inicio.
- Mientras falten los Términos, leerlos, leer la Política o recargar no pierde la invitación. Si no se puede saber si aceptó, se muestra y sigue guardada hasta decidir o vencer.
- No sale nada nuevo del teléfono. La invitación leída con sesión lleva además la dirección seudónima de la cuenta, como el código a medias.
- La marca de una invitación vencida guarda la hora y, si se leyó con sesión, la dirección seudónima de la cuenta; dura como mucho una hora.

**Costo de revertir.** Bajo: son cuatro claves del teléfono; no cambia la API ni nada del servidor.

**Sirve a.** Implementacion tecnica, Producto y UX

**Evidencia en el codigo.** `src/lib/notas-de-salida.ts`, `src/lib/notas-de-salida.test.ts`, `src/lib/codigo-por-crear.ts`, `src/lib/mapa/salida-a-google.ts`, `src/components/acceso/PuertaAcceso.tsx`

> **Necesita decision humana:** Confirmar que un nombre, un teléfono o un enlace de invitación puedan quedar hasta 10 minutos en el teléfono aunque se cierre la pestaña, y que quien cancela en Google conserve la invitación para volver a intentarlo. Confirmar también la marca de hasta una hora de que una invitación venció.

---

## ADR-177

### Por qué sismos ya vibró el teléfono se recuerda en localStorage, por una hora

`2026-12-31` · autor: **IA+Humano** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** La alarma promete vibrar una vez por sismo (ADR-042) y lo recordaba en sessionStorage. Con el service worker instalado, Chrome puede entregar una copia vieja al volver de otro sitio: medido en la app con perfil nuevo, quien volvía y tocaba Inicio sentía otra vibración por el mismo sismo en 4 de 4 intentos; sin service worker, en ninguno. Además, Chrome no deja vibrar hasta que la persona toca la página: quien abría la app directo en Inicio se quedaba sin la vibración, porque el sismo se anotaba aunque el navegador la hubiera rechazado.

**Alternativas descartadas.**

- *Dejarlo como está* — Una vibración repetida por el mismo sismo se lee como un sismo nuevo.
- *Reutilizar las notas de la salida a Google (ADR-176)* — Duran 10 minutos, sirven una vez y se borran al cerrar sesión; un sismo puede sonar durante una hora, tenga o no sesión la persona.
- *localStorage sin caducidad* — Quedaría guardado mucho más de lo que sirve.
- *Vibrar en el primer toque después de un rechazo* — La persona toca para hacer otra cosa: una vibración en ese momento asusta o parece la respuesta a su toque.

**Decision.** Un sismo cuenta como vibrado solo si el navegador aceptó la vibración. Si la rechazó, se intenta otra vez en la siguiente lectura o al volver a Inicio, mientras la alerta siga vigente y la persona no haya dicho cómo lo sintió. Cada sismo por el que vibró se guarda en localStorage con la hora del sismo. Deja de valer cuando supera la antigüedad máxima de la alerta, que es cuando ya no puede sonar, y se borra al abrir Inicio. «Borrar mis datos» lo quita por su prefijo.

**Consecuencias.**

- Cerrar la pestaña y volver a abrir la app dentro de esa hora ya no vuelve a hacer vibrar por el mismo sismo.
- Quien abre la app directo en Inicio puede sentir la vibración hasta unos 2 minutos después de su primer toque, o al volver a Inicio. La alarma en pantalla sale desde el principio.
- Si no toca la página, no vibra: la alarma en pantalla sigue siendo la señal principal.
- Si no se vuelve a abrir Inicio, el último id vencido queda en el teléfono, sin usarse.
- No se guarda nada sobre la persona: el id y la hora son datos públicos del sismo.

**Costo de revertir.** Bajo: es una clave del teléfono; no cambia la API ni nada del servidor.

**Sirve a.** Problema e impacto, Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/lib/sismos-alarmados.ts`, `src/lib/sismos-alarmados.test.ts`, `src/components/sismos/AlarmaSismo.tsx`, `src/components/sismos/alarma-sismo.test.ts`

> **Necesita decision humana:** Confirmar que el id de un sismo pueda quedar en el teléfono aunque se cierre la pestaña. Vale una hora.

---

## ADR-179

### «Hospitales cerca» va debajo de los tres números de Inicio, y la advertencia y las fuentes acompañan a la lista

`2027-01-01` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** A 360×640 el botón «Mostrar los más cercanos» quedaba a 1198 px, tres deslizamientos, y la tarjeta medía 486 px sin haber mostrado todavía ningún hospital: la mitad era la advertencia, las fuentes y las licencias de unos datos que no estaban a la vista.

**Alternativas descartadas.**

- *Un tercer acceso al lado de «Ver el mapa» y «Mi familia»* — A 360×640 esa fila queda fuera de la primera pantalla, y tres columnas no dejan sitio a los textos con letra grande.
- *Subir la tarjeta entera de hospitales* — Empuja «Tu zona», que es lo que responde qué pasó cerca (ADR-169).
- *Plegar la advertencia y las fuentes también con la lista a la vista* — ODbL 1.0 y ODC-By piden un aviso que llegue a quien ve los datos, y la advertencia importa justo al elegir a dónde ir.

**Decision.** Debajo del 105, 116 y 106 va «Hospitales cerca», a todo el ancho y con el aspecto de un botón secundario, para que los números rojos sigan siendo lo primero. Es un enlace a la tarjeta de hospitales de la misma pantalla: lleva ahí, pone el foco en su título y pide la ubicación si hace falta; si está bloqueada, la tarjeta explica cómo activarla. En esa tarjeta, la advertencia de urgencias, las fuentes y sus licencias salen completas siempre que haya un hospital a la vista, y no salen antes de pedir la lista. Vale igual en la pantalla que sigue a publicar un aviso. Cambia la parte de ADR-169 que las dejaba siempre visibles.

**Consecuencias.**

- El acceso se ve sin deslizar a 360×640, 390×844 y 1366×768, y no mueve «Reportar un aviso» ni los tres números. «Tu zona» baja 52 px en el celular.
- Inicio mide menos: de 2859 a 2593 px a 360×640, de 2791 a 2525 a 390×844 y de 1814 a 1590 a 1366×768.
- Con letra al 200 % los tres números ya quedaban fuera de la primera pantalla a 360×640, y el acceso queda justo después.
- Antes de pedir la lista, la app no dice de dónde salen esos datos en esa tarjeta.

**Costo de revertir.** Bajo: es un enlace y una condición en dos componentes; no cambia la API ni los datos.

**Sirve a.** Producto y UX, Implementacion tecnica

**Evidencia en el codigo.** `src/app/page.tsx`, `src/components/inicio/AccesoHospitales.tsx`, `src/components/emergencia/HospitalesCercanos.tsx`, `src/components/emergencia/hospitales-cercanos.test.ts`, `src/components/emergencia/emergencia-en-pantallas.test.ts`

> **Necesita decision humana:** Confirmar que basta con mostrar las fuentes y licencias junto a la lista de hospitales: es una lectura del texto de las licencias, no una opinión legal.

---

## ADR-178

### El aviso a medio llenar sigue en memoria hasta 30 minutos fuera de Reportar

`2027-01-01` · autor: **IA** · estado: **propuesta** · reversibilidad: **alta**

**Contexto.** Tras un envío sin conexión la app decía «Lo que escribiste sigue guardado», pero al cambiar de pestaña o salir con «Atrás» el formulario volvía vacío (V2-195). Era así a propósito: ADR-160 descartó guardar lo escrito para que el texto y la foto no quedaran en el teléfono. Quien espera señal mira otras pantallas, y perdía el aviso.

**Alternativas descartadas.**

- *Corregir solo la frase: «sigue aquí mientras no salgas de esta pantalla»* — Es cierta, pero el aviso se sigue perdiendo justo cuando no hay conexión.
- *Guardarlo en el teléfono (IndexedDB o localStorage)* — Sobreviviría a recargar, pero dejaría en el teléfono una foto y un texto sobre un hecho de seguridad, que es lo que ADR-160 evita.
- *Conservarlo en memoria hasta que se cierre la app, sin límite* — Una app puede quedar abierta días, y el teléfono puede pasar a otras manos.
- *Un límite de 15 minutos o de varias horas* — Con 15 no alcanza para llegar a un lugar con señal. Con horas, el aviso ya no cuenta lo que pasa ahora.
- *La pregunta del navegador al recargar o cerrar con algo escrito* — En Chrome sale también al tocar el 105, el 116 o el 106, y detiene la llamada hasta contestarla.

**Decision.** Lo escrito, la foto y la categoría siguen en memoria, por cuenta, hasta 30 minutos después de salir de Reportar; dentro de Reportar no vencen. Al volver, el aviso abre en el paso 2, dice «Dejaste este aviso sin publicar» y ofrece «Empezar de nuevo», que pregunta antes de borrar. Se olvida al publicar, al empezar de nuevo, al cambiar de cuenta, al cerrar sesión, al borrar la cuenta y al recargar o cerrar la app. Nunca se escribe en el teléfono. La ubicación no se conserva: se lee la de ese momento y su nombre sale encima de «Publicar aviso». La excepción es un envío sin respuesta (ADR-157): el punto donde se mandó, redondeado a unos 100 m, y su distrito siguen en memoria mientras se puede comprobar, 15 minutos desde el último intento, y luego se olvidan. Si se sale con el envío en camino, al volver se ve cómo terminó. De ADR-160 sigue vigente cómo funciona «Atrás»; cambia solo que salir de Reportar ya no borra lo escrito.

**Consecuencias.**

- Durante 30 minutos, quien tenga el teléfono desbloqueado con la app abierta puede ver ese texto y esa foto.
- Un aviso escrito en un sitio y publicado en otro sale con el lugar donde se publica: la app lo dice, no lo impide. Si el punto en pantalla venció y la persona se alejó más de 300 m, tampoco se cambia en silencio: lo muestra y pide tocar «Publicar aviso» otra vez.
- El distrito corregido a mano se pierde al salir, porque es parte del lugar; el de un envío sin respuesta se conserva con él.
- Recargar la app borra el aviso sin preguntar; la pantalla del fallo lo advierte.
- Con un envío sin respuesta, al volver dice «Este es el aviso que dejaste», ofrece comprobarlo y hasta qué hora hacerlo no publica otro. Si la lista ya lo trae, dice «Tu aviso sí salió» (ADR-157).
- «Empezar de nuevo» nunca borra de la red. Con un envío sin respuesta, la pregunta dice que se borra solo de aquí y lleva a «Tus avisos», en Cuenta, donde se borra lo publicado.

**Costo de revertir.** Bajo: olvidar lo escrito al salir de Reportar, como antes.

**Sirve a.** Producto y UX, Problema e impacto

**Evidencia en el codigo.** `src/lib/borrador-reporte.ts`, `src/lib/borrador-reporte.test.ts`, `src/components/proveedores/useEstadoDeSesion.ts`, `src/components/reportar/FlujoReporte.tsx`, `src/lib/punto-para-reportar.ts`

> **Necesita decision humana:** Confirmar los 30 minutos: es el tiempo en que alguien con el teléfono desbloqueado y la app abierta podría ver el texto y la foto de un aviso sin publicar. Confirmar también que el punto redondeado de un envío sin respuesta siga en memoria hasta 15 minutos después del último intento.
