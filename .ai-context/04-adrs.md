# 04 · ADRs

> Actualizado: 2026-11-29

Las decisiones de este repo viven en [src/data/decisiones.json](../src/data/decisiones.json), validadas en CI y
publicadas en [docs/DECISIONES.md](../docs/DECISIONES.md) (generado con `npm run docs`). Esta pestaña no las copia:
las enlaza, para que no se desincronicen.

## Las que más pesan hoy

| ID | Estado | Decisión |
|---|---|---|
| ADR-035 | Aceptada | Puerta de acceso selectiva con Google: navegar es libre; reportar y el círculo piden sesión |
| ADR-046 | Aceptada | Círculo de cuidado por QR o enlace, cifrado de extremo a extremo |
| ADR-050 | Aceptada (se reemplaza) | Privy con wallet embebida para firmar anclajes |
| ADR-051 | Aceptada (se reemplaza) | Grifo automático de gas de testnet |
| ADR-056 | Aceptada | La evidencia se limpia de metadatos y se comprime en el dispositivo |
| ADR-103 | Aceptada | El vínculo cifrado de identidad entra como función pura, sin conectarlo |

El retiro de Arbitrum Sepolia y el backend con Postgres todavía no tienen ADR: ver VS-01 y VS-02 en
[05](05-pendientes.md).
