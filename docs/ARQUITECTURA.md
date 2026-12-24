<!-- GENERADO AUTOMATICAMENTE desde src/data/arquitectura.json — no editar a mano. Corre `npm run docs`. -->

# Arquitectura — Vecino Seguro

**Version:** 0.1.0-beta.2 · **Actualizado:** 2026-12-20

Indice de funcionalidades con su codigo y sus tests. El detalle (problema, flujo de un reporte, limites, seguimiento) se ve en la pestana Arquitectura de la app, que lee el mismo `src/data/arquitectura.json`. Las decisiones estan en [DECISIONES.md](DECISIONES.md).

## Funcionalidades

| Funcionalidad | Estado | Codigo | Tests |
| --- | --- | --- | --- |
| Interfaz mobile-first `ui` | Listo | `src/app`<br>`src/components` | — |
| Dominio y reglas `dominio` | Listo | `src/lib/tipos.ts`<br>`src/lib/hash.ts`<br>`src/lib/geo.ts`<br>`src/lib/antisybil.ts`<br>`src/lib/categorias.ts`<br>`src/lib/zonas.ts`<br>`src/lib/codificacion.ts` | `src/lib/hash.test.ts`<br>`src/lib/geo.test.ts`<br>`src/lib/antisybil.test.ts`<br>`src/lib/categorias.test.ts`<br>`src/lib/zonas.test.ts`<br>`src/lib/codificacion.test.ts` |
| Estado y persistencia `estado` | Listo | `src/lib/seed.ts`<br>`src/components/proveedores/AppProvider.tsx`<br>`src/lib/flujo-reporte.ts`<br>`src/lib/escalamientos-repositorio.ts` | `src/lib/flujo-reporte.test.ts` |
| Registro de reportes `registro` | Simulado | `src/lib/registro/index.ts`<br>`src/lib/registro/adaptador.ts`<br>`src/lib/registro/api.ts`<br>`src/lib/registro/simulado.ts`<br>`src/lib/registro/local.ts`<br>`src/lib/registro/cadena-local.ts`<br>`src/lib/api/contrato.ts` | `src/lib/registro/index.test.ts`<br>`src/lib/registro/api.test.ts`<br>`src/lib/registro/simulado.test.ts`<br>`src/lib/registro/local.test.ts`<br>`src/lib/registro/cadena-local.test.ts` |
| Backend propio (Fase 2) `backend` | Pendiente de despliegue | `backend/package.json`<br>`backend/src/puertos.ts`<br>`backend/src/serverless.ts`<br>`src/app/api/[...ruta]/route.ts` | `backend/src/serverless.test.ts` |
| Evidencia (IPFS) `storage` | Simulado | `src/lib/storage/index.ts`<br>`src/lib/imagen.ts` | `src/lib/imagen.test.ts` |
| Puente con la autoridad `escalamiento` | Pendiente de despliegue | `src/components/proveedores/AppProvider.tsx`<br>`src/components/reportes/HojaDetalle.tsx`<br>`src/components/emergencia/HospitalesCercanos.tsx`<br>`src/lib/hospitales.ts`<br>`src/data/hospitales.json`<br>`scripts/generar-hospitales.mjs`<br>`scripts/correcciones-hospitales.mjs`<br>`src/components/mapa/BotonTrafico.tsx`<br>`src/lib/trafico.ts` | `src/lib/hospitales.test.ts`<br>`src/lib/trafico.test.ts` |
| Identidad y acceso `identidad` | Simulado | `src/auth.ts`<br>`src/lib/identidad.ts`<br>`src/components/cuenta/AccesoGoogle.tsx`<br>`src/components/cuenta/RevelacionSelectiva.tsx`<br>`src/lib/acceso.ts`<br>`src/lib/vinculo-identidad.ts` | `src/lib/identidad.test.ts`<br>`src/lib/acceso.test.ts`<br>`src/lib/vinculo-identidad.test.ts` |
| Agregado comunitario de sismos `sismos` | Listo | `src/lib/sismos.ts`<br>`src/lib/sismos-oficiales.ts`<br>`src/lib/sismos-repositorio.ts`<br>`src/components/sismos/AlarmaSismo.tsx`<br>`src/components/sismos/ListaSismos.tsx` | `src/lib/sismos.test.ts`<br>`src/lib/sismos-oficiales.test.ts` |
| Círculo de cuidado `circulo` | Simulado | `src/lib/circulo.ts`<br>`src/lib/circulo-simulacion.ts`<br>`src/lib/notificaciones.ts`<br>`public/sw.js`<br>`src/components/circulo/PanelCirculo.tsx`<br>`src/lib/circulo-cifrado.ts`<br>`src/lib/circulo-vinculos.ts`<br>`src/lib/circulo-transporte.ts`<br>`src/lib/circulo-repositorio.ts` | `src/lib/circulo.test.ts`<br>`src/lib/notificaciones.test.ts`<br>`src/lib/circulo-vinculos.test.ts`<br>`src/lib/circulo-repositorio.test.ts` |
| Despliegue y cabeceras `despliegue` | Listo | `next.config.ts`<br>`vercel.json`<br>`scripts/preflight-env.mjs`<br>`.github/workflows/ci.yml` | — |
| Gobernanza del desarrollo con IA `gobernanza` | Listo | `src/data/decisiones.json`<br>`src/data/arquitectura.json`<br>`scripts/validate-data.mjs`<br>`scripts/generate-docs.mjs` | — |

## Backend

Paquete aparte en `backend/` (ADR-105). Existe en codigo; no esta desplegado.

| Servicio | Estado | Despliegue | Rutas |
| --- | --- | --- | --- |
| API de reportes | Pendiente de despliegue | Cloud Run (Fase 2). No desplegada; hoy corre solo en local con docker compose. | `GET /api/reportes`<br>`POST /api/reportes`<br>`POST /api/reportes/:id/corroboraciones`<br>`DELETE /api/reportes/:id` |
| Registro encadenado y derechos ARCO | Pendiente de despliegue | Cloud Run + Postgres (Fase 2). No desplegado. | `GET /api/registro`<br>`GET /api/mis-datos`<br>`DELETE /api/mis-datos` |
| Sismos, escalamiento y círculo | Pendiente de despliegue | Se mudan desde Next.js al backend con la misma forma (ADR-105). Hoy sin respuesta. | `GET /api/sismos`<br>`POST /api/escalamiento`<br>`GET|PUT|DELETE /api/circulo/:vinculoId`<br>`POST /api/circulo/:vinculoId/invitacion` |
