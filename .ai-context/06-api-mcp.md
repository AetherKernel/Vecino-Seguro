# 06 · API y MCP

> Actualizado: 2026-11-29 · Todas son Route Handlers de Next.js en Vercel (`src/app/api`).

| Método | Ruta | Qué hace | Estado |
|---|---|---|---|
| `GET`, `POST` | `/api/auth/[...nextauth]` | Login con Google (Auth.js v5) | Activa |
| `POST` | `/api/escalamiento` | Responde 410 antes de leer el cuerpo, aunque haya `ESCALATION_WEBHOOK_URL` (ADR-116); el código de antes queda tras un interruptor | Apagada |
| `GET` | `/api/sismos` | Trae los sismos oficiales del IGP y los recorta a lo reciente (evita CORS y abrir la CSP) | Activa |
| `PUT`, `GET`, `DELETE` | `/api/circulo/[vinculoId]` | Buzón efímero de sobres cifrados del círculo; Upstash con TTL | Activa |
| `POST` | `/api/gas` | Grifo de ETH de testnet para la wallet embebida | Apagada: responde 410 desde ADR-114; su retiro está propuesto ([02](02-arquitectura.md)) |

Ninguna ruta recibe identidad real ni coordenadas sin truncar; la posición del Círculo es exacta, pero llega en un sobre cifrado que el servidor no puede abrir.

## MCP

N/A: el proyecto no expone ni consume servidores MCP.
