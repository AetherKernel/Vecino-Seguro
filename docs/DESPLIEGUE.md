# Despliegue en Vercel

Todo lo que hay que saber para publicar Vecino Seguro y para no romperlo el día de la demo.

**Regla de oro antes de una demo:** ningún cambio de configuración que no se haya probado
en un deploy de preview. Un build que falla una hora antes cuesta más que cualquier mejora.

### Dónde vive el proyecto

| Qué | Dónde |
| --- | --- |
| Repositorio | `github.com/AetherKernel/Vecino-Seguro` |
| Dominio de producción | `https://vecino-seguro.vercel.app` ← **este es el que se comparte** |
| Dominio propio | `https://www.vecinoseguro.tech`, con el proxy de Cloudflare delante (sección 2.b); el dominio sin `www` redirige a él |
| Ensayo | `https://ensayo.vecinoseguro.tech`, rama `staging`, sin Cloudflare y con la protección de Vercel |
| Rama de producción | `main` |

El repositorio y el proyecto de Vercel se renombraron el 7 de agosto (ADR-036). El dominio
anterior `red-vecinal-chi.vercel.app` **ya no existe**: responde 404. Cualquier enlace, código
QR o diapositiva que lo mencione hay que rehacerlo.

> Los metadatos de Open Graph se congelan en el **build**: `urlBase()` lee
> `VERCEL_PROJECT_PRODUCTION_URL`, que Vercel inyecta al construir. Un deploy anterior al
> rename sigue anunciando el dominio viejo aunque se sirva desde el nuevo, y la tarjeta de
> WhatsApp sale rota. Se arregla con **Redeploy**, no esperando.

---

## 1. Qué está configurado en el repositorio

| Archivo | Qué hace |
| --- | --- |
| `vercel.json` | Deliberadamente mínimo: solo `$schema` y `framework`. Vercel detecta Next.js solo — fijar `buildCommand`, `installCommand` u `outputDirectory` a mano solo añade formas de romper el deploy (ADR-018). |
| `next.config.ts` | Cabeceras de seguridad y CSP. Van aquí y no en `vercel.json` para que apliquen también en `next start` y se puedan probar antes de desplegar (ADR-016). |
| `scripts/preflight-env.mjs` | Corre antes de cada build. **Aborta** si hay un secreto con prefijo `NEXT_PUBLIC_` o una `NEXT_PUBLIC_SITE_URL` malformada. Todo lo demás son avisos. |
| `.vercelignore` | Recorta lo que se sube al build: `node_modules`, `.next`, `.git`, tests, `.env*`. |
| `.github/workflows/ci.yml` | Cuatro jobs en cada push y PR a `main` y `staging`: "Verificación completa" (`npm run check` + `npm run build`), "Backend" (pruebas con Postgres 16, build e imagen), "Docker compose" (prueba de humo de la API) y "Terraform" (formato y validación de `infra/terraform`, sin credenciales). Bloquean un merge solo si se marcan como requeridos en GitHub. |
| `.gitattributes` | Normaliza finales de línea entre Windows (equipo) y Linux (Vercel/CI). |

El build que corre Vercel es `npm run build`, que equivale a:

```bash
npm run preflight && npm run docs && next build
```

---

## 2. Ajustes del panel de Vercel

Se hacen una sola vez, en **Project Settings**.

### General
- **Node.js Version**: `22.x`. Debe coincidir con `engines.node` del `package.json` y con el
  Node del workflow de CI.
- **Build & Development Settings**: dejar **todos los Override apagados**. Ni Build Command,
  ni Output Directory, ni Install Command. Vercel ya sabe qué hacer con Next.js.

### Git
- **Production Branch**: `main`.
- **Preview Deployments**: activados. Cada rama y cada PR obtiene su propia URL.
- **Ignored Build Step**: `Automatic`. Nunca un comando propio — si devuelve 0, Vercel
  cancela el build y parece que el deploy "no hizo nada".

### Functions (opcional)
- **Function Region**: por defecto es Washington (`iad1`). Para menor latencia desde Lima se
  puede poner **São Paulo (`gru1`)**. Solo afecta a `/api/auth` y, en Ensayo, al resto de `/api` (sección 3.a), donde sí importa: la función
  debe quedar en la misma región que la base. Las páginas se sirven desde el CDN igual. Es un toggle del panel, sin riesgo para el build — por eso **no** está en
  `vercel.json`, donde un valor no soportado tumbaría el deploy.

