# 06 · API y MCP

> Actualizado: 2026-11-29 · Todas son Route Handlers de Next.js en Vercel (`src/app/api`).

| Método | Ruta | Qué hace | Estado |
|---|---|---|---|
| `GET`, `POST` | `/api/auth/[...nextauth]` | Login con Google (Auth.js v5) | Activa |
| `POST` | `/api/escalamiento` | Valida el aviso, emite un folio y lo reenvía a `ESCALATION_WEBHOOK_URL` si existe (corta a los 4 s) | Activa |
| `GET` | `/api/sismos` | Trae los sismos oficiales del IGP y los recorta a lo reciente (evita CORS y abrir la CSP) | Activa |
| `PUT`, `GET`, `DELETE` | `/api/circulo/[vinculoId]` | Buzón efímero de sobres cifrados del círculo; Upstash con TTL | Activa |
| `POST` | `/api/gas` | Grifo de ETH de testnet para la wallet embebida | Activa; su retiro está propuesto ([02](02-arquitectura.md)) |

Ninguna ruta recibe identidad real ni coordenadas sin truncar.

## MCP

N/A: el proyecto no expone ni consume servidores MCP.
