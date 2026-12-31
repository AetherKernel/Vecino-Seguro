# Traspaso del 31 de diciembre de 2026

Carpeta temporal de la rama `JoseFlores`. No se une a `staging` ni a `main`: cuando un pendiente se resuelve, se borra de aquí. Los responsables y fechas siguen en el [Project](https://github.com/orgs/AetherKernel/projects/3).

## Dónde está cada cosa

| Rama | Qué tiene |
|---|---|
| `main` | La app pública (www.vecinoseguro.tech). Cada aviso se guarda solo en el teléfono |
| `staging` | Ensayo (ensayo.vecinoseguro.tech), con mapa compartido, Motion, las mejoras 2, 5, 6, 7, 11, 12 y 13 del Mapa y los hallazgos de QA corregidos hasta V2-140. Últimos: PR 82 (conexiones de la base, ADR-153), PR 83 (el Círculo ya no inventa ubicaciones, ADR-156), PR 84 (leer se cuenta por persona, ADR-155), PR 85 (cinco centros de salud más, 211 en total), PR 86 (los filtros del Mapa en una sola fila, ADR-154), PR 88 (nueve hallazgos de QA en el Mapa, la ficha y los estilos), PR 89 (reintentar un envío ya no lo duplica, ADR-157), PR 90 (siete hallazgos en Inicio, Hospitales, Círculo, Reportar y el borrado, ADR-158 a ADR-160), PR 91 («aviso» es lo que se publica en toda la app; V2-107, V2-136 y V2-137), PR 92 (V2-134 y V2-135, en Inicio), PR 93 (con letra grande, el 105, 116 y 106 salen antes del mensaje cuando falla un envío), PR 94 (los nombres de distrito esquivan los grupos del Mapa sin salir de su zona, ADR-161, y la rueda del ratón acerca el triple), PR 95 (V2-138, V2-139 y el resto de V2-129), PR 96 (un código del Círculo que ya no sirve lo dice y no se reintenta, V2-140, ADR-162; y V2-126), PR 97 (publicar sigue rápido con muchos avisos en la misma cuadra, ADR-163), PR 98 (la app abierta ya no baja todos los avisos cada minuto si nada cambió, ADR-164), PR 99 (un permiso del Círculo que sirve no se cambia por otro con distinta clave, ADR-165), PR 100 (Reportar no invita a publicar dos veces, y otros cuatro detalles) y PR 101 (el mapa de respaldo no se cae con una cuenta que aún no aceptó los términos) |
| `JoseFlores` | Lo de `staging`, más esta carpeta |

**Para el estreno**, José eligió `staging` con Motion (26 de diciembre). QA revisó hasta el PR 81 (28 de diciembre) y no halló nada que lo frene; del 83 al 86 tampoco. Del 88 al 100 también están revisados. El 101 también. Faltan del 102 al 105. La carga se probó en local con PostgreSQL 17 (28/12): sin errores con 2000 personas a la vez, y con algunos «Hay muchos vecinos conectados» con 4000. No es una promesa para Google Cloud, cuya base será más chica. Falta que confirme el servidor: los pasos están en `docs/DIA-26.md`.

## Pendiente, en orden

1. **Corregir lo que halló QA:**
   - Siete bajos del PR 91 al 96, corregidos en los PR 99 (V2-146 y V2-147, del Círculo) y 100 (V2-141 a V2-145). QA los dio por buenos en local, junto con el 97 y el 98. Falta confirmar la rueda al 80 % de zoom con un ratón real.
   - V2-148, medio, corregido en el PR 101 y revisado por QA el 29/12: el mapa queda centrado con GPS, sin GPS y con un enlace.
   - V2-152 y V2-153, medios, corregidos en el PR 104 (ADR-168), ya en Ensayo: sin cuenta, la ficha ofrece «Entrar con Google» y vuelve al mismo aviso; al aceptar compartir la ubicación se ve si ya sale o qué falta. Falta la vuelta real por Google.
   - V2-149 y V2-151, bajos, corregidos en el PR 106, que se une cuando pasen sus pruebas: el aviso de un enlace espera a los términos y se abre después, y la pantalla empieza arriba al aceptarlos. En curso (Frontend, rama local `fix/vs-57-entrar-y-volver`): ofrecer «Entrar con Google» si la sesión caduca con la app abierta, y volver al aviso si la persona cancela en Google.
   - Borrar y volver a publicar, en curso (Backend, ADR-171): lo borrado hace menos de una hora también cuenta para el límite, sin guardar cuál era. Cambia el texto de Privacidad: lo valida José antes de unirlo.
   - V2-150, medio, corregido en el PR 105, ya en Ensayo: en pantallas bajas «Reportar» tapaba el 106 o el 116 en Inicio. Queda: con letra 18 a 360×560 y 20 a 360×640 la fila de números sale cortada al abrir.
   - El servidor entrega como máximo 500 avisos: con más en 30 días, los más antiguos no se ven en el Mapa y nadie lo dice. En curso (Backend, rama local `fix/vs-54-mas-de-500-avisos`; ADR-170 y 171 reservados): 500 por categoría, para que un sismo no saque los demás avisos, y que la respuesta diga desde qué fecha está completa. Después falta mostrarlo en el Mapa, y que Inicio no compare con la semana anterior si la lista no la cubre. Subir el tope a 2000 y releer solo los días que cambiaron queda para cuando haga falta.
   - Se deja así: a 320×720 con letra 18 se ven 37 de los 44 px de «Ver todo el aviso» (V2-129).
   - Servidor, V2-119: corregido en el PR 89 y probado en pantalla en local. Falta comprobar en Ensayo que Vercel deja pasar la cabecera `idempotency-key`. Al cortarse la conexión, Chrome repite solo el envío hasta 6 veces: no duplica el aviso, pero gasta el cupo de 10 por minuto. Desde el PR 91, Reportar dice que el aviso quizá ya salió y hasta qué hora «Reintentar» no lo repite.
   - Sin probar del PR 90: aceptar un segundo código del Círculo entre dos teléfonos, y el «Atrás» de un Android real tocado dos veces seguidas mientras publica (Chrome puede saltarse pantallas que la página agregó sin un toque).
   - Se deja así: a 320×568, un grupo del sur queda bajo los créditos al abrir el Mapa (V2-107); alejarlo juntaría Lima en un solo grupo. Tampoco se toca el caso de una persona muy al sur de Lima: el Mapa se corre para incluirla y un grupo queda en parte bajo los filtros.
   - Restos de la ficha: a 320×568 con letra 32, al 106 le faltan 7 px para verse entero; se puede escribir a mano un nombre de estilo repetido.
2. **En curso:** El PR 103 (ADR-166) ya está en Ensayo: los vecinos que publican lo mismo a la vez se confirman todos entre sí; falta que QA lo revise. Falta ver en Vercel y Cloud Run reales si la lista de avisos viaja comprimida (PR 98).
   - El arreglo del Círculo para `main` (PR 87): revisado, probado y con sus pruebas en verde; falta que José confirme unirlo, porque publica en la app pública. Una frase de Privacidad (`src/lib/privacidad-datos.ts`) todavía dice «reportes»: la valida quien ve lo legal. Sin decidir en el Mapa: quitar «Ver mi ubicación», que repite el botón redondo (a 360×640 deja libre el 58 % en vez del 48 %), y los créditos plegables, que hacen falta para llegar al 40 % a 320×568.
3. **Mejoras del Mapa:** el resto de la 1, la 9 y la 15, más el reencuadre del mapa de respaldo, ya están en Ensayo con el PR 102 (ADR-167); falta que QA lo revise. Con eso quedan solo las que esperan a José: «Ver mi ubicación» y los créditos plegables. Falta probar la rueda y girar el Mapa con un ratón, un panel táctil y un teléfono reales.
   - **Mejoras que propuso QA como vecino nuevo (29/12):** en curso, que Inicio diga que ahí se ve lo que pasó cerca y que «Tu zona» suba (Implementaciones, rama local `feat/vs-56-inicio-vecino`, ADR-169 si hace falta). Por hacer: que un aviso no salga vacío, preguntando «¿Qué viste?», y «Ver en el mapa» en la ficha de cada familiar. Esperan a José: que quien invita al Círculo escriba cómo quiere aparecer, y quitar de los términos las dos casillas opcionales de envíos que todavía no existen.
4. **Hospitales:** `hospitales.md`. La lista de 211 ya está en la app (José aprobó los últimos cinco el 28/12). Falta un teléfono confirmado de Donrose. San Felipe de La Molina queda fuera porque su aseguradora la marca como atención ambulatoria.
5. **GPS en iPhone:** `gps-iphone.patch` (R-47). Se aplica solo si un iPhone real, quieto y con la pantalla encendida, deja de compartir su ubicación. Choca en un párrafo de `.ai-context/01-logica.md`.
6. **Tráfico con TomTom:** `trafico-tomtom.patch`. En pausa: falta confirmar la licencia y no hay clave. Choca con el Mapa actual en seis archivos, por eso no se unió.
7. **Idea de José (27/12): usar los teléfonos como sismógrafo.** Reabre lo que ADR-019 descartó. La web solo lee el acelerómetro con la app abierta en pantalla. Detectar de fondo pide una app Android nativa (en iPhone, Apple no lo permite), un servidor que cruce muchos teléfonos quietos y enchufados, y bastantes usuarios por zona. Android ya trae las alertas de sismo de Google (llegaron a Lima en 2023) y la costa tiene las sirenas del SASPe. Hecho (PR 77, José dio el sí el 27/12): Inicio y la pestaña Sismos explican en Android cómo revisar esas alertas. El menú cambia de nombre y lugar según la marca (PR 78): falta seguir los pasos en teléfonos reales, sobre todo Honor y Xiaomi. Propuesta sin decidir: después del estreno, un prototipo que solo registre y se compare con el IGP, sin alertar.

## Espera a José

- La cuenta de Google Cloud, su facturación y los pasos de `docs/DIA-26.md`. Los comandos que crean recursos, gastan o tocan secretos los ejecuta él. La guía se ensayó en local el 27/12 (PR 79). Antes de empezar falta instalar Terraform en su PC; las variables de GitHub y el entorno `prod` del paso 7 aún no existen. Después de abrir, mirar cuántas respuestas 503 salen en Cloud Run: si son frecuentes en días normales, la base necesita más procesador.
- Las pruebas en celulares reales: Círculo entre dos teléfonos, GPS apagado, modo avión y publicar con el texto más largo.
- Validar las decisiones en «propuesta» de `src/data/decisiones.json` (las últimas: ADR-143 a ADR-168) y el texto nuevo de consentimiento. En ADR-148 José ya confirmó (27/12) que la categoría urgente manda sobre la distancia; falta que valide el resto, como 105, 116 y 106 arriba de las tarjetas.
- Abrir un aviso en un teléfono y decidir si basta la media altura (ADR-151): en pantallas chicas, «Yo también lo vi» queda debajo.
- Decidir si 30 avisos por minuto desde una misma conexión de internet alcanzan, o suben a 100 (ADR-155).
- El teléfono de Donrose: en la app dirá «Teléfono por confirmar».

## Sin probar en ningún lado

Celulares reales, Safari, Firefox, la app instalada, la entrada real con Google y un lector de pantalla.

## Numeración

Próximo ADR: 172 (el 169 está reservado para Inicio; el 168 es de entrar desde un aviso y ver que ya compartes; el 166 es de las confirmaciones simultáneas; el 167 es del encabezado y las fechas del Mapa); el 161 es de los nombres de distrito del Mapa y el 162 queda para el código viejo del Círculo; el 163, para guardar el aviso con sus confirmaciones; el 164, para la lista de avisos que solo viaja si cambió; el 165, para comparar la clave antes de reemplazar un permiso del Círculo (157 es el reintento; 158 a 160, del PR 90: código del Círculo, margen de la ubicación y «Atrás» en Reportar). Próximo hallazgo de QA: V2-154. Último riesgo usado: R-48.
