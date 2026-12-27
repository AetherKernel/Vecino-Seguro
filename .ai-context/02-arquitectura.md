# 02 · Arquitectura

> Actualizado: 2026-12-27. Funcionalidades, código y tests: [docs/ARQUITECTURA.md](../docs/ARQUITECTURA.md)
> (generado). Despliegue: [docs/DESPLIEGUE.md](../docs/DESPLIEGUE.md). Aquí va solo el entorno.

## Hoy (verificable en el repo)

| Pieza | Dónde |
|---|---|
| Frontend | Next.js en Vercel (`vercel.json`); rutas propias: `/api/auth` y, solo en Ensayo, el resto de `/api` |
| Registro de reportes | `src/lib/registro`: `simulado` (en el dispositivo, por defecto) o `api`, según `NEXT_PUBLIC_REGISTRO_MODO` |
| Hospitales y tráfico | `src/data/hospitales.json` (generado con `scripts/generar-hospitales.mjs` desde RENIPRESS y OpenStreetMap, ADR-113): estático, sin llamadas desde la app; el botón de tráfico es un enlace a Google Maps con el centro del distrito |
| Mapa | `src/components/mapa/MapaMapLibre.tsx` (MapLibre GL, mapa base de OpenFreeMap según el estilo, ADR-119) con los componentes adaptados de mapcn en `src/components/mapa/mapcn/`; `MapaLeaflet.tsx` queda de respaldo sin WebGL2. El servidor del mapa sale de `NEXT_PUBLIC_MAPA_BASE` (`scripts/mapa-origen.mjs`) y la CSP lo toma de la misma variable; MapLibre se carga solo al entrar a la pantalla del mapa; no se baja por adelantado salvo con wifi confirmado (`PrecargaMapa`) o al tocar «Mapa» (`AdelantarMapa`); rótulos en español y capa local de distritos (`CapaDistritos`); la imagen de cada grupo de avisos se calcula cuando MapLibre la pide (`setMissingStyleImageResolver`, `src/lib/mapa/marcas.ts`) |
| Estilos | `src/data/estilos.json` (cinco estilos), `src/lib/estilos/` (validador, variables, valores fijos), `public/aplicar-estilo.js` (los aplica antes de pintar, desde `'self'`, sin script en línea) y `EstiloProvider`; la elección vive en `localStorage` (`vecino-seguro:estilo:v1`) y «Borrar mis datos» la borra (ADR-118). Estilos propios: `src/lib/estilos/propios.ts` y el editor `src/components/cuenta/EditorEstilo.tsx` (ADR-121). Base UI en la hoja de detalle, el buscador de distritos y los avisos breves, con import dinámico (ADR-120), y en `Dialogo`, que ninguna pantalla usa todavía; los controles que se ven al abrir la pantalla son nativos (ADR-123) |
| Letras | `src/app/letras.ts` (`next/font/local`) con los archivos y licencias OFL de `src/app/letras/`; el respaldo, en `globals.css` (ADR-136). El mapa base y `public/sin-conexion.html` no dependen de ellas |
| Movimiento | `motion` 15.0.3 con `LazyMotion` (`src/components/movimiento/ProveedorMovimiento.tsx`, en `layout.tsx`): con la pantalla viajan los componentes `m` y `rasgos.ts` se descarga después, nunca con movimiento reducido. Duraciones, curvas y resorte en `src/lib/movimiento.ts`, iguales a los tokens de `globals.css` (ADR-143) |
| Notificaciones del Círculo | `public/sw.js` (service worker mínimo, sin push, ADR-112) y `src/lib/notificaciones.ts`: `showNotification()` en el celular, `new Notification()` en escritorio, y si ninguno sirve el aviso queda en el panel |
| Reenvío al backend | `next.config.ts`: con `BACKEND_URL`, `/api/...` salvo `/api/auth/...`. Fija también `HAY_BACKEND`, lo único que el navegador sabe del backend (ADR-152) |
| IP real tras Cloudflare | `src/middleware.ts` (solo `/api`, sin `/api/auth`) y `src/lib/ip-cliente.ts`; el backend la comprueba en `backend/src/http/proxy.ts`. Apagado sin `PROXY_SECRET` (ADR-132, propuesta) |
| Página sin conexión | `public/sw.js` pide cada navegación a la red y, si falla, entrega `public/sin-conexion.html` con 105, 116 y 106 (ADR-127). Es lo único que guarda; no toca `/api`. Lo instala `RegistroSinConexion`. Se apaga con `SIN_CONEXION = false` (docs/DESPLIEGUE.md, 2.c) |
| API en Vercel (Ensayo) | `src/app/api/[...ruta]/route.ts` monta la app de `backend/` con `backend/src/serverless.ts` (ADR-124). Apagada por defecto: exige `BACKEND_EN_VERCEL=1` y `VERCEL_ENV` `preview` o `development` (sin ella, solo `next dev` fuera de Vercel), y cede ante `BACKEND_URL` (`backendEnVercelActivo`, `scripts/reglas-env.mjs`). `hono`, `pg` y `@auth/core` van en la misma versión en los dos `package.json` |
| Backend | `backend/` (Hono sobre Node 22, `pg`, esbuild), paquete aislado. En código, **no desplegado** (ADR-105, ADR-106) |
| Staging local | `docker-compose.yml`: Postgres, migraciones y API con límites parecidos a Cloud Run |
| Infraestructura | `infra/terraform` y `.github/workflows/desplegar-backend.yml`: escritos y apagados. En prod, Cloud Run monta el socket de Cloud SQL en `/cloudsql`; el usuario de la base se crea con `gcloud`, fuera de Terraform (ADR-133). Los secretos opcionales (`ESCALATION_WEBHOOK_URL`, `PROXY_SECRET`) se encienden con `usar_webhook_autoridad` y `usar_proxy_secret`. Pasos de puesta en marcha: `docs/DIA-26.md` |
| Android | `android/` (Trusted Web Activity con Bubblewrap, ADR-110); sin firmar ni publicar |
| CI | `.github/workflows/ci.yml`: "Verificación completa" (frontend), "Backend" (Postgres 16 e imagen) y "Docker compose (prueba de humo)" (levanta db, migrar, sembrar y api con `backend/scripts/humo.mjs` y recorre la API) y "Terraform" (`fmt -check`, `init -backend=false` y `validate`, sin credenciales), en push y PR a `main` y `staging` |
| Ramas | `main` estable, `staging` integración, ramas `feat/` y `fix/` por tarea (CLAUDE.md) |
| Contratos | No hay (ADR-104) |

`crearApp({ repo, ahora, config })` (`backend/src/app.ts`) recibe la persistencia por el puerto `Repositorio`
(`backend/src/puertos.ts`): Postgres en `backend/src/db/` y una versión en memoria solo para pruebas. El contrato entre
frontend y backend es `src/lib/api/contrato.ts`.
