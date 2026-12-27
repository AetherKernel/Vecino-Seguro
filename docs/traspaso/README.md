# Traspaso del 27 de diciembre de 2026

Carpeta temporal de la rama `JoseFlores`. No se une a `staging` ni a `main`: cuando un pendiente se resuelve, se borra de aquí. Los responsables y fechas siguen en el [Project](https://github.com/orgs/AetherKernel/projects/3).

## Dónde está cada cosa

| Rama | Qué tiene |
|---|---|
| `main` | La app pública (www.vecinoseguro.tech). Cada aviso se guarda solo en el teléfono |
| `staging` | Ensayo (ensayo.vecinoseguro.tech), con mapa compartido, Motion, las mejoras cortas del Mapa (PR 72) sus fallos abiertos corregidos (PR 73) los hallazgos de QA (PR 74) las mejoras 6, 7 y 11 del Mapa (PR 75), dos fallos bajos de QA (PR 76) y el aviso de las alertas de sismo de Android (PR 77 y 78) |
| `JoseFlores` | Lo de `staging`, más esta carpeta |

**Para el estreno**, José eligió `staging` con Motion (26 de diciembre). QA revisó `d2a1de6` (PR 73 a 75) el 27 de diciembre y no halló nada que lo frene; los PR 76 a 78 aún no los revisó. Falta que confirme el servidor: los pasos están en `docs/DIA-26.md`.

## Pendiente, en orden

1. **QA de lo que cambiaron los PR 76 y 77**, y lo que sigue sin probar: Ensayo desplegado, GPS impreciso o bloqueado, «Atrás» del teléfono, crear un estilo y borrar la cuenta.
2. **Hallazgos abiertos:** V2-111 sigue a 320 px. V2-107 quedó en parte: al arrastrar el mapa un grupo aún puede quedar tapado; el 27/12 José aprobó dejar los filtros en una sola fila, con la fecha en un botón (ADR-150, en curso). Los créditos plegables siguen sin decidir.
3. **Mejoras del Mapa que faltan:** las partes grandes de la 1, la 2 y la 5 (`qa-mapa-1-a-5.md`), y de la 6 a la 15, salvo la 6, 7, 8, 10, 11 y 14, que ya están (en la 7 falta que los nombres de distrito esquiven los grupos).
4. **Hospitales:** `hospitales.md`. La lista de 206 ya está en la app; la de 212 espera el visto bueno de José.
5. **GPS en iPhone:** `gps-iphone.patch` (R-47). Se aplica solo si un iPhone real, quieto y con la pantalla encendida, deja de compartir su ubicación. Choca en un párrafo de `.ai-context/01-logica.md`.
6. **Tráfico con TomTom:** `trafico-tomtom.patch`. En pausa: falta confirmar la licencia y no hay clave. Choca con el Mapa actual en seis archivos, por eso no se unió.
7. **Idea de José (27/12): usar los teléfonos como sismógrafo.** Reabre lo que ADR-019 descartó. La web solo lee el acelerómetro con la app abierta en pantalla. Detectar de fondo pide una app Android nativa (en iPhone, Apple no lo permite), un servidor que cruce muchos teléfonos quietos y enchufados, y bastantes usuarios por zona. Android ya trae las alertas de sismo de Google (llegaron a Lima en 2023) y la costa tiene las sirenas del SASPe. Hecho (PR 77, José dio el sí el 27/12): Inicio y la pestaña Sismos explican en Android cómo revisar esas alertas. El menú cambia de nombre y lugar según la marca (PR 78): falta seguir los pasos en teléfonos reales, sobre todo Honor y Xiaomi. Propuesta sin decidir: después del estreno, un prototipo que solo registre y se compare con el IGP, sin alertar.

## Espera a José

- La cuenta de Google Cloud, su facturación y los pasos de `docs/DIA-26.md`. Los comandos que crean recursos, gastan o tocan secretos los ejecuta él. La guía se ensayó en local el 27/12 (PR 79). Antes de empezar falta instalar Terraform en su PC; las variables de GitHub y el entorno `prod` del paso 7 aún no existen.
- Las pruebas en celulares reales: Círculo entre dos teléfonos, GPS apagado, modo avión y publicar con el texto más largo.
- Validar las decisiones en «propuesta» de `src/data/decisiones.json` (las últimas: ADR-143 a ADR-149) y el texto nuevo de consentimiento. En ADR-148 José ya confirmó (27/12) que la categoría urgente manda sobre la distancia; falta que valide el resto, como 105, 116 y 106 arriba de las tarjetas.
- El visto bueno para los seis hospitales nuevos.

## Sin probar en ningún lado

Celulares reales, Safari, Firefox, la app instalada, la entrada real con Google y un lector de pantalla.

## Numeración

Próximo ADR: 153 (150 y 151 los usa el Mapa; 152, el PR 79). Próximo hallazgo de QA: V2-116. Último riesgo usado: R-48.
