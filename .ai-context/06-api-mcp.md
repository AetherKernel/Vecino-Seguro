# 06 · API y MCP

> Actualizado: 2026-12-28. Tipos en `src/lib/api/contrato.ts`; rutas en `backend/src/app.ts`.

Vercel ejecuta `/api/auth/[...nextauth]` (Google, Auth.js v5) y reenvía el resto de `/api/...` a `BACKEND_URL` con
la cookie, que el backend descifra con `AUTH_SECRET`. En Ensayo, sin `BACKEND_URL` y con `BACKEND_EN_VERCEL=1`, esas rutas
las atiende la misma app dentro de Vercel (ADR-124): cerrada responde 404 y sin configuración, 503.

| Ruta | Sesión | Qué hace |
|---|---|---|
| `GET /api/reportes` | opcional | Listado (hasta 30 días, los 500 más nuevos de cada categoría; `completaDesde` dice desde cuándo no falta ninguno y `completaDesdePorCategoria`, lo mismo para cada categoría recortada, ADR-170); omite los ocultos salvo al autor. Con `version`, si nada cambió para quien pregunta responde `sinCambios` sin la lista (ADR-164) |
| `POST /api/reportes` | sí y consentimiento | Publica; aplica anti-Sybil y corrobora a los cercanos. Con la cabecera `idempotency-key`, repetir un envío ya guardado responde 200 con ese aviso (ADR-157) |
| `POST /api/reportes/:id/corroboraciones` | sí y consentimiento | "Yo también lo vi" (hasta 300 m) |
| `POST /api/reportes/:id/denuncias` | sí y consentimiento | Denuncia; al tercer denunciante el aviso se oculta |
| `DELETE /api/reportes/:id` | autor | Borrado real |
| `GET`, `DELETE /api/mis-datos` | sí | Exportar o borrar la cuenta |
| `GET`, `PUT /api/consentimiento` | sí | Versión aceptada de los términos y opciones |
| `GET /api/registro` | no | Registro encadenado |
| `GET /api/salud` | no | Estado del servicio |
| `GET /api/sismos`, `POST /api/escalamiento` | no | Sismos del IGP y aviso a la autoridad |
| `POST /api/circulo/:id/invitacion`; `PUT`, `GET`, `DELETE /api/circulo/:id` | sí | Buzón cifrado; escribir y revocar exigen `x-vecino-escritura` |

Si el buzón ya no admite ese vínculo, el error de `PUT` o `DELETE` trae `motivo` (ADR-162): `invitacion_vencida` (410),
`token_invalido` o `revocado` (403). La app deja de enviar con él; con cualquier otro fallo, reintenta.

Con `PROXY_SECRET` en los dos servidores (ADR-132), Vercel agrega `x-vecino-ip` y `x-vecino-proxy` y el límite por IP solo cree en esa IP
(IPv4, o la red /64 de una IPv6). `CF-Connecting-IP` solo cuenta en los dominios de `DOMINIO_CLOUDFLARE`, por defecto `www.vecinoseguro.tech`;
una llamada sin el secreto comparte un cupo único. Sin la variable cuenta `x-forwarded-for`.

Con el servicio lleno (ADR-153), 503 `servicio_ocupado` y `Retry-After`: enseguida si la instancia ya atiende 100
peticiones (`MAX_EN_CURSO`), o cuando la base no da una conexión o una respuesta a tiempo. `/api/salud`, `GET /api/reportes` y
`/api/sismos` no se rechazan por atender muchas a la vez: los dos últimos salen de la memoria.

Límites por minuto (ADR-155, `LIMITES_TASA`): leer cuenta por sesión; el tope por IP es alto y vive en la memoria de cada instancia
(`http/cupos.ts`). Lo que publica, confirma, denuncia o borra cuenta por sesión y por IP en Postgres. Cada 2 s, o en
el momento con `reciente=1` y sesión, el servidor pregunta a la base si algún aviso cambió y solo entonces relee los grupos de avisos que cambiaron, no la lista entera
(`lista.ts`, ADR-164). Cada instancia hace una sola de estas lecturas a la vez.

Errores: `ErrorApi`. Ninguna ruta recibe identidad real ni
coordenadas sin truncar; la posición del Círculo es exacta, pero llega en un sobre cifrado que el servidor no puede abrir.

## MCP

N/A: el proyecto no expone ni consume servidores MCP.
