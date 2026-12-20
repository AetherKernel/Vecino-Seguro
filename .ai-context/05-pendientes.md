# 05 · Pendientes y riesgos

> Actualizado: 2026-12-20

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
| R-17 | Ninguna autoridad recibe avisos sin `ESCALATION_WEBHOOK_URL`: la pantalla lo dice (ADR-111) y la portada, la landing, los metadatos, la tarjeta OG y el README dicen que el aviso está en preparación y llevan a los botones 105, 116 y 106. Siguen las menciones a Arbitrum Sepolia, ciertas en `main`, y los ADR conservan el hackathon | Vigente |
| R-18 | Estreno el 26 de diciembre de 2026 con la versión de `main`: sin backend desplegado, y con la cadena en modo simulado, cada reporte vive en el teléfono (sin mapa compartido entre vecinos); el Círculo y los sismos van por rutas de Next.js. `staging` no se fusiona a `main` antes de desplegar el backend (`docs/DESPLIEGUE.md`) | Vigente |
| R-19 | La interfaz de `main` ya no muestra recompensas, VSG, saldo ni multiplicador (decisión de José del 20/12/2026, en línea con ADR-109 de `staging`): solo «N vecinos lo confirmaron» y los límites contra el abuso. Solo cambió la interfaz: el código sigue ahí sin uso visible (`recompensa` en el modelo del reporte, `recompensaTrasCorroborar`, `saldoRecompensas`, el contrato `TokenReward.sol` desplegado y las variables `NEXT_PUBLIC_TOKEN_REWARD_ADDRESS`), y el alias sigue siendo `vecino-NNNN` (ADR-109 lo ensancha en `staging`). El retiro completo y ADR-109 llegan con el paso de `staging` a `main`; en `main` no se copió ADR-109 porque describiría cambios que `main` no tiene | Vigente |
| R-20 | `src/data/hospitales.json` envejece y es parcial: se regenera a mano con `scripts/generar-hospitales.mjs` (RENIPRESS del 2025-08-07 y OpenStreetMap del 2026-12-20); solo 105 de 300 establecimientos con camas tienen coordenadas en RENIPRESS, el horario es texto libre a veces cortado y la licencia de RENIPRESS no está especificada (ADR-113) | Vigente |

Lo resuelto se borra de esta pestaña: su registro es el commit que lo resolvió (`git log`).
