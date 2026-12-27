# Traspaso del 27 de diciembre de 2026

Carpeta temporal de la rama `JoseFlores`. No se une a `staging` ni a `main`: cuando un pendiente se resuelve, se borra de aquí. Los responsables y fechas siguen en el [Project](https://github.com/orgs/AetherKernel/projects/3).

## Dónde está cada cosa

| Rama | Qué tiene |
|---|---|
| `main` | La app pública (www.vecinoseguro.tech). Cada aviso se guarda solo en el teléfono |
| `staging` | Ensayo (ensayo.vecinoseguro.tech), con mapa compartido, Motion, las mejoras cortas del Mapa (PR 72) sus fallos abiertos corregidos (PR 73) los hallazgos de QA (PR 74) y las mejoras 6, 7 y 11 del Mapa (PR 75) |
| `JoseFlores` | Lo de `staging`, más esta carpeta |

**Para el estreno**, José eligió `staging` con Motion (26 de diciembre). QA revisó `a282270` (PR 73 y 74) el 27 de diciembre y no halló nada que lo frene; el PR 75 aún no lo revisó. Falta que confirme el servidor: los pasos están en `docs/DIA-26.md`.

## Pendiente, en orden

1. **QA de lo que cambió el PR 75**, y lo que sigue sin probar: Ensayo desplegado, GPS impreciso o bloqueado, «Atrás» del teléfono, crear un estilo y borrar la cuenta.
2. **Hallazgos abiertos:** V2-111 sigue a 320 px. V2-107 quedó en parte: al arrastrar el mapa un grupo aún puede quedar tapado; pide una fila de filtros y créditos plegables, que decide José.
3. **Mejoras del Mapa que faltan:** las partes grandes de la 1, la 2 y la 5 (`qa-mapa-1-a-5.md`), y de la 6 a la 15, salvo la 6, 7, 8, 10, 11 y 14, que ya están (en la 7 falta que los nombres de distrito esquiven los grupos).
4. **Hospitales:** `hospitales.md`. La lista de 206 ya está en la app; la de 212 espera el visto bueno de José.
5. **GPS en iPhone:** `gps-iphone.patch` (R-47). Se aplica solo si un iPhone real, quieto y con la pantalla encendida, deja de compartir su ubicación. Choca en un párrafo de `.ai-context/01-logica.md`.
6. **Tráfico con TomTom:** `trafico-tomtom.patch`. En pausa: falta confirmar la licencia y no hay clave. Choca con el Mapa actual en seis archivos, por eso no se unió.
7. **Idea de José (27/12): usar los teléfonos como sismógrafo.** Reabre lo que ADR-019 descartó. La web solo lee el acelerómetro con la app abierta en pantalla. Detectar de fondo pide una app Android nativa (en iPhone, Apple no lo permite), un servidor que cruce muchos teléfonos quietos y enchufados, y bastantes usuarios por zona. Android ya trae las alertas de sismo de Google (llegaron a Lima en 2023) y la costa tiene las sirenas del SASPe. Propuesta: ahora, explicar en la app cómo activar las de Android; después del estreno, un prototipo que solo registre y se compare con el IGP, sin alertar.

## Espera a José

- La cuenta de Google Cloud, su facturación y los pasos de `docs/DIA-26.md`. Los comandos que crean recursos, gastan o tocan secretos los ejecuta él.
- Las pruebas en celulares reales: Círculo entre dos teléfonos, GPS apagado, modo avión y publicar con el texto más largo.
- Validar las decisiones en «propuesta» de `src/data/decisiones.json` (las últimas: ADR-143 a ADR-149) y el texto nuevo de consentimiento. En ADR-148 José ya confirmó (27/12) que la categoría urgente manda sobre la distancia; falta que valide el resto, como 105, 116 y 106 arriba de las tarjetas.
- El visto bueno para los seis hospitales nuevos.

## Sin probar en ningún lado

Celulares reales, Safari, Firefox, la app instalada, la entrada real con Google y un lector de pantalla.

## Numeración

Próximo ADR: 150. Próximo hallazgo de QA: V2-114. Último riesgo usado: R-48.
