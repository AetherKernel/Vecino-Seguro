# 02 · Arquitectura

> Actualizado: 2026-11-29 · Detalle por capa (generado): [docs/ARQUITECTURA.md](../docs/ARQUITECTURA.md) ·
> Despliegue: [docs/DESPLIEGUE.md](../docs/DESPLIEGUE.md)

## Hoy (en `main`)

| Capa | Estado | Tecnología | Código |
|---|---|---|---|
| Interfaz | Listo | Next.js 15 (App Router), React 19, Tailwind 4 | `src/app`, `src/components` |
| Dominio | Listo | TypeScript estricto, funciones puras con Vitest | `src/lib` |
| Estado | Simulado | React Context + `localStorage` | `src/lib/repositorio.ts` |
| Cadena | Se retira | viem, Privy, contratos Hardhat en Arbitrum Sepolia | `src/lib/chain`, `contracts/` |
| Evidencia | Simulado | IPFS / Pinata | `src/lib/storage` |
| API | Listo | Route Handlers de Next.js en Vercel ([06](06-api-mcp.md)) | `src/app/api` |
| Acceso | Listo | Auth.js v5 con Google, JWT en cookie | `src/auth.ts` |
| Despliegue | Listo | Vercel desde `main`, GitHub Actions, CSP en `next.config.ts` | `vercel.json`, `.github/workflows/ci.yml` |

```mermaid
flowchart LR
    U[Navegador del vecino] --> V[Vercel: Next.js]
    V --> API[Route Handlers /api]
    API --> R[(Upstash Redis: sobres del círculo)]
    API --> IGP[IGP: sismos oficiales]
    API --> W[Webhook de la autoridad]
    U --> IPFS[(IPFS / Pinata)]
    U -. se retira .-> ARB[Arbitrum Sepolia]
```

## Propuesto (no construido)

Backend fuera de Vercel; el frontend se queda en Vercel y le reenvía `/api/...` para conservar la cookie de sesión.

| Entorno | Backend | Base de datos | Región |
|---|---|---|---|
| Staging | Cloud Run, escala a cero | Neon Free (Postgres) | São Paulo |
| Producción | Cloud Run con `min-instances=1` y tope de instancias | Cloud SQL for PostgreSQL | `southamerica-east1` |

La facturación de Google Cloud la abre otra persona del equipo con el trial; los proyectos se crean sin facturación
y luego se vinculan. Falta el ADR (VS-01, VS-02 en [05](05-pendientes.md)).

## Repositorio

- Código solo en GitHub: `AetherKernel/Vecino-Seguro`. Google Drive guarda únicamente `notebooks/` y una copia del
  Design System.
- Rama `archive/foundry-semaphore`: el diseño anterior (Foundry + Semaphore V4 + Ponder) que vivía solo en Drive.
- Design System del proyecto: [docs/design-system/README.md](../docs/design-system/README.md).

## Tests y chequeos

`npm run check` = preflight + validación de `src/data` + docs generados al día + typecheck + lint + Vitest.
No se da nada por listo sin que pase.
