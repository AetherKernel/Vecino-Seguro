# 02 · Arquitectura

> Actualizado: 2026-12-22. Funcionalidades, código y tests: [docs/ARQUITECTURA.md](../docs/ARQUITECTURA.md)
> (generado). Despliegue: [docs/DESPLIEGUE.md](../docs/DESPLIEGUE.md). Aquí va solo el entorno y lo propuesto.

## Hoy (verificable en el repo)

| Pieza | Dónde |
|---|---|
| Frontend y rutas `/api` | Next.js en Vercel, desplegado desde `main` (`vercel.json`) |
| Hospitales y tráfico | `src/data/hospitales.json` (generado con `scripts/generar-hospitales.mjs` desde RENIPRESS de SUSALUD, noviembre de 2026, y OpenStreetMap, ADR-113): estático, sin llamadas desde la app; el botón de tráfico es un enlace a Google Maps con el centro del distrito |
| Portada y páginas del vecino | `/` (valor, reportar, llamar, hospitales, tu zona, sismo del IGP, Círculo, instalar), `/acerca`, `/landing`, `/privacidad` y `/terminos` (borrador en revisión legal), `/borrar-cuenta`. `/arquitectura` es interna: no está en la barra ni se enlaza desde `/acerca`, lleva `noindex` y no sale en el sitemap (que solo lista `/`, `/landing`, `/mapa`, `/acerca`, `/privacidad` y `/terminos`) |
| Notificaciones del Círculo | `public/sw.js` y `src/lib/notificaciones.ts` (ADR-112): `showNotification()` desde el service worker, con `new Notification()` solo como respaldo |
| Contratos | Paquete Hardhat aparte en `contracts/`; Vercel no lo compila |
| CI | `.github/workflows/ci.yml`: job "Verificación completa" (frontend) y job "Contratos", en push y PR a `main` y `staging` |
| Ramas | `main` estable, `staging` integración, ramas `feat/` y `fix/` por tarea (CLAUDE.md) |
| Código | Solo en GitHub (`AetherKernel/Vecino-Seguro`). La rama `archive/foundry-semaphore` guarda el diseño anterior |

## Propuesto, no decidido en el repo

Sin ADR todavía; su formalización es un ítem del Project ([05](05-pendientes.md)):

- Retirar del repositorio el adaptador de Arbitrum, Privy, viem, los contratos y `/api/gas`. Desde ADR-114 nada los activa (el modo simulado está forzado), pero siguen como código sin uso.
- Backend propio en Cloud Run con Postgres (Neon en Staging, Cloud SQL en Producción), con el frontend en Vercel
  reenviando `/api/...`.
