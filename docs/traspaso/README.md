# Traspaso del 26 de diciembre de 2026

Carpeta temporal de la rama `JoseFlores`. No se une a `staging` ni a `main`: cuando un pendiente se resuelve, se borra de aquí. Los responsables y fechas siguen en el [Project](https://github.com/orgs/AetherKernel/projects/3).

## Dónde está cada cosa

| Rama | Qué tiene |
|---|---|
| `main` | La app pública (www.vecinoseguro.tech). Cada aviso se guarda solo en el teléfono |
| `staging` | Ensayo (ensayo.vecinoseguro.tech), con mapa compartido, y las primeras animaciones con Motion |
| `JoseFlores` | Lo de `staging`, más el resto de las animaciones con Motion, más esta carpeta. Pasa las 1264 pruebas, pero nadie lo ha visto en pantalla |

**Para el estreno**, la versión revisada por QA es `70bb72e`, anterior a Motion. Lo que vino después tiene pruebas automáticas, pero no la revisión de QA. José decide cuál sale. Los pasos están en `docs/DIA-26.md`, que solo existe en `staging`.

## Pendiente, en orden

1. **Motion: revisar en pantalla lo que ya está escrito** y pasarlo a `staging`, pieza por pieza. Después de cada una, medir el peso con un build. En `JoseFlores`, los commits son:
   - `58fd652`: filtros y lista del Mapa.
   - `19c7581`: listas y tarjetas de Inicio, Círculo y Cuenta. Trae el arreglo de las filas que se podían tocar mientras salían, así que va junto con el anterior.
   - `d8d6e57`: pasos de Reportar y la confirmación al publicar.
   - `35b4a7f` y `6c12a5d`: capas del Mapa, punto elegido y cámara que cuenta con la hoja.

   La guía completa está en `motion.md`, y las herramientas para mirarlo, en `motion-herramientas/`. Falta correr `npm run backend:check` en esta rama.

   Falta escribir: lista y mapa que se responden, con «Ver en el mapa» en la hoja; grupos hasta zoom 16; margen de cámara bajo los filtros. ADR-143 sigue «propuesta» hasta que José lo vea en un celular.
2. **Mejoras del Mapa que midió QA:** `qa-mapa-1-a-5.md` y `qa-mapa-6-a-15.md`. Conviene empezar por la 10 (V2-094: el segundo toque de un doble toque activa algo de la ficha recién abierta). Después, las partes cortas de la 1, 2, 4 y 5.
3. **QA** de Motion en todos los tamaños y estilos, y de Inicio, Reportar, Círculo y Cuenta. El próximo hallazgo es V2-108.
4. **Hospitales:** `hospitales.md`. La lista de 206 está lista para aplicar; la de 212 espera el visto bueno de José.
5. **GPS en iPhone:** `gps-iphone.patch` (R-47). Se aplica solo si un iPhone real, quieto y con la pantalla encendida, deja de compartir su ubicación. Choca en un párrafo de `.ai-context/01-logica.md`.
6. **Tráfico con TomTom:** `trafico-tomtom.patch`. En pausa: falta confirmar la licencia y no hay clave. Choca con el Mapa actual en seis archivos, por eso no se unió.
7. **Arreglos leves:**
   - Barra de abajo: en el celular, la «p» de «Mapa» sale cortada (`BarraPestanas.tsx`). Comprobar si sigue igual en `staging`.
   - Cuenta: mientras carga muestra «0» y «Tus reportes (0)» (`PanelCuenta.tsx`).
   - Cuenta: con la lista caída y un reporte recién publicado, no avisa que faltan los demás.
   - V2-090: al cambiar de cuenta sin recargar, los avisos de la anterior siguen en «Tus reportes» hasta la lectura nueva (`AppProvider.tsx`).
   - V2-091: la foto de un aviso propio desaparece de su ficha en la lectura siguiente (`registro/api.ts`).
   - V2-093: con letra al 150 % a 360 px, «Tu zona» parte «Lurigancho» (`MiZona.tsx`).

## Espera a José

- La cuenta de Google Cloud, su facturación y los pasos de `docs/DIA-26.md`. Los comandos que crean recursos, gastan o tocan secretos los ejecuta él.
- Las pruebas en celulares reales: Círculo entre dos teléfonos, GPS apagado, modo avión y publicar con el texto más largo.
- Validar las 24 decisiones en «propuesta» de `src/data/decisiones.json` (la de Motion es ADR-143) y el texto nuevo de consentimiento.
- El visto bueno para los seis hospitales nuevos.

## Sin probar en ningún lado

Celulares reales, Safari, Firefox, la app instalada, la entrada real con Google y un lector de pantalla.

## Numeración

Próximo ADR: 144. Próximo hallazgo de QA: V2-108. Último riesgo usado: R-48.
