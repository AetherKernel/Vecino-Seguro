# 05 · Pendientes

> Actualizado: 2026-11-29 · Hallazgos de seguridad abiertos: [docs/REVISION-PENDIENTE.md](../docs/REVISION-PENDIENTE.md)

| ID | Prioridad | Pendiente |
|---|---|---|
| VS-01 | Alta | ADR que retire Arbitrum Sepolia y reemplace ADR-030, 049, 050 y 051; quitar Privy, `/api/gas` y los scripts del grifo |
| VS-02 | Alta | ADR y construcción del backend en Cloud Run con Postgres (Neon en Staging, Cloud SQL en Producción) |
| VS-03 | Alta | Custodia de la clave del vínculo de identidad y regla de inmutabilidad antes de conectar `vinculo-identidad.ts` (ADR-103) |
| VS-04 | Media | Resolver los hallazgos 1–8 de `docs/REVISION-PENDIENTE.md` (círculo y canal) |
| VS-05 | Media | Revisar el PR #1 de Alexis y cerrar la rama `resolve/missings` |
| VS-06 | Media | Infraestructura como código y workflow con Workload Identity Federation, apagados hasta tener facturación |

## Hechos

| ID | Fecha | Qué |
|---|---|---|
| VS-H1 | 2026-11-29 | `vinculo-identidad.ts` y sus tests traídos desde `resolve/missings` (ADR-103) |
| VS-H2 | 2026-11-29 | Código de Drive archivado en la rama `archive/foundry-semaphore`; Drive deja de guardar código |
| VS-H3 | 2026-11-29 | `.ai-context/` y el núcleo del Design System agregados al repo |
