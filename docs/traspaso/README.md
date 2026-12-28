# Traspaso del 28 de diciembre de 2026

Carpeta temporal de la rama `JoseFlores`. No se une a `staging` ni a `main`: cuando un pendiente se resuelve, se borra de aquí. Los responsables y fechas siguen en el [Project](https://github.com/orgs/AetherKernel/projects/3).

## Dónde está cada cosa

| Rama | Qué tiene |
|---|---|
| `main` | La app pública (www.vecinoseguro.tech). Cada aviso se guarda solo en el teléfono |
| `staging` | Ensayo (ensayo.vecinoseguro.tech), con mapa compartido, Motion, las mejoras 2, 5, 6, 7, 11, 12 y 13 del Mapa y los hallazgos de QA corregidos hasta V2-115. Últimos: PR 82 (conexiones de la base, ADR-153), PR 83 (el Círculo ya no inventa ubicaciones, y textos más claros, ADR-156), PR 84 (leer se cuenta por persona, ADR-155), PR 85 (cinco centros de salud más, 211 en total), PR 86 (los filtros del Mapa en una soADR-154), PR 88 (nueve hallazgos de QA en el Mapa, la ficha y los estilos), PR 89 (reintentar un envío ya no lo duplica ni lo da por perdido, ADR-157) y PR 90 (siete hallazgos de QA en Inicio, Hospitales, Círculo, Reportar y el borrado, ADR-158 a ADR-160) | (nueve hallazgos de QA en el Mapa, la ficha y los estilos) |
| `JoseFlores` | Lo de `staging`, más esta carpeta |

**Para el estreno**, José eligió `staging` con Motion (26 de diciembre). QA revisó hasta el PR 81 (28 de diciembre) y no halló nada que lo frene; del 83 al 86 tampoco. Ahora revisa del 88 al 90. El 82 no se ha probado con carga real. Falta que confirme el servidor: los pasos están en `docs/DIA-26.md`.

## Pendiente, en orden

1. **Corregir lo que halló QA:**
   - Servidor, V2-119: corregido en el PR 89 y probado en pantalla en local. Falta comprobar en Ensayo que Vercel deja pasar la cabecera `idempotency-key`. Al cortarse la conexión, Chrome repite solo el envío hasta 6 veces: no duplica el aviso, pero gasta el cupo de 10 por minuto. Faltan dos textos de Reportar que no dicen que el aviso quizá ya salió (van con `fix/vs-40-textos`).
   - Sin probar del PR 90: aceptar un segundo código del Círculo entre dos teléfonos, y el «Atrás» de un Android real tocado dos veces seguidas mientras publica (Chrome puede saltarse pantallas que la página agregó sin un toque).
   - Bajos, en curso: V2-134 (palabras partidas) y V2-135 («Crear mi Círculo» con contactos) en la rama local `fix/vs-41-inicio`; V2-107 (un grupo del Mapa medio tapado por los créditos), V2-136 (el recuadro de fechas no avisa que sigue) y V2-137 (corregido) en `fix/vs-40-textos`.
   - Restos de la ficha: a 320×568 con letra 32, al 106 le faltan 7 px para verse entero; se puede escribir a mano un nombre de estilo repetido.
2. **En curso:** el arreglo del Círculo para `main` (PR 87): revisado, probado y con sus pruebas en verde; falta que José confirme unirlo, porque publica en la app pública. Frontend unifica los nombres «aviso» y «reporte» que señaló el Auditor (rama local `fix/vs-40-textos`); los de Círculo, Reportar y el servidor ya los está haciendo, y sale todo en un solo PR. Sin decidir en el Mapa: quitar «Ver mi ubicación», que repite el botón redondo (a 360×640 deja libre el 58 % en vez del 48 %), y los créditos plegables, que hacen falta para llegar al 40 % a 320×568.
3. **Mejoras del Mapa que faltan:** el resto de la 1 (`qa-mapa-1-a-5.md`), parte de la 9, la 15, la rueda más rápida, y que en la 7 los nombres de distrito esquiven los grupos (`qa-mapa-6-a-15.md`).
4. **Hospitales:** `hospitales.md`. La lista de 211 ya está en la app (José aprobó los últimos cinco el 28/12). Falta un teléfono confirmado de Donrose. San Felipe de La Molina queda fuera porque su aseguradora la marca como atención ambulatoria.
5. **GPS en iPhone:** `gps-iphone.patch` (R-47). Se aplica solo si un iPhone real, quieto y con la pantalla encendida, deja de compartir su ubicación. Choca en un párrafo de `.ai-context/01-logica.md`.
6. **Tráfico con TomTom:** `trafico-tomtom.patch`. En pausa: falta confirmar la licencia y no hay clave. Choca con el Mapa actual en seis archivos, por eso no se unió.
7. **Idea de José (27/12): usar los teléfonos como sismógrafo.** Reabre lo que ADR-019 descartó. La web solo lee el acelerómetro con la app abierta en pantalla. Detectar de fondo pide una app Android nativa (en iPhone, Apple no lo permite), un servidor que cruce muchos teléfonos quietos y enchufados, y bastantes usuarios por zona. Android ya trae las alertas de sismo de Google (llegaron a Lima en 2023) y la costa tiene las sirenas del SASPe. Hecho (PR 77, José dio el sí el 27/12): Inicio y la pestaña Sismos explican en Android cómo revisar esas alertas. El menú cambia de nombre y lugar según la marca (PR 78): falta seguir los pasos en teléfonos reales, sobre todo Honor y Xiaomi. Propuesta sin decidir: después del estreno, un prototipo que solo registre y se compare con el IGP, sin alertar.

## Espera a José

- La cuenta de Google Cloud, su facturación y los pasos de `docs/DIA-26.md`. Los comandos que crean recursos, gastan o tocan secretos los ejecuta él. La guía se ensayó en local el 27/12 (PR 79). Antes de empezar falta instalar Terraform en su PC; las variables de GitHub y el entorno `prod` del paso 7 aún no existen. Después de abrir, mirar cuántas respuestas 503 salen en Cloud Run: si son frecuentes en días normales, la base necesita más procesador.
- Las pruebas en celulares reales: Círculo entre dos teléfonos, GPS apagado, modo avión y publicar con el texto más largo.
- Validar las decisiones en «propuesta» de `src/data/decisiones.json` (las últimas: ADR-143 a ADR-160) y el texto nuevo de consentimiento. En ADR-148 José ya confirmó (27/12) que la categoría urgente manda sobre la distancia; falta que valide el resto, como 105, 116 y 106 arriba de las tarjetas.
- Abrir un aviso en un teléfono y decidir si basta la media altura (ADR-151): en pantallas chicas, «Yo también lo vi» queda debajo.
- Decidir si 30 avisos por minuto desde una misma conexión de internet alcanzan, o suben a 100 (ADR-155).
- El teléfono de Donrose: en la app dirá «Teléfono por confirmar».

## Sin probar en ningún lado

Celulares reales, Safari, Firefox, la app instalada, la entrada real con Google y un lector de pantalla.

## Numeración

Próximo ADR: 161 (157 es el reintento; 158 a 160, del PR 90: código del Círculo, margen de la ubicación y «Atrás» en Reportar). Próximo hallazgo de QA: V2-138. Último riesgo usado: R-48.
