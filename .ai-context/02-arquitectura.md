# 02 · Arquitectura

> Actualizado: 2026-11-29. Funcionalidades, código y tests: [docs/ARQUITECTURA.md](../docs/ARQUITECTURA.md)
> (generado). Despliegue: [docs/DESPLIEGUE.md](../docs/DESPLIEGUE.md). Aquí va solo el entorno y lo propuesto.

## Hoy (verificable en el repo)

| Pieza | Dónde |
|---|---|
| Frontend y rutas `/api` | Next.js en Vercel, desplegado desde `main` (`vercel.json`) |
| Hospitales y tráfico | `src/data/hospitales.json` (generado con `scripts/generar-hospitales.mjs` desde RENIPRESS y OpenStreetMap, ADR-113): estático, sin llamadas desde la app; el botón de tráfico es un enlace a Google Maps con el centro del distrito |
| Contratos | Paquete Hardhat aparte en `contracts/`; Vercel no lo compila |
| CI | `.github/workflows/ci.yml`: job "Verificación completa" (frontend) y job "Contratos", en push y PR a `main` y `staging` |
| Ramas | `main` estable, `staging` integración, ramas `feat/` y `fix/` por tarea (CLAUDE.md) |
| Código | Solo en GitHub (`AetherKernel/Vecino-Seguro`). La rama `archive/foundry-semaphore` guarda el diseño anterior |

## Propuesto, no decidido en el repo

Sin ADR todavía; su formalización es un ítem del Project ([05](05-pendientes.md)):

- Retirar Arbitrum Sepolia. Hoy el código lo sigue usando cuando `NEXT_PUBLIC_CHAIN_MODE=arbitrum`.
- Backend propio en Cloud Run con Postgres (Neon en Staging, Cloud SQL en Producción), con el frontend en Vercel
  reenviando `/api/...`.
