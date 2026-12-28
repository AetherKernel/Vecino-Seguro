# Traspaso del 28 de diciembre de 2026

Carpeta temporal de la rama `JoseFlores`. No se une a `staging` ni a `main`: cuando un pendiente se resuelve, se borra de aquí. Los responsables y fechas siguen en el [Project](https://github.com/orgs/AetherKernel/projects/3).

## Dónde está cada cosa

| Rama | Qué tiene |
|---|---|
| `main` | La app pública (www.vecinoseguro.tech). Cada aviso se guarda solo en el teléfono |
| `staging` | Ensayo (ensayo.vecinoseguro.tech), con mapa compartido, Motion, las mejoras 2, 5, 6, 7, 11, 12 y 13 del Mapa y los hallazgos de QA corregidos hasta V2-115. Últimos: PR 82 (conexiones de la base, ADR-153), PR 83 (el Círculo ya no inventa ubicaciones, y textos más claros, ADR-156) y PR 84 (leer se cuenta por persona, ADR-155) |
| `JoseFlores` | Lo de `staging`, más esta carpeta |

**Para el estreno**, José eligió `staging` con Motion (26 de diciembre). QA revisó hasta el PR 81 (28 de diciembre) y no halló nada que lo frene; ahora revisa el 83 y el 84. El 82 no se ha probado con carga real. Falta que confirme el servidor: los pasos están en `docs/DIA-26.md`.

## Pendiente, en orden

1. **Corregir lo que halló QA** (15 hallazgos: 5 medios y 10 bajos; V2-121 salió en el PR 83):
   - Mapa, ficha y estilos: V2-116, V2-122 (parte del Mapa), V2-123, V2-124 y V2-127 a V2-131. El medio es V2-127: con letra grande, el 105, 116 y 106 quedan fuera de la vista.
   - Inicio, Círculo y Reportar: V2-117, V2-118, V2-120, V2-122 (parte de Inicio), V2-125 y V2-126. Medios: un GPS tardío cambia el distrito elegido, el Círculo no dice que la ubicación es imprecisa, y «Atrás» en Reportar borra lo escrito.
   - Servidor: V2-119 (medio). Si se pierde la respuesta, un aviso ya publicado parece no publicado.
2. **En curso:** los filtros del Mapa en una sola fila, con la fecha en un botón (José lo aprobó el 27/12; ADR-154, cierra lo que falta de V2-107); cinco centros de salud nuevos; y el arreglo del Círculo para `main`, que todavía inventa la ubicación de un contacto agregado a mano. Después, los textos del Mapa y los nombres «aviso» y «reporte», que señaló el Auditor. Los créditos plegables siguen sin decidir.
3. **Mejoras del Mapa que faltan:** el resto de la 1 (`qa-mapa-1-a-5.md`), parte de la 9, la 15, la rueda más rápida, y que en la 7 los nombres de distrito esquiven los grupos (`qa-mapa-6-a-15.md`).
4. **Hospitales:** `hospitales.md`. La lista de 206 ya está en la app. José aprobó cinco más el 28/12 (serán 211); San Felipe de La Molina queda fuera porque su aseguradora la marca como atención ambulatoria.
5. **GPS en iPhone:** `gps-iphone.patch` (R-47). Se aplica solo si un iPhone real, quieto y con la pantalla encendida, deja de compartir su ubicación. Choca en un párrafo de `.ai-context/01-logica.md`.
6. **Tráfico con TomTom:** `trafico-tomtom.patch`. En pausa: falta confirmar la licencia y no hay clave. Choca con el Mapa actual en seis archivos, por eso no se unió.
7. **Idea de José (27/12): usar los teléfonos como sismógrafo.** Reabre lo que ADR-019 descartó. La web solo lee el acelerómetro con la app abierta en pantalla. Detectar de fondo pide una app Android nativa (en iPhone, Apple no lo permite), un servidor que cruce muchos teléfonos quietos y enchufados, y bastantes usuarios por zona. Android ya trae las alertas de sismo de Google (llegaron a Lima en 2023) y la costa tiene las sirenas del SASPe. Hecho (PR 77, José dio el sí el 27/12): Inicio y la pestaña Sismos explican en Android cómo revisar esas alertas. El menú cambia de nombre y lugar según la marca (PR 78): falta seguir los pasos en teléfonos reales, sobre todo Honor y Xiaomi. Propuesta sin decidir: después del estreno, un prototipo que solo registre y se compare con el IGP, sin alertar.

## Espera a José

- La cuenta de Google Cloud, su facturación y los pasos de `docs/DIA-26.md`. Los comandos que crean recursos, gastan o tocan secretos los ejecuta él. La guía se ensayó en local el 27/12 (PR 79). Antes de empezar falta instalar Terraform en su PC; las variables de GitHub y el entorno `prod` del paso 7 aún no existen. Después de abrir, mirar cuántas respuestas 503 salen en Cloud Run: si son frecuentes en días normales, la base necesita más procesador.
- Las pruebas en celulares reales: Círculo entre dos teléfonos, GPS apagado, modo avión y publicar con el texto más largo.
- Validar las decisiones en «propuesta» de `src/data/decisiones.json` (las últimas: ADR-143 a ADR-153, ADR-155 y ADR-156) y el texto nuevo de consentimiento. En ADR-148 José ya confirmó (27/12) que la categoría urgente manda sobre la distancia; falta que valide el resto, como 105, 116 y 106 arriba de las tarjetas.
- Abrir un aviso en un teléfono y decidir si basta la media altura (ADR-151): en pantallas chicas, «Yo también lo vi» queda debajo.
- Decidir si 30 avisos por minuto desde una misma conexión de internet alcanzan, o suben a 100 (ADR-155).
- El teléfono de Donrose: en la app dirá «Teléfono por confirmar».

## Sin probar en ningún lado

Celulares reales, Safari, Firefox, la app instalada, la entrada real con Google y un lector de pantalla.

## Numeración

Próximo ADR: 157 (153 a 156 están en uso: conexiones, filtros, límites y Círculo). Próximo hallazgo de QA: V2-132. Último riesgo usado: R-48.
