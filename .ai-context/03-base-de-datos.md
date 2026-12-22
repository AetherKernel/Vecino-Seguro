# 03 · Base de datos

> Actualizado: 2026-11-29

## Hoy: no hay base de datos propia

| Dónde | Qué guarda | Código |
|---|---|---|
| `localStorage` del dispositivo | Reportes propios, alias, vínculos y claves del círculo | `src/lib/repositorio.ts`, `src/lib/circulo-repositorio.ts` |
| Upstash Redis (o un `Map` en memoria sin sus variables) | Sobres cifrados del círculo, con TTL | `src/app/api/circulo/[vinculoId]/route.ts` |
| IPFS | Evidencia sin metadatos | `src/lib/storage/index.ts` |
| Arbitrum (si `NEXT_PUBLIC_CHAIN_MODE=arbitrum`) | Hash del reporte, vínculo de identidad (el contrato de recompensas ya no se muestra, R-19) | `contracts/contracts/` |
| Cookie JWT (Auth.js) | Sesión de Google | `src/auth.ts` |

## Propuesta (no construida)

Postgres, si se formaliza el backend propuesto en [02](02-arquitectura.md). Tablas candidatas, sin esquema acordado: `reportes`, `corroboraciones`,
`registro_hashes` (reemplazo del anclaje) y, más adelante, `pagos`.