### Web Analytics
- **Analytics** (pestaña del proyecto) → **Enable**. La app ya monta `<Analytics/>` en el layout
  raíz (ADR-052): sin cookies, agregado, servido desde el mismo origen — la CSP no necesita
  cambios. Sin este toggle, el componente no registra nada.
- Si tras 30 segundos de visitas no aparecen datos: revisar bloqueadores de contenido en el
  navegador de prueba y navegar entre pestañas de la app para generar más de una vista.

### Deployment Protection — **revisar antes de compartir nada**
Si está activada la protección, cualquiera que abra el enlace ve primero un login de Vercel.
Descubrirlo con el jurado delante es el peor momento.

1. Anotar el estado en **Settings > Deployment Protection**.
2. Compartir **solo el dominio corto de producción** (`https://<proyecto>.vercel.app`).
   Nunca una URL con hash de deployment ni de rama: con la protección estándar esas quedan
   cerradas aunque el dominio corto esté abierto.
3. Probar el enlace final **en un celular con datos móviles y ventana de incógnito**. Una
   ventana de incógnito en la laptop no basta si hay sesión de Vercel en el navegador.

---

## 2.b Cloudflare delante del despliegue

El despliegue vive en Vercel, pero el tráfico del dominio cuenta además con soporte de
**Cloudflare** (ADR-053). Funciones activas:

- **Seguridad del lado del cliente**: supervisa los scripts de terceros, las conexiones y las
  cookies que se cargan en los navegadores de los visitantes. Complementa a la CSP de
  `next.config.ts`: la política dice qué se permite; Cloudflare vigila lo que efectivamente carga.
- **Modo de lucha de bots**: desafía a los bots con firmas de tráfico conocidas. Protege contra
  el rastreo de contenido, el fraude de clics y el relleno de credenciales.
- **Optimizaciones de velocidad**: precarga de la siguiente página más probable y reanudación
  de conexiones para visitantes recurrentes.

Qué implica para el equipo:

- Al diagnosticar una respuesta rara, primero distinguir **de qué capa viene**: Vercel
  (build, funciones, cabeceras) o Cloudflare (desafíos, caché, optimizaciones).
- El modo de lucha de bots puede desafiar tráfico automatizado **legítimo** (monitores,
  pruebas E2E). Tenerlo presente antes de la demo del 12.
- Las cabeceras de seguridad y la CSP se siguen definiendo en `next.config.ts`;
  Cloudflare no las reemplaza.

---

## 2.c Página sin conexión

`public/sw.js` se instala en cada teléfono al abrir la app. Si falla una navegación, muestra `public/sin-conexion.html`
con el 105, el 116 y el 106 (ADR-127). No guarda nada más.

**Si da problemas, se apaga así:** en `public/sw.js`, `const SIN_CONEXION = false;`, y publicar. Cada teléfono lo aplica
en su siguiente visita con red: deja de interceptar y borra la página guardada. Las notificaciones siguen. No borrar
`sw.js`: los teléfonos que ya lo tienen seguirían con el anterior.

Volver a un despliegue anterior a esta función también la retira, porque ese `sw.js` no intercepta nada; solo queda en el
teléfono la página guardada, sin uso.

Al cambiar la página hay que actualizar `HUELLA` en `sw.js`; si no, falla una prueba, que dice el valor.

---

## 3. Variables de entorno

**La app funciona sin ninguna** (modo simulado). Se cargan en **Settings > Environment Variables**.

> Las variables `NEXT_PUBLIC_*` se incrustan en el JavaScript durante el **build**.
> Cambiarlas en el panel **no** afecta a un deploy ya publicado: hay que hacer
> **Deployments > Redeploy**. Lo mismo vale para `BACKEND_URL`, porque las reescrituras se fijan
> al construir.

