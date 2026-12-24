# 05 · Pendientes y riesgos

> Actualizado: 2026-12-22

## Pendientes

Los pasos, próximos pasos y responsables están en el Project
[PY-Vecino-Seguro](https://github.com/orgs/AetherKernel/projects/3). Este repo no mantiene una lista propia.

## Riesgos vigentes

"Vigente" = confirmado leyendo el código el 2026-11-29. "Verificar" = viene de la auditoría del 9 de agosto y no se
pudo confirmar solo leyendo el código.

| ID | Riesgo | Estado |
|---|---|---|
| R-01 | El anti-Sybil es un rate-limit más corroboración: alguien con varios dispositivos todavía puede farmear | Vigente |
| R-02 | La revelación selectiva es una demostración: no hay custodio legal ni firmas reales de plataforma y autoridad | Vigente |
| R-03 | El buzón del círculo no exige prueba de propiedad: quien capture un `vinculoId` puede sobrescribir o borrar sobres (no leerlos). Propuesta: token de escritura HMAC | Vigente |
| R-04 | La revocación del círculo dura el TTL del canal (15 min): pasado ese tiempo el observador ve "sin señal" en vez de "dejó de compartir" | Vigente |
| R-05 | Las invitaciones del círculo no caducan | Vigente |
| R-06 | Claves del círculo y del vínculo en `localStorage`: un XSS se las llevaría. Mitigado por la CSP estricta | Vigente |
| R-07 | El rate-limit del buzón cuenta por instancia de Vercel, no globalmente | Vigente |
| R-08 | Sin credenciales de Google, el buzón del círculo queda abierto: no desplegar el canal a producción sin login | Verificar |
| R-09 | La revocación llega al observador en su siguiente consulta (≤ 20 s), aunque el texto dice "de inmediato" | Verificar |
| R-10 | Sobres sin AAD que los ate a su vínculo (teórico: cada vínculo tiene clave propia) | Vigente |
| R-17 | Ninguna autoridad recibe avisos: desde ADR-116 la app ni siquiera ofrece enviarlos y `/api/escalamiento` responde 410. La portada, la landing, los metadatos, la tarjeta OG y el README dicen que la app todavía no avisa a la policía ni al serenazgo y llevan a los botones 105, 116 y 106. La portada, el mapa, Cuenta, la landing y el manifiesto ya no mencionan la cadena; los ADR conservan el hackathon | Vigente |
| R-18 | Estreno el 26 de diciembre de 2026 con la versión de `main`: sin backend desplegado y con la cadena apagada (ADR-114), cada aviso vive solo en el teléfono: no hay mapa compartido entre vecinos; el Círculo y los sismos van por rutas de Next.js. `staging` no se fusiona a `main` antes de desplegar el backend (`docs/DESPLIEGUE.md`) | Vigente |
| R-19 | La interfaz de `main` ya no muestra recompensas, VSG, saldo ni multiplicador (decisión de José del 20/12/2026, en línea con ADR-109 de `staging`): solo «N vecinos lo confirmaron» y los límites contra el abuso. Solo cambió la interfaz: el código sigue ahí sin uso visible (`recompensa` en el modelo del reporte, `recompensaTrasCorroborar`, `saldoRecompensas`, el contrato `TokenReward.sol` desplegado y las variables `NEXT_PUBLIC_TOKEN_REWARD_ADDRESS`), y el alias sigue siendo `vecino-NNNN` (ADR-109 lo ensancha en `staging`). El retiro completo y ADR-109 llegan con el paso de `staging` a `main`; en `main` no se copió ADR-109 porque describiría cambios que `main` no tiene | Vigente |
| R-20 | `src/data/hospitales.json` envejece y es parcial: se regenera a mano con `scripts/generar-hospitales.mjs` (RENIPRESS del 2026-11-30, licencia ODC-By, y OpenStreetMap del 2026-12-20); 281 de 317 establecimientos con camas o I-4 o superior tienen coordenadas en RENIPRESS y el horario es texto libre a veces cortado (ADR-113) | Vigente |
| R-21 | Producción tenía NEXT_PUBLIC_CHAIN_MODE=arbitrum y solo se apaga al fusionar este cambio. Consultado el contrato en el RPC público (bloque 295929385 hasta hoy): 6 avisos anclados de 2 firmantes, todos del 8 de agosto de 2026. Lo anclado antes de ADR-114 (huella, categoría, zona y ubicación redondeada de quien firmó) sigue en Arbitrum Sepolia y no se puede borrar; `/privacidad` y `/borrar-cuenta` lo dicen. Conviene quitar de Vercel NEXT_PUBLIC_CHAIN_MODE, NEXT_PUBLIC_PRIVY_APP_ID, GAS_DRIP_PRIVATE_KEY, las direcciones de contratos y ESCALATION_WEBHOOK_URL (ya no hacen nada) y revisar si hay registros de `/api/escalamiento` que borrar | Vigente |
| R-22 | Sin uso en ninguna pantalla, a la espera de que una persona apruebe borrarlos: `ResumenRed`, `PortalMapa`, `VistaEventosPublica`, `TarjetaUbicacion`, `RevelacionSelectiva` (ya no se muestra en Cuenta), `FirmaDigital`, `ProveedorPrivy` (passthrough), el adaptador de Arbitrum con `src/lib/chain/eventos.ts`, `/api/gas`, `/api/escalamiento` (responde 410) y el componente `EstadoDelAviso` solo para avisos viejos | Vigente |
| R-23 | El resumen «Tu zona» solo ve los avisos guardados en este teléfono: un «aún no hay avisos» no significa que no pase nada, y la tarjeta lo dice. Cambia cuando haya red compartida | Vigente |
| R-24 | `/privacidad` y `/terminos` son un borrador de hechos, no el texto legal que pide la Ley 29733 (titular del banco de datos, finalidades, plazos, derechos ARCO, transferencia al extranjero, edad mínima) | Vigente |

Lo resuelto se borra de esta pestaña: su registro es el commit que lo resolvió (`git log`).
