# 06 · API y MCP

> Actualizado: 2026-12-19. Tipos en `src/lib/api/contrato.ts`; rutas en `backend/src/app.ts`.

Vercel solo ejecuta `/api/auth/[...nextauth]` (Google, Auth.js v5) y reenvía el resto de `/api/...` a `BACKEND_URL` con
la cookie, que el backend descifra con `AUTH_SECRET`.

| Ruta | Sesión | Qué hace |
|---|---|---|
| `GET /api/reportes` | opcional | Listado (hasta 30 días); omite los ocultos salvo al autor |
| `POST /api/reportes` | sí y consentimiento | Publica; aplica anti-Sybil y corrobora a los cercanos |
| `POST /api/reportes/:id/corroboraciones` | sí y consentimiento | "Yo también lo vi" (hasta 300 m) |
| `POST /api/reportes/:id/denuncias` | sí y consentimiento | Denuncia; al tercer denunciante el aviso se oculta |
| `DELETE /api/reportes/:id` | autor | Borrado real |
| `GET`, `DELETE /api/mis-datos` | sí | Exportar o borrar la cuenta |
| `GET`, `PUT /api/consentimiento` | sí | Versión aceptada de los términos y opciones |
| `GET /api/registro` | no | Registro encadenado |
| `GET /api/salud` | no | Estado del servicio |
| `GET /api/sismos`, `POST /api/escalamiento` | no | Sismos del IGP y aviso a la autoridad |
| `POST /api/circulo/:id/invitacion`; `PUT`, `GET`, `DELETE /api/circulo/:id` | sí | Buzón cifrado; escribir y revocar exigen `x-vecino-escritura` |

Errores: `ErrorApi`. Límites por sesión y por IP guardados en Postgres. Ninguna ruta recibe identidad real ni
coordenadas sin truncar.

## MCP

N/A: el proyecto no expone ni consume servidores MCP.