| Variable | Ámbito | Notas |
| --- | --- | --- |
| `NEXT_PUBLIC_REGISTRO_MODO` | Production, Preview | `simulado` por defecto. `api` habla con el backend y necesita `BACKEND_URL` o, en Ensayo, `BACKEND_EN_VERCEL=1`. |
| `BACKEND_URL` | Production, Preview | Dirección del backend, sin barra final. De servidor: nunca con `NEXT_PUBLIC_`. |
| `BACKEND_EN_VERCEL` | Preview, solo la rama `staging` | `1` abre la API dentro de Vercel (sección 3.a). En producción no hace nada. |
| `DATABASE_URL` | Preview, solo la rama `staging` · **Sensitive** | **Secreto.** Solo con la anterior. La dirección agrupada de Neon (`-pooler`). |
| `NEXT_PUBLIC_SITE_URL` | Production | Solo si se estrena dominio propio. URL absoluta con `https`, sin barra final. |
| `PINATA_JWT` | Production, Preview · **Sensitive** | **Secreto.** Nunca con prefijo `NEXT_PUBLIC_`. |
| `CSP_MODO` | Production | Vacío = CSP activa. `report-only` degrada la política sin bloquear nada. |

Todo esto está también en [`.env.example`](../.env.example), con las advertencias al lado
de cada variable.

---

El webhook de la autoridad (`ESCALATION_WEBHOOK_URL`) y `DATABASE_URL` son variables del **backend**: van en el
contenedor y no en Vercel, salvo `DATABASE_URL` en Ensayo. `AUTH_SECRET` debe ser el mismo en Vercel (ámbito
Production) y en el contenedor. En Cloud Run, Terraform solo crea `ESCALATION_WEBHOOK_URL` con
`usar_webhook_autoridad = true`; sin ella el aviso a la autoridad queda simulado.

**Quitar del panel si siguen ahí:** `NEXT_PUBLIC_CHAIN_MODE`, `NEXT_PUBLIC_CHAIN_ID`, las `NEXT_PUBLIC_*_ADDRESS`,
`NEXT_PUBLIC_REPORT_REGISTRY_DEPLOY_BLOCK`, `NEXT_PUBLIC_PRIVY_APP_ID`, `GAS_DRIP_PRIVATE_KEY`,
`ESCALATION_WEBHOOK_URL` y `UPSTASH_REDIS_REST_URL` / `_TOKEN`.

## 3.a Backend

El código está en `backend/`. En producción **no está desplegado**: la app pública guarda los avisos en cada teléfono.
En local: `docker compose -p vecino-seguro up -d --build` y `BACKEND_URL=http://localhost:8080`. Para Google Cloud:
[infra/README.md](../infra/README.md) y la guía paso a paso [DIA-26.md](DIA-26.md).

### Ensayo: la API dentro de Vercel (ADR-124)

En la rama `staging`, la misma app de `backend/` puede atender `/api/...` desde este proyecto, sin contenedor. Está
apagada por defecto.

1. **Settings → General → System Environment Variables**: activado. De ahí salen `VERCEL` y `VERCEL_ENV`, que usan los
   cierres.
2. **Settings → Functions → Function Region**: `gru1`, la misma región que la base.
3. Variables, todas con ámbito **Preview limitado a la rama `staging`**. Sin ese límite, la preview de cada PR
   escribiría en la base de Ensayo:

   | Variable | Valor |
   | --- | --- |
   | `BACKEND_EN_VERCEL` | `1` |
   | `DATABASE_URL` · **Sensitive** | Dirección **agrupada** de Neon (host con `-pooler`) |
   | `AUTH_SECRET` · **Sensitive** | Uno propio de Ensayo, distinto del de producción. Sin espacios ni saltos de línea en los extremos: la API no arranca |
   | `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` · **Sensitive** | Sección 3.b. La URL de Ensayo tiene que estar autorizada en Google |
   | `NEXT_PUBLIC_REGISTRO_MODO` | `api` |
   | `APP_VERSION` (opcional) | Lo que informa `/api/salud` |

   No poner `BACKEND_URL` (gana el reenvío y la API de Vercel se cierra) ni `SESION_DEMO` (la API responde 503).
4. Migrar **antes de cada despliegue que traiga migraciones nuevas** en `backend/migrations/`, incluido el primero. Va
   con la dirección **directa** (sin `-pooler`) en `DATABASE_URL`; con la agrupada el comando se niega:

   ```bash
   npm --prefix backend ci
   npm --prefix backend run build
   node backend/dist/migrar.js
   ```

   Vercel no migra solo y `/api/salud` no avisa si falta una migración: responde bien y fallan las rutas que la
   necesitan. Repetir el comando no hace daño: aplica solo las que faltan.
