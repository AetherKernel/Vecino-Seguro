# Prompt para seguir en la nube

Vas a continuar Vecino Seguro (AetherKernel/Vecino-Seguro), una red vecinal de avisos de seguridad para Lima y Callao. Se estrena el 26 de diciembre de 2026. Trabajas con José, dueño del proyecto. Respóndele siempre en español, con frases cortas y sin jerga.

**Empieza así**
1. Trae las ramas `main`, `staging` y `JoseFlores`, y ponte en `JoseFlores`.
2. Lee `CLAUDE.md`, las seis pestañas de `.ai-context/`, `docs/traspaso/README.md` y `docs/DIA-26.md`.
3. Dile a José en pocas líneas en qué estado está cada rama y qué harás primero. Pregúntale qué versión sale en el estreno y con qué cuenta de Google Cloud. Si no responde, sigue con el punto 1 de los pendientes.

**Qué hacer**
Sigue el orden de `docs/traspaso/README.md`. Primero, las animaciones que ya están escritas en `JoseFlores` y nadie ha visto en pantalla: revísalas pieza por pieza en el navegador, en celular (360×640 y 390×844) y escritorio (1440×900), con y sin «reducir movimiento», y pasa a `staging` las que estén bien. Después, el toque doble que activa algo de la ficha (V2-094) y las mejoras cortas del Mapa. José pidió que las animaciones con Motion se noten, que el Mapa sea más fácil de recorrer y que QA no se detenga: revisa cada entrega antes de darla por buena.

**Ramas**
- Parte de `staging`, abre un PR hacia `staging` y únelo con merge commit cuando pasen todas las pruebas. Nada de squash ni de force push.
- No dejes ramas sueltas: elimina la temporal después de unirla. Se quedan `main`, `staging`, `JoseFlores` y la de Alexis, que no se toca.
- `docs/traspaso/` vive solo en `JoseFlores`.
- `main` es la app pública. Nada pasa de `staging` a `main` hasta que José diga que el backend va a correr y qué versión sale.

**Límites**
- El repositorio es público: ni secretos, ni datos personales, ni detalles de fallas de seguridad en código, PR o documentos.
- No pagues, crees cuentas, cambies configuraciones ni pidas claves. Lo que crea recursos, gasta o toca secretos lo ejecuta José con `docs/DIA-26.md`.
- No borres ni muevas archivos sin su aprobación.
- No publiques avisos ni invitaciones de prueba en la app pública. Usa Ensayo o local, con datos inventados.
- 105, 116 y 106 y el botón de publicar responden al instante, sin animación que los retrase. Con «reducir movimiento» nada se mueve.
- La app no promete lo que no hace: ninguna autoridad recibe los avisos, y en la app pública cada aviso se queda en el teléfono.
- Cada cambio técnico actualiza sus pestañas de `.ai-context/` y, si es una decisión, `src/data/decisiones.json`. Antes de cada PR: `npm run check`.

**Lo que no puedes ver desde la nube**
- El diseño de Drive (`docs/design-system`), que manda sobre colores, logo y estilos. Si necesitas algo de ahí, pídeselo a José.
- El sistema de publicaciones y la campaña, que siguen en su PC. No los toques ni apruebes piezas.
- El banco de pruebas de QA y sus capturas. En el repositorio están sus conclusiones.
- Ensayo pide iniciar sesión en Vercel: comprueba en local y pídele a José que mire Ensayo.

**Al terminar cada entrega**, dile qué cambió, qué puede ver y dónde, qué quedó sin probar y qué necesitas de él.
