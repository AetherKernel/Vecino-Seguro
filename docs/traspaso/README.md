# Traspaso del 26 de diciembre de 2026

Carpeta temporal de la rama `JoseFlores`. No se une a `staging` ni a `main`: cuando un pendiente se resuelve, se borra de aquí. Los responsables y fechas siguen en el [Project](https://github.com/orgs/AetherKernel/projects/3).

## Dónde está cada cosa

| Rama | Qué tiene |
|---|---|
| `main` | La app pública (www.vecinoseguro.tech). Cada aviso se guarda solo en el teléfono |
| `staging` | Ensayo (ensayo.vecinoseguro.tech), con mapa compartido, Motion y las mejoras cortas del Mapa (PR 72) |
| `JoseFlores` | Lo de `staging`, más esta carpeta |

**Para el estreno**, José eligió `staging` con Motion (26 de diciembre). No pasó el QA completo que sí tuvo `70bb72e`. Falta que confirme el servidor: los pasos están en `docs/DIA-26.md`.

## Pendiente, en orden

1. **QA de la versión del estreno**, en todos los tamaños y estilos: Mapa, Inicio, Reportar, Círculo y Cuenta. El próximo hallazgo es V2-109.
2. **Fallos del Mapa abiertos** (`qa-mapa-6-a-15.md`): V2-095, V2-099, V2-102 a V2-107.
3. **Mejoras del Mapa que faltan:** las partes grandes de la 1, la 2 y la 5 (`qa-mapa-1-a-5.md`), y de la 6 a la 15, salvo la 8 y la 10, que ya están.
4. **Hospitales:** `hospitales.md`. La lista de 206 ya está en la app; la de 212 espera el visto bueno de José.
5. **GPS en iPhone:** `gps-iphone.patch` (R-47). Se aplica solo si un iPhone real, quieto y con la pantalla encendida, deja de compartir su ubicación. Choca en un párrafo de `.ai-context/01-logica.md`.
6. **Tráfico con TomTom:** `trafico-tomtom.patch`. En pausa: falta confirmar la licencia y no hay clave. Choca con el Mapa actual en seis archivos, por eso no se unió.

## Espera a José

- La cuenta de Google Cloud, su facturación y los pasos de `docs/DIA-26.md`. Los comandos que crean recursos, gastan o tocan secretos los ejecuta él.
- Las pruebas en celulares reales: Círculo entre dos teléfonos, GPS apagado, modo avión y publicar con el texto más largo.
- Validar las decisiones en «propuesta» de `src/data/decisiones.json` (las últimas: ADR-143 a ADR-146) y el texto nuevo de consentimiento.
- El visto bueno para los seis hospitales nuevos.

## Sin probar en ningún lado

Celulares reales, Safari, Firefox, la app instalada, la entrada real con Google y un lector de pantalla.

## Numeración

Próximo ADR: 147. Próximo hallazgo de QA: V2-109. Último riesgo usado: R-48.