5. **Redeploy** y comprobar `https://ensayo.vecinoseguro.tech/api/salud`: `"baseDeDatos": true`.

| `/api/salud` responde | Qué significa |
| --- | --- |
| 404 | Cerrada: falta `BACKEND_EN_VERCEL=1`, `VERCEL_ENV` no es `preview` ni `development` (o no existe) o hay `BACKEND_URL` |
| 503 con `codigo: error_interno` | Falta configuración. El motivo está en el log de la función (`configuracion_invalida`) |
| 503 con `baseDeDatos: false` | La función arrancó, pero no llega a la base |

#### Probar contra Neon

Las pruebas de Postgres **escriben y borran**: van en una rama temporal de Neon y en una base que no sea
`barrio_ensayo`. Con la dirección **directa**; la agrupada la calcula la propia prueba y también la recorre.

En un archivo `.env` fuera del repositorio:

```bash
DATABASE_URL_PRUEBAS=     # directa, sin -pooler
PRUEBAS_RAMA_TEMPORAL=    # endpoint de la rama: el primer tramo del host
```

```bash
node backend/scripts/pruebas-bd.mjs <ruta-del-archivo.env>
```

El comando tapa la dirección en la salida. Frena si la base es `barrio_ensayo`, si la dirección es la agrupada o si el
endpoint no coincide, si falta el nombre de la base o si la dirección lleva parámetros que cambian a dónde se conecta.
Ignora las variables `PG*` del equipo. Cada prueba usa un esquema propio, y la de la agrupada una base propia; todo se llama
`vs_prueba_…` y se borra al terminar. Si se corta a medias pueden quedar restos: se van al borrar la rama.

