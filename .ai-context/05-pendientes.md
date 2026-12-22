# 05 · Pendientes y riesgos

> Actualizado: 2026-12-21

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
| R-17 | Ninguna autoridad recibe avisos sin `ESCALATION_WEBHOOK_URL`: la pantalla lo dice (ADR-111) y la portada, la landing, los metadatos, la tarjeta OG y el README dicen que la app todavía no avisa a la policía ni al serenazgo y llevan a los botones 105, 116 y 106. La portada, el mapa, Cuenta, la landing y el manifiesto ya no mencionan la cadena ni la red de pruebas; siguen en `/arquitectura`, en el detalle de un reporte («Prueba en cadena») y en la tarjeta de firma digital de Cuenta (solo con Privy configurado), y los ADR conservan el hackathon | Vigente |
| R-18 | Estreno el 26 de diciembre de 2026 con la versión de `main`: sin backend desplegado, y con la cadena en modo simulado, cada reporte vive en el teléfono (sin mapa compartido entre vecinos); el Círculo y los sismos van por rutas de Next.js. `staging` no se fusiona a `main` antes de desplegar el backend (`docs/DESPLIEGUE.md`) | Vigente |
| R-19 | La interfaz de `main` ya no muestra recompensas, VSG, saldo ni multiplicador (decisión de José del 20/12/2026, en línea con ADR-109 de `staging`): solo «N vecinos lo confirmaron» y los límites contra el abuso. Solo cambió la interfaz: el código sigue ahí sin uso visible (`recompensa` en el modelo del reporte, `recompensaTrasCorroborar`, `saldoRecompensas`, el contrato `TokenReward.sol` desplegado y las variables `NEXT_PUBLIC_TOKEN_REWARD_ADDRESS`), y el alias sigue siendo `vecino-NNNN` (ADR-109 lo ensancha en `staging`). El retiro completo y ADR-109 llegan con el paso de `staging` a `main`; en `main` no se copió ADR-109 porque describiría cambios que `main` no tiene | Vigente |
| R-20 | `src/data/hospitales.json` envejece y es parcial: se regenera a mano con `scripts/generar-hospitales.mjs` (RENIPRESS del 2026-11-30, licencia ODC-By, y OpenStreetMap del 2026-12-20); 281 de 317 establecimientos con camas o I-4 o superior tienen coordenadas en RENIPRESS y el horario es texto libre a veces cortado (ADR-113) | Vigente |
| R-21 | `/api/gas` y la tarjeta de firma digital de Cuenta siguen en `main`: con Privy configurado y la cadena en modo `arbitrum`, el vecino ve «Activa tu firma digital» y la app deposita ETH de Sepolia en su wallet. Quitarlos rompe esa firma | Vigente |
| R-22 | `ResumenRed`, `PortalMapa`, `VistaEventosPublica` y `TarjetaUbicacion` ya no se usan en ninguna pantalla; siguen en el repo hasta que una persona apruebe borrarlos | Vigente |
| R-23 | El resumen «Tu zona» solo ve los avisos guardados en este teléfono: un «aún no hay avisos» no significa que no pase nada, y la tarjeta lo dice. Cambia cuando haya red compartida | Vigente |
| R-24 | `/privacidad` y `/terminos` son un borrador de hechos, no el texto legal que pide la Ley 29733 (titular del banco de datos, finalidades, plazos, derechos ARCO, transferencia al extranjero, edad mínima). Con `NEXT_PUBLIC_CHAIN_MODE=arbitrum` y una billetera conectada, el aviso (huella, categoría, zona, ubicación redondeada) queda en la red pública de pruebas y no se puede borrar: las páginas lo avisan solo en ese modo, y hay que confirmar que producción esté en `simulado` | Vigente |

Lo resuelto se borra de esta pestaña: su registro es el commit que lo resolvió (`git log`).