El límite por IP usa el primer valor de `x-forwarded-for`. Vercel [la sobrescribe](https://vercel.com/docs/headers/request-headers)
con la IP que se le conecta, así que un cliente no puede inventarla. Ensayo no tiene Cloudflare delante y ve la IP real.
El dominio propio de producción sí lo tiene. Según la documentación de Vercel, detrás de un proxy esa cabecera lleva la IP
del proxy (Cloudflare), y todos los vecinos que entren por el mismo nodo compartirían un solo cupo por IP. Hay que resolverlo antes de que producción use el
backend; ver [DIA-26.md](DIA-26.md#ip-real-detrás-de-cloudflare).

### Producción

Mientras no haya backend desplegado, producción no tiene `/api/circulo`, `/api/escalamiento` ni `/api/sismos`: el
círculo, el aviso a la autoridad y el panel de sismos oficiales no funcionan allí. No fusionar a `main` antes.

## 3.b Login con Google

El login es **opcional** y está construido, pero necesita credenciales que solo puede crear
alguien con acceso a la cuenta de Google del equipo. Sin ellas la app funciona igual: el botón
no aparece y todos usan su seudónimo local.

> Qué hace y qué no: entrar **no** te identifica ante la red vecinal. Tu alias público sigue
> siendo `vecino-1234-5678` y es lo único que ven los demás. Google
> sirve para recuperar el mismo alias desde otro teléfono (ADR-021).

### Crear el cliente OAuth

1. [Google Cloud Console](https://console.cloud.google.com/) → crear o elegir un proyecto.
2. **APIs y servicios → Pantalla de consentimiento de OAuth**: tipo **Externo**, nombre de la
   app "Vecino Seguro", correo de soporte. Los scopes por defecto (`email`, `profile`) bastan.
3. **APIs y servicios → Credenciales → Crear credenciales → ID de cliente de OAuth**, tipo
   **Aplicación web**.
4. **Orígenes autorizados de JavaScript**:
   - `https://<tu-proyecto>.vercel.app`
   - `http://localhost:3000` (para desarrollo)
5. **URIs de redirección autorizados** — la ruta exacta importa:
   - `https://<tu-proyecto>.vercel.app/api/auth/callback/google`
   - `http://localhost:3000/api/auth/callback/google`
6. Copiar el **ID de cliente** y el **Secreto de cliente**.

### Cargar en Vercel

```bash
openssl rand -hex 32   # genera AUTH_SECRET (Git Bash)
```

En **Settings > Environment Variables**:

| Variable | Ámbito | Notas |
| --- | --- | --- |
| `AUTH_SECRET` | Production, Preview · **Sensitive** | Firma la cookie de sesión. **Obligatoria** si defines las dos de abajo: el preflight aborta el build si falta. |
| `AUTH_GOOGLE_ID` | Production, Preview | El ID de cliente. |
| `AUTH_GOOGLE_SECRET` | Production, Preview · **Sensitive** | El secreto de cliente. |

Después: **Redeploy**. El botón aparece solo — la app consulta `/api/auth/providers` en runtime,
así que no depende de que el build supiera de las credenciales.

> Si usas un dominio propio o una URL de preview, hay que añadir **esa** URL a los orígenes y
> redirecciones autorizados en Google, o el login devuelve `redirect_uri_mismatch`.

### Comprobar que quedó bien

```bash
curl -s https://<tu-proyecto>.vercel.app/api/auth/providers
```

Debe responder con un objeto que contenga `"google"`. Si responde `{}`, faltan las credenciales
o no se hizo Redeploy.

### Prueba con cuentas reales del equipo (ADR-040, ADR-043)

Para el ensayo con los compañeros, cada uno con su cuenta de Google:

1. **Dejar `NEXT_PUBLIC_DATOS_DEMO` sin definir** (o vacía). La red arranca vacía: todo
   lo que aparezca lo puso una persona, que es lo que hace legible la prueba.
2. Si la pantalla de consentimiento OAuth está en modo **Testing**, agregar el correo de
   cada compañero en **Audience → Test users**, o Google rechazará su login.
3. Cada persona abre `https://<tu-proyecto>.vercel.app` en **su propio celular con datos
   móviles** (no la misma red WiFi de la laptop, para que la prueba sea honesta).
4. Sin sesión debe ver: Inicio con el portal del mapa, el mapa con filtros de fecha y
   tipo, la pestaña **Arquitectura** (pública a propósito, ADR-044) y el botón
   **Entrar** al centro de la barra. Nada más.
5. Al entrar con Google: aparecen Reportar, Círculo y Cuenta. El alias
   `vecino-XXXX-XXXX` se deriva de la cuenta — entrar desde otro teléfono da el mismo.
6. Probar el ciclo completo entre dos personas: A reporta y B lo ve en su mapa. Solo pasa en modo `api`
   con el backend levantado; en modo simulado cada teléfono ve lo suyo.
7. Para volver a sembrar la demo del pitch: `NEXT_PUBLIC_DATOS_DEMO=1` + **Redeploy**.

> En modo simulado, lo que ve cada teléfono es SU almacenamiento local.

---

## 4. Publicar un cambio

Vercel despliega producción en cada push a `main` y una URL de preview para cada rama y PR. El flujo de ramas está en
[CLAUDE.md](../CLAUDE.md#ramas-y-pr): rama de tarea → PR a `staging` → PR `staging` → `main`.

```bash
npm run check
npm run build
git push origin <rama-de-tarea>     # y abrir el PR hacia staging
```

Si `npm run check` falla, no se abre el PR: es exactamente el fallo que Vercel iba a encontrar. La preview de
`staging` es la marcha blanca antes de fusionar a `main`.

---

## 5. Cabeceras y CSP

La política está en `next.config.ts` y **solo se emite en producción** (en desarrollo estorbaría
al HMR). Verificada contra el build real: teselas de OpenStreetMap cargando, los marcadores del
mapa conservando color, geolocalización y cámara permitidas, cero violaciones en consola.

Lo que hay que saber para no romperla:

- `script-src` y `style-src` llevan `'unsafe-inline'` porque Next serializa el payload RSC en
  scripts inline y los marcadores del mapa se pintan con atributo `style`. Sin eso, la app no
  hidrata y el mapa no aparece.
- `img-src` incluye `data:` y `blob:` por las miniaturas de canvas y la vista previa de la foto.
- Los orígenes de Pinata **ya están permitidos**. El backend no necesita ninguno: se llega a él por
  `/api/...` en el mismo origen.
- **Si conectas algo nuevo** (un proveedor externo nuevo) y deja de cargar: mira la consola del
  navegador. La CSP dice exactamente qué origen bloqueó. Se agrega a la lista de `next.config.ts`.
- **Válvula de emergencia**: `CSP_MODO=report-only` en Vercel + Redeploy. La política pasa a solo
  reportar y no bloquea nada.

Cabeceras que **no** se envían, a propósito: `X-Frame-Options` y `frame-ancestors` (las
plataformas de hackathon suelen incrustar la demo en un iframe), `Cross-Origin-Embedder-Policy`
(rompería las teselas) y `Strict-Transport-Security` manual (`vercel.app` ya lo trae).

---

## 6. Checklist antes de la demo

Hacerlo con **días** de anticipación, no la mañana de la demo.

- [ ] `npm run check` y `npm run build` en verde en local
- [ ] Último commit pusheado y su deploy en Vercel marcado **Ready**
- [ ] `https://vecino-seguro.vercel.app/api/auth/callback/google` registrada en Google Cloud
      Console, y login probado de verdad una vez
- [ ] Abrir el **dominio corto de producción** en un celular con datos móviles e incógnito
- [ ] Aceptar el permiso de ubicación y confirmar que detecta **tu distrito real**
- [ ] Publicar un reporte de prueba de punta a punta y ver el comprobante
- [ ] Probar el botón de escalamiento: sin `ESCALATION_WEBHOOK_URL` debe decir que la autoridad NO fue avisada
- [ ] Abrir la pestaña **Arquitectura** una vez, para que quede en caché
- [ ] Cuenta > **Reiniciar datos de demostración** (deja la red sembrada y el panel de sismos activo)
- [ ] Grabar un video de respaldo de la demo completa
- [ ] Congelar `main` y `staging`: nada de merges los dos días previos
- [ ] Tener ubicado **Deployments > ⋯ > Instant Rollback** por si acaso

> El panel comunitario de sismos se apaga solo cuando los reportes sembrados superan los
> 30 minutos. Si quieres mostrarlo, reinicia los datos de demo justo antes de presentar.

---

## 7. Si algo se rompe

| Síntoma | Causa probable | Qué hacer |
| --- | --- | --- |
| El build falla con "problema(s) de configuración" | Un secreto con prefijo `NEXT_PUBLIC_`, o `NEXT_PUBLIC_SITE_URL` mal escrita | El propio mensaje dice cuál. Corregir la variable en el panel y redesplegar. |
| El mapa carga gris, sin teselas | CSP bloqueando un origen nuevo | Consola del navegador → agregar el origen a `next.config.ts`, o `CSP_MODO=report-only` como parche. |
| La app pide login al abrir el enlace | Deployment Protection, o se compartió una URL con hash | Usar el dominio corto de producción, o desactivar la protección. |
| Cambié una variable y no pasa nada | Las `NEXT_PUBLIC_*` se congelan en el build | **Deployments > Redeploy**. |
| El enlace compartido sale sin imagen, o la tarjeta lleva a un 404 | El deploy se construyó antes del rename del proyecto y `og:url` quedó con el dominio viejo | **Redeploy**. Si persiste, `NEXT_PUBLIC_SITE_URL` está fijada al dominio viejo: tiene prioridad sobre la detección automática (`src/lib/url-base.ts`). |
| El login devuelve `redirect_uri_mismatch` | El dominio cambió y Google sigue con la URI vieja | Añadir `https://vecino-seguro.vercel.app/api/auth/callback/google` en Google Cloud Console. |
| El último deploy salió mal | — | **Deployments > ⋯ > Instant Rollback** al anterior. |
| El deploy no incluye mis cambios | El push no llegó a `main`, o el Ignored Build Step lo canceló | `git log origin/main` y revisar el estado del deployment. |
| Un visitante o un monitor ve un desafío inesperado | Modo de lucha de bots de Cloudflare | Panel de Cloudflare → Security → Bots. Evaluar relajarlo durante la demo. |
| Analytics no muestra visitas | Web Analytics sin habilitar en el panel, o bloqueador de contenido | Pestaña Analytics → Enable; probar sin bloqueadores y navegar entre pestañas. |
