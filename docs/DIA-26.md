# Día 26: poner en marcha «Barrio Real» en Google Cloud

Guía preparada para el 26 de diciembre de 2026; sirve igual cualquier otro día, y «el 26» es el día en que se haga.
«Barrio Real» es la base y la API de producción: Cloud Run + Cloud SQL
(PostgreSQL 16) en São Paulo (`southamerica-east1`), creadas con [`infra/terraform`](../infra/terraform) y desplegadas
con [`desplegar-backend.yml`](../.github/workflows/desplegar-backend.yml). Ensayo sigue como está: Vercel + Neon
(ADR-124).

**Quién hace qué.** Todo lo que crea recursos, gasta dinero o toca un secreto lo hace **José**, con su cuenta y desde
su equipo. Ningún agente ejecuta `terraform apply`, `gcloud` con cambios ni toca un secreto. Los secretos se escriben
directo en Secret Manager o en Vercel: nunca en el repositorio, en un archivo que se suba ni en el chat.

**Qué ven los vecinos.** Nada cambia para ellos hasta el paso 10, y ese paso lo decide José. Antes de él, la app
pública sigue guardando los avisos en cada teléfono.

## El día en una pantalla

| Paso | Qué se hace | Quién | Tiempo |
|---|---|---|---|
| 1 | Crear el espacio de Vecino Seguro en Google y ponerle la tarjeta | José | 10 min |
| 2 | Dejar la computadora lista para hablar con Google | José | 3 min |
| 3 | Escribir el número de la cuenta de pago en la configuración | José | 2 min |
| 4 | Crear la base de datos y los cajones donde van las claves | José | 15 min |
| 5 | Crear el usuario de la base y guardar las claves | José | 10 min |
| 6 | Crear el resto: el servidor y las alertas de gasto | José | 5 min |
| 7 | Dar permiso a GitHub para publicar | José | 5 min |
| 8 | Preparar la versión nueva sin mostrarla, publicar el servidor, revisarla y recién entonces mostrarla | José y otra persona que revise | 40 min |
| 9 | Confirmar que el servidor queda siempre despierto | José | 2 min |
| 10 | Que los vecinos vean los avisos de los demás | José, cuando lo decida | 5 min |

Los pasos 1 a 7 no cambian nada para los vecinos y se pueden repetir o dejar a medias. El paso 8 cambia la app pública
en un solo momento (8f: un clic de José que se deshace con otro), a una hora de poco uso. Total sin el paso 10: unas
2 horas.

## Estado de partida (revisado el 27 de diciembre)

| Hecho | Cómo se comprobó |
|---|---|
| `main` **no tiene** el backend: le faltan `backend/`, `infra/` y el workflow de despliegue. Todavía atiende `/api/circulo`, `/api/escalamiento` y `/api/sismos` desde Next.js | `git ls-tree origin/main` |
| `staging` reemplaza esas rutas por `src/app/api/[...ruta]`, que en producción responde 404 si no hay `BACKEND_URL` | `src/app/api/[...ruta]/route.ts`, `next.config.ts` |
| El workflow solo despliega producción desde `main` (lo exigen el propio workflow y la condición del proveedor WIF) | `desplegar-backend.yml:48-55`, `infra/terraform/wif.tf:22` |
| `www.vecinoseguro.tech` pasa por el proxy de Cloudflare; `ensayo.vecinoseguro.tech` no | cabeceras `Server: cloudflare` y `CF-RAY` frente a `Server: Vercel` |
| La imagen del backend se construye y responde en CI (jobs «Backend» y «Docker compose») | último CI de `staging` en verde |
| `infra/terraform` se revisa en cada PR: formato, `init` sin estado y `validate`, sin credenciales | job «Terraform» de `.github/workflows/ci.yml` |

## Requisitos de código antes de empezar

José aplica Terraform desde un clon nuevo de `staging`, solo para esto (paso 3). Las cuatro condiciones se cumplen: la 1,
la 2 y la 4 en `infra/terraform` (ADR-133), que revisa el CI, y la 3 en `staging` desde el PR 38 (ADR-132).

1. **Cloud Run conectado a Cloud SQL — cumplida.** El servicio y el job montan el socket de Cloud SQL en
   `/cloudsql/<proyecto>:<región>:<instancia>` y la cuenta `vecino-api` tiene `roles/cloudsql.client`. Una prueba
   (`backend/src/db/conexion-directa.test.ts`) confirma que `pg` y el control de dirección directa aceptan la
   `DATABASE_URL` con host vacío y `?host=/cloudsql/...`.
2. **Edición de Cloud SQL fijada — cumplida.** `main.tf` pide `edition = "ENTERPRISE"`. Sin ella, Google crea las
   instancias de PostgreSQL 16 o posterior como **Enterprise Plus** si no se indica otra cosa, y esa edición no admite
   máquinas de núcleo compartido: el `apply` fallaría con `Invalid Tier (db-g1-small) for (ENTERPRISE_PLUS) Edition`
   ([ediciones de Cloud SQL](https://docs.cloud.google.com/sql/docs/postgres/editions-intro) y la documentación del
   recurso `google_sql_database_instance` del proveedor de Terraform, revisadas el 24 de diciembre de 2026).
3. **IP real detrás de Cloudflare — cumplida, ya está en `staging`** (PR 38, ADR-132; sección más abajo). Solo
   funciona si el backend y Vercel comparten el secreto `PROXY_SECRET` (pasos 3 y 5, y «Alto antes de 8c»): sin él,
   el límite por IP agrupa a muchos vecinos en un mismo cupo y puede responderles 429, sobre todo al publicar.
4. **Orden de creación y webhook — cumplida.** Las cuentas de servicio esperan a que las APIs estén habilitadas. El
   webhook de la autoridad es un secreto opcional (`usar_webhook_autoridad`, apagado por defecto): sin él, el aviso a
   la autoridad sigue simulado y la app lo sigue diciendo.

El usuario de la base **no** se crea con Terraform, a propósito: su contraseña quedaría escrita en el estado de
Terraform. Lo crea José con `gcloud` en el paso 5.

## Antes del 26 (José, 20 min)

- Elegir la cuenta de Google. Conviene una cuenta personal (@gmail.com): una de trabajo o de estudios pertenece a una
  organización que puede prohibir el acceso público a la API, y el paso 6 fallaría en
  `google_cloud_run_v2_service_iam_member.publico`.
- Con esa cuenta, entrar a <https://console.cloud.google.com> y aceptar los términos. Si todavía no tiene cuenta de
  facturación: Facturación → Administrar cuentas de facturación → **Crear cuenta**, y poner la tarjeta. Anotar el id de
  la cuenta de facturación (`XXXXXX-XXXXXX-XXXXXX`) y en qué moneda está: `presupuesto.tf` crea el presupuesto en USD,
  y Google rechaza un presupuesto en otra moneda que la de la cuenta.
- Acordar con alguien del equipo que el 26 revise y apruebe el PR `staging` → `main` (8c): GitHub no deja aprobar el
  propio.
- Instalar Terraform 1.9 o posterior (`winget install Hashicorp.Terraform`). `gcloud` ya está instalado.
- El día anterior, abrir una ventana **nueva** de PowerShell (así toma lo recién instalado) y comprobar que responden
  las tres herramientas:

  ```powershell
  gcloud --version
  terraform -version
  vercel --version
  ```

  - `gcloud` muestra «Google Cloud SDK» y su versión. Si no lo encuentra: `winget install Google.CloudSDK` y abrir
    otra ventana.
  - `terraform` muestra `Terraform v1.9` o posterior. Si no lo encuentra o es más viejo:
    `winget install Hashicorp.Terraform` (o `winget upgrade Hashicorp.Terraform`) y abrir otra ventana.
  - `vercel` muestra su versión. Si no lo encuentra: `npm install -g vercel`. Ningún paso de esta guía la necesita
    (todo lo de Vercel se hace en el panel web), pero sirve para revisar variables y despliegues sin el navegador.
- Revisar que los requisitos de código están fusionados en `staging` y que el CI, incluido el job «Terraform», está en
  verde.
- Comprobar que `staging` sigue entrando en `main` sin conflictos (el 27 de diciembre daba `0`).
  Desde un checkout del repositorio:

  ```powershell
  git fetch origin
  git merge-tree --write-tree --name-only origin/main origin/staging; $LASTEXITCODE
  ```

  Debe mostrar una sola línea con un id y, debajo, `0`. Si lista archivos y termina en `1`, hay conflictos y 8c no se
  hace. En GitHub, el PR `staging` → `main` tiene que decir «Able to merge».
- En PowerShell, los argumentos con `=` y un punto (`'-var-file=prod.tfvars'`, `'-target=a.b'`) van entre comillas
  simples en todos los comandos de esta guía: sin ellas PowerShell 5.1 los parte en el punto y Terraform no los
  entiende.

## Pasos del día 26

Tiempos aproximados. Costos en la sección «Costo mensual estimado».

### 1. Crear el proyecto y vincular la facturación · José · 10 min

```powershell
gcloud auth login
gcloud auth list
gcloud billing accounts list
```

Antes de seguir: en `gcloud auth list`, la cuenta con `*` tiene que ser la elegida para Vecino Seguro, y
`gcloud billing accounts list` muestra el id de la cuenta de facturación. Si la cuenta no es esa, `gcloud config set
account <correo>`. Si `gcloud billing accounts list` sale vacío, falta crear la cuenta de facturación («Antes del 26»):
hacerlo antes de seguir. En el segundo comando, `<ID-DE-LA-CUENTA>` se reemplaza por ese id.

```powershell
gcloud projects create vecino-seguro-prod --name "Vecino Seguro"
gcloud billing projects link vecino-seguro-prod --billing-account <ID-DE-LA-CUENTA>
```

Si el id del proyecto está tomado, elegir otro, cambiar `proyecto_id` en `prod.tfvars` (paso 3) y usarlo en los
comandos `gcloud projects`, `gcloud billing projects`, `gcloud config set project` y `set-quota-project`, y en
`GCP_PROYECTO_PROD` (paso 7). En los comandos `gcloud sql`, `vecino-seguro-prod` es el nombre de la base y no se
cambia.

- **Comprobar:** `gcloud billing projects describe vecino-seguro-prod` dice `billingEnabled: true`.
- **Volver atrás:** `gcloud billing projects unlink vecino-seguro-prod` corta todo gasto; `gcloud projects delete`
  borra el proyecto (se puede recuperar durante 30 días).

### 2. Preparar el proyecto para Terraform · José · 3 min

`application-default login` abre el navegador: elegir la misma cuenta del paso 1.

```powershell
gcloud config set project vecino-seguro-prod
gcloud auth application-default login
gcloud auth application-default set-quota-project vecino-seguro-prod
gcloud services enable cloudresourcemanager.googleapis.com serviceusage.googleapis.com
```

- **Comprobar:** `gcloud services list --enabled` muestra las dos.
- **Volver atrás:** no hace falta; habilitar una API no cuesta.

### 3. Clonar el repositorio y completar `prod.tfvars` · José · 5 min

Todo Terraform se corre siempre desde esta misma carpeta, un clon nuevo de `staging` solo para esto. La carpeta
habitual del repositorio puede estar atrasada, y ahí el `apply` falla. **No borrar esta carpeta:** ahí queda
`terraform.tfstate`, que es lo que le dice a Terraform qué creó (Git no lo sube, porque puede guardar valores
sensibles).

```powershell
git clone --branch staging https://github.com/AetherKernel/Vecino-Seguro.git "$HOME\dev\Vecino-Seguro-prod"
cd "$HOME\dev\Vecino-Seguro-prod"
git status
Select-String 'ENTERPRISE' infra/terraform/main.tf
```

`git status` dice `On branch staging` y el último comando muestra `edition = "ENTERPRISE"`. Si la carpeta ya existe:
entrar en ella y `git pull`.

Después, en `infra/terraform/prod.tfvars` de esta carpeta, descomentar `cuenta_facturacion` con el id real. Ese id no es un secreto, pero tampoco hace falta subirlo: el archivo
puede quedar modificado solo en el equipo de José.

Descomentar también `usar_proxy_secret = true` (el código de la IP real ya está en `staging`): así el paso 4 crea el
secreto `PROXY_SECRET` y el paso 6 se lo pasa al servicio. Si se olvida, se enciende antes de 8c (ver «Alto antes de
8c»).

### 4. Crear APIs, secretos y la instancia de Cloud SQL · José · 15 min (Cloud SQL tarda)

```powershell
cd "$HOME\dev\Vecino-Seguro-prod\infra\terraform"
terraform init
terraform apply '-var-file=prod.tfvars' `
  '-target=google_project_service.apis' `
  '-target=google_secret_manager_secret.secretos' `
  '-target=google_sql_database_instance.principal' `
  '-target=google_sql_database.vecino'
```

Las comillas son necesarias: sin ellas PowerShell parte cada argumento en el punto.

Terraform muestra el plan y se detiene. Revisar que diga `0 to destroy` y escribir `yes` completo (con `si` o Enter se
cancela). El aviso `Resource targeting is in effect` es normal.

Se hace por partes porque el servicio y el job leen la versión `latest` de cada secreto, y un secreto recién creado no
tiene ninguna: un `apply` completo fallaría al crear la revisión.

- **Comprobar:** `gcloud secrets list` muestra `AUTH_SECRET` y `DATABASE_URL` (y `PROXY_SECRET`, si se encendió);
  `gcloud sql instances describe vecino-seguro-prod --format "value(state,databaseVersion,settings.edition)"` dice `RUNNABLE POSTGRES_16 ENTERPRISE`.
- **Si algo sale mal:** si dice que una API `has not been used` o está `disabled`, esperar 5 minutos y repetir el mismo
  comando: continúa donde quedó.
- **Volver atrás:** la instancia tiene `deletion_protection`. Para borrarla: quitar la protección
  (`gcloud sql instances patch vecino-seguro-prod --no-deletion-protection`) y `gcloud sql instances delete`.

### 5. Usuario de la base y secretos · José · 10 min

En PowerShell. La contraseña vive solo en una variable de la sesión; el historial guarda `$clave`, no su valor. La
primera línea apaga el registro en archivo de gcloud mientras dura el bloque: sin ella, gcloud guardaría la contraseña
en su registro local.
Los valores se escriben en un archivo temporal **sin salto de línea final** y se borra: si se canalizan con `|`,
PowerShell agrega un salto de línea, y con él en `AUTH_SECRET` la API no arranca.

```powershell
$env:CLOUDSDK_CORE_DISABLE_FILE_LOGGING = "1"
$b = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
$clave = -join ($b | ForEach-Object { $_.ToString("x2") })
gcloud sql users create vecino --instance=vecino-seguro-prod --password=$clave

$conexion = gcloud sql instances describe vecino-seguro-prod --format "value(connectionName)"
$tmp = New-TemporaryFile
[IO.File]::WriteAllText($tmp, "postgresql://vecino:$clave@/vecino?host=/cloudsql/$conexion")
gcloud secrets versions add DATABASE_URL --data-file=$tmp
Remove-Item $tmp
Remove-Variable clave, b
Remove-Item Env:CLOUDSDK_CORE_DISABLE_FILE_LOGGING
```

**`AUTH_SECRET`** tiene que ser **el mismo** en Vercel (ámbito **Production**) y en Secret Manager. Si no coinciden, la
API arranca igual pero toda ruta con sesión responde 401. Vercel no deja leer una variable marcada como Sensitive:

- Si José tiene guardado el valor actual, lo copia al portapapeles, escribe `$auth = (Get-Clipboard).Trim()` y pasa
  directo al segundo bloque.
- Si no, genera uno nuevo y lo pone en los dos lados, **primero Vercel**. Al publicar (8f) se cierran todas las
  sesiones de producción; cada vecino vuelve a entrar con Google y recupera el mismo alias.

```powershell
$b = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
$auth = -join ($b | ForEach-Object { $_.ToString("x2") })
Set-Clipboard -Value $auth
Remove-Variable b
```

1. Vercel → Settings → Environment Variables → `AUTH_SECRET` (editarla o agregarla), pegar el valor, solo
   **Production** y **Sensitive**, y guardar. No hace falta Redeploy: lo toma el despliegue de 8c. Si la variable
   actual también tiene Preview marcado, dejarla solo en Production y agregar otra `AUTH_SECRET` solo para Preview con
   un valor distinto: sin ella fallan las previews de los PR. La de Ensayo (rama `staging`) no se toca.
2. Recién después, en la misma ventana de PowerShell:

```powershell
$tmp = New-TemporaryFile
[IO.File]::WriteAllText($tmp, $auth)
gcloud secrets versions add AUTH_SECRET --data-file=$tmp
Remove-Item $tmp
Set-Clipboard -Value " "
Remove-Variable auth
```

**`PROXY_SECRET`, solo con `usar_proxy_secret = true`.** El mismo valor va en Vercel y en Secret Manager, y **el orden
importa: primero Vercel, después Secret Manager.** Si lo tiene el backend y no la app de Vercel, ninguna petición trae
el secreto y el backend pone a todos los vecinos en un solo cupo: todos reciben 429 a la vez. Al revés no se rompe nada:
sin el secreto, el backend sigue contando por el primer salto de `x-forwarded-for`.

```powershell
$b = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
$proxy = -join ($b | ForEach-Object { $_.ToString("x2") })
Set-Clipboard -Value $proxy
```

1. Vercel → Settings → Environment Variables → agregar `PROXY_SECRET`, pegar el valor, marcar solo **Production** y
   **Sensitive**, y guardar. No hace falta Redeploy: el `main` de hoy no la lee y el despliegue de 8c la toma al
   construirse.
2. Recién después, en la misma ventana de PowerShell:

```powershell
$tmp = New-TemporaryFile
[IO.File]::WriteAllText($tmp, $proxy)
gcloud secrets versions add PROXY_SECRET --data-file=$tmp
Remove-Item $tmp
Set-Clipboard -Value " "
Remove-Variable proxy, b
```

Si el historial del portapapeles de Windows está activo, borrar también esa entrada (Win+V).

`DOMINIO_CLOUDFLARE` (no es secreta) **no se pone** en producción. La lee solo la app de Vercel, para saber en qué
dominios creer la IP que manda Cloudflare; sin definir vale `www.vecinoseguro.tech`, que es por donde entran todos los
vecinos (`vecinoseguro.tech` redirige a `www`). Solo hace falta si cambia el dominio o si otro dominio pasa a ir por
Cloudflare, y entonces reemplaza la lista entera: hay que escribir también `www.vecinoseguro.tech`, separado por coma.
No va en Terraform ni en Secret Manager.

- **Comprobar:** `gcloud secrets versions list DATABASE_URL` y `... AUTH_SECRET` (y `... PROXY_SECRET`) muestran una
  versión `enabled`; `gcloud sql users list --instance=vecino-seguro-prod` muestra `vecino` (si no aparece, repetir
  completo el primer bloque de este paso: genera otra contraseña y una versión nueva de `DATABASE_URL`, que es la que se
  usa); en Vercel, `PROXY_SECRET` aparece solo con Production marcado. No
  usar `versions access`: imprime el valor en la pantalla.
- **Volver atrás:** `gcloud secrets versions disable <SECRETO> --version=<n>`; `gcloud sql users delete vecino --instance=vecino-seguro-prod`. Solo
  antes del paso 6: con el servicio ya creado, deshabilitar la versión más reciente impide que Cloud Run arranque
  instancias nuevas. Desde entonces, `PROXY_SECRET` se apaga con `usar_proxy_secret = false` en `prod.tfvars` y
  `terraform apply '-var-file=prod.tfvars'`.

### 6. `apply` completo · José · 5 min

El webhook de la autoridad queda apagado (`usar_webhook_autoridad = false`): el aviso sigue simulado. Encenderlo es
una decisión aparte y, como los otros secretos, exige cargar su valor antes del `apply`.

```powershell
terraform apply '-var-file=prod.tfvars'
terraform output
```

Con `usar_proxy_secret = true`, el servicio recibe también `PROXY_SECRET`. Crea Artifact Registry, las dos cuentas de
servicio, el servicio `vecino-api` (con una imagen de ejemplo de Google),
el job `vecino-migrar`, el proveedor WIF y el presupuesto con alertas al 50, 75 y 90 %.

- **Comprobar:** `terraform output url_servicio` da una URL `https://vecino-api-...run.app`, y abrirla responde la
  página de ejemplo. `gcloud billing budgets list --billing-account <ID>` muestra `vecino-seguro-prod`.
- **Si algo sale mal:** si solo falla `google_billing_budget`, el resto quedó creado: se puede seguir, y crear la
  alerta a mano en la consola de Google Cloud → Facturación → Presupuestos y alertas (50, 75 y 90 %).
- **Volver atrás:** no usar `terraform destroy`: intentaría borrar la base `vecino` (Terraform se detiene antes, por
  `prevent_destroy`) y quitaría el acceso público a la API. El servicio con la imagen de ejemplo puede quedarse. Para
  dejar de gastar antes de que haya datos: `gcloud billing projects unlink vecino-seguro-prod` (paso 1). Después del
  paso 8 no se destruye nada.

### 7. Variables del workflow en GitHub · José · 5 min

En el repositorio → Settings → Secrets and variables → Actions → **Variables** (ninguna es secreta: WIF no usa
llaves): `GCP_PROYECTO_PROD`, `GCP_WIF_PROVIDER_PROD` (output `proveedor_wif`), `GCP_CUENTA_DESPLIEGUE_PROD` (output
`cuenta_despliegue`) y, al final, `DESPLIEGUE_ACTIVO=true`. Conviene crear el entorno `prod` en Settings →
Environments con José como revisor obligatorio: así ningún despliegue sale sin su clic.

- **Volver atrás:** borrar `DESPLIEGUE_ACTIVO` apaga el workflow.

### 8. Publicar la versión nueva sin dejar ni un minuto la app sin Círculo ni sismos · José y una revisión · 40 min

El merge `staging` → `main` cambia las rutas de la app pública: `main` atiende hoy `/api/circulo`, `/api/escalamiento`
y `/api/sismos` desde Next.js, y `staging` las reenvía al backend con `BACKEND_URL`. Para que no haya un rato sin
esas rutas, la versión nueva se construye **sin mostrarla** (queda «Staged»), se revisa en su propia URL y recién
entonces se publica con un clic, que se deshace con otro. Nada de lo que hace este paso necesita un **Redeploy**.

Lo que se hace en Vercel (8a, 8b y 8f) lo hace **José**, con su cuenta. **El clic de 8f se hace a una hora de poco
uso:** quien tenga la app abierta en ese momento sigue con la versión vieja hasta que la recargue, y esa versión ya no
encuentra sus rutas del Círculo.

**8a. Apagar la publicación automática · José · 2 min.** Vercel → proyecto → Settings → Environments → Production →
Branch Tracking → apagar **Auto-assign Custom Production Domains** y guardar.

- **Debe ver:** el interruptor apagado. Desde ahora, un despliegue de `main` se construye pero no llega a
  `www.vecinoseguro.tech`: aparece en Deployments con la etiqueta **Staged**.
- **Si algo sale mal:** si la opción no está o no se deja apagar, el día termina aquí. Con ella encendida, el merge de
  8c publicaría de inmediato y volvería el hueco.

**8b. Poner `BACKEND_URL` en Production · José · 2 min.** Vercel → Settings → Environment Variables, ámbito
**Production**: `BACKEND_URL` = `url_servicio` (output del paso 6), sin barra final. Va **antes** del merge porque las
reescrituras se fijan al construir: así el despliegue de 8c ya nace conectado al backend. No afecta a lo que está
publicado: el `next.config.ts` de `main` no lee esa variable. `NEXT_PUBLIC_REGISTRO_MODO` sigue en `simulado`: los
avisos siguen guardándose en el teléfono. Los sismos no dependen de ese modo: con `BACKEND_URL` puesta al construir,
Inicio conserva su alarma (ADR-152).

- **Debe ver:** `BACKEND_URL` en la lista, solo con Production marcado.
- **Si algo sale mal:** borrar la variable deja todo como estaba; nada cambió para los vecinos.

**Alto antes de 8c · José · 2 min.** El merge no se hace si falta una de estas dos cosas:

1. `git merge-tree` sin conflictos (ver «Antes del 26») y el PR `staging` → `main` dice «Able to merge».
2. `PROXY_SECRET` está encendido: aparece en Vercel (solo Production) y
   `gcloud run services describe vecino-api --region southamerica-east1 --format yaml | Select-String PROXY_SECRET`
   muestra dos líneas `name: PROXY_SECRET` (la variable y su secreto); si no muestra ninguna, está apagado. Si en el
   paso 3 quedó comentado, se enciende ahora, desde `$HOME\dev\Vecino-Seguro-prod\infra\terraform` (después de `git pull`):
   1. Descomentar `usar_proxy_secret = true` en `prod.tfvars`.
   2. `terraform apply '-var-file=prod.tfvars' '-target=google_secret_manager_secret.secretos'`
   3. Cargar el valor como en el paso 5: primero Vercel, después Secret Manager.
   4. `terraform apply '-var-file=prod.tfvars'` y repetir la comprobación.

- **Si algo sale mal:** nada cambió para los vecinos. No seguir con 8c hasta resolverlo.

**8c. Fusionar `staging` → `main` · José y una revisión · 10 min.** PR con CI en verde y una revisión, fusionado con
**Create a merge commit**, nunca con squash: con squash los conflictos vuelven en el merge siguiente. Vercel construye
`main` solo.

- **Debe ver:** en Deployments, el despliegue nuevo de `main` con la etiqueta **Staged**, y el anterior todavía como
  el de producción (**Current**). Abrir `https://vecino-seguro.vercel.app/api/sismos`: tiene que seguir respondiendo
  datos, igual que `https://www.vecinoseguro.tech/api/sismos`. Hay reportes de que Vercel mueve la dirección
  `*.vercel.app` aunque la publicación automática esté apagada; si no responde datos (un error o la página de ejemplo
  de Google), esa dirección ya pasó a la versión nueva y vuelve a funcionar en cuanto termine 8d. El dominio que usan los vecinos no se mueve.
- **Si algo sale mal:** si la construcción falla, producción sigue en el despliegue anterior (Vercel nunca publica uno
  fallido); se arregla en `staging` con otro PR. Si el despliegue nuevo aparece como **Current** (la publicación
  automática seguía encendida): **Instant Rollback** de inmediato, como en 8f.

**8d. Desplegar el backend · José · 15 min.** GitHub → Actions → «Desplegar backend» → Run workflow, rama `main`,
entorno `prod`. Si se creó el entorno `prod` con revisor (paso 7), la ejecución queda en «Waiting»: abrirla →
**Review deployments** → marcar `prod` → **Approve and deploy**. El workflow construye la imagen, la sube, corre el job `vecino-migrar` (aplica las migraciones que
falten, dentro de una transacción) y recién entonces despliega el servicio y consulta `/api/salud`.

- **Debe ver:** el workflow en verde; desde `$HOME\dev\Vecino-Seguro-prod\infra\terraform`,
  `Invoke-RestMethod "$(terraform output -raw url_servicio)/api/salud"` muestra `baseDeDatos : True` (o abrir esa
  dirección en el navegador);
  `gcloud run jobs executions list --job vecino-migrar --region southamerica-east1` muestra la ejecución más reciente con `1 / 1` en la columna COMPLETE.
- **Si algo sale mal:** los vecinos no lo notan, porque el despliegue de 8c sigue sin publicar. Si falla la
  migración, el servicio no se toca (el workflow se detiene antes). Si falla el servicio:
  `gcloud run services update-traffic vecino-api --to-revisions <revisión-anterior>=100 --region southamerica-east1`.
  Eso deja el tráfico fijado en esa revisión: después de repetir 8d con el arreglo, correr
  `gcloud run services update-traffic vecino-api --to-latest --region southamerica-east1` y volver a comprobar
  `/api/salud`. Las migraciones solo avanzan: deshacer una es una migración nueva. No pasar a 8f hasta que esto quede en verde.

**8e. Revisar la versión nueva antes de publicarla · José · 5 min.** Abrir el despliegue **Staged** en Deployments y
copiar su URL propia (`vecino-seguro-<algo>.vercel.app`). Abrirla en el navegador donde José ya entró a Vercel: esas
URLs piden la cuenta de Vercel.

- **Debe ver, en la URL del despliegue Staged:** `/api/salud` responde `"baseDeDatos": true`; `/api/sismos` responde
  200 con datos; `/api/circulo/x` responde 401 (pide sesión: es la respuesta correcta sin entrar con Google); si José ya entró con
  Google en esa URL, responde 400 «Vínculo inválido.», que también es correcto (`x` no es un vínculo). La
  pantalla de inicio carga y dice «Mira los sismos del IGP». Si no lo dice, el despliegue se construyó sin
  `BACKEND_URL`: revisar 8b y volver a construirlo (⋯ → **Redeploy**).
- **Debe ver, en los dominios públicos (siguen en la versión vieja):** `https://www.vecinoseguro.tech/api/salud`
  responde 404 (esa ruta no existe en el `main` viejo) y `https://www.vecinoseguro.tech/api/sismos` responde 200 con
  datos. Repetir las dos en `https://vecino-seguro.vercel.app`: si esa dirección ya se movió en 8c, ahora da lo mismo
  que la URL del despliegue Staged.
- **Con `PROXY_SECRET`, debe ver además** que el backend acepta a Vercel. Después de abrir `/api/sismos` y
  `/api/circulo/x` en la URL Staged, mirar los avisos de la revisión vigente:

  ```powershell
  $rev = gcloud run services describe vecino-api --region southamerica-east1 --format "value(status.latestReadyRevisionName)"
  gcloud logging read "resource.labels.revision_name=$rev AND proxy_no_verificado" --freshness 1d --limit 5
  ```

  No debe devolver nada. Si aparece `proxy_no_verificado`, Vercel y Secret Manager no tienen el mismo valor: no
  publicar. Cargar un valor nuevo en los dos (Vercel primero), volver a construir el despliegue Staged (⋯ →
  **Redeploy**), **repetir 8d** (Cloud Run lee los secretos solo al arrancar: sin una revisión nueva sigue con el valor
  viejo) y repetir esta comprobación; `$rev` tiene que haber cambiado de nombre.
- **Si algo sale mal:** no publicar. Los vecinos siguen con la versión vieja, que funciona. Si el fallo es del backend,
  arreglar y repetir 8d; si es de la app, arreglar en `staging`, fusionar de nuevo y revisar el despliegue Staged
  nuevo. Mientras tanto, la publicación automática sigue apagada.

**8f. Publicar · José · 2 min, a una hora de poco uso.** En Deployments, en el despliegue **Staged** revisado en 8e:
⋯ → **Promote** y confirmar. Es instantáneo: no vuelve a construir. Si el menú dice «Promote to Production», ese
despliegue es una preview y Vercel lo reconstruiría: cancelar y buscar el de `main` con la etiqueta Staged
([Vercel, publicar un despliegue](https://vercel.com/docs/deployments/promoting-a-deployment)). Después, volver a encender
**Auto-assign Custom Production Domains** (como en 8a) para que los próximos merges a `main` se publiquen solos.

- **Debe ver:** ese despliegue pasa a **Current**. `https://www.vecinoseguro.tech/api/salud` responde
  `"baseDeDatos": true` y `https://www.vecinoseguro.tech/api/sismos` sigue respondiendo 200 con datos. Lo mismo en
  `https://vecino-seguro.vercel.app`. Con la app recargada, el Círculo abre y los sismos se ven. Entrar con Google y
  abrir `https://www.vecinoseguro.tech/api/consentimiento`: debe responder `"ok": true`. Si da 401 con la sesión
  abierta, `AUTH_SECRET` no coincide entre Vercel y Secret Manager: **Instant Rollback**.
- **Si algo sale mal:** Deployments → ⋯ en el despliegue anterior → **Instant Rollback**. Vuelve en segundos a las
  rutas de Next.js que tenía `main`; el backend queda desplegado y sin tráfico. Tras un rollback, Vercel deja apagada
  la publicación automática: no volver a encenderla hasta que `main` tenga el arreglo y su despliegue Staged pase 8e.
  Publicar ese despliegue con **Promote** la enciende sola.
  Tras el rollback, los avisos que cada vecino guardó con la versión nueva no se ven en la vieja, pero siguen en su
  teléfono y vuelven al republicar.

**Lo que este orden no evita:**

- **Los vínculos del Círculo creados con el `main` viejo no pasan a la versión nueva.** El backend exige una
  invitación registrada y un token de escritura (ADR-107) que esos vínculos no tienen: cada par de vecinos tiene que
  volver a vincularse.
- Quien tenga la app abierta durante 8f sigue con la versión vieja hasta recargarla.
- La dirección `vecino-seguro.vercel.app` puede pasar a la versión nueva antes de 8f (ver 8c).

### 9. Confirmar que el servidor queda siempre despierto · José · 2 min

Producción corre con `min_instancias = 1`: siempre hay una instancia lista y el primer vecino de la mañana no espera.
El costo de esa instancia ociosa está en la tabla de costos. Si se quiere ahorrarlo, `min_instancias = 0` en
`prod.tfvars` y, desde `$HOME\dev\Vecino-Seguro-prod\infra\terraform`, `terraform apply '-var-file=prod.tfvars'`: la primera petición tras un rato sin uso tarda unos segundos más (arranque de Node,
conexión a Cloud SQL). La sonda de arranque (`/api/salud`, cada 5 s, hasta 6 intentos) evita que Cloud Run mande
tráfico a una instancia que todavía no llega a la base.

- **Comprobar:** `gcloud run services describe vecino-api --region southamerica-east1 --format yaml | Select-String minScale`
  muestra `'1'`.
- **Si algo sale mal:** si muestra otra cosa, revisar `min_instancias` en `prod.tfvars` y repetir `terraform apply '-var-file=prod.tfvars'`;
  mientras tanto la app funciona, solo que la primera petición tras un rato sin uso tarda unos segundos más.

### 10. Encender los avisos compartidos · solo cuando José lo decida

`NEXT_PUBLIC_REGISTRO_MODO=api` en Production y **Redeploy**. Desde ese momento lo que publica un vecino lo ven los
demás. Los avisos que cada teléfono guardó antes no se suben solos.

- **Comprobar:** publicar un aviso de prueba desde un teléfono con sesión, verlo desde otro y borrarlo desde Cuenta.
- **Volver atrás:** volver a `simulado` y Redeploy. Lo publicado queda en Cloud SQL (borrable por sus autores con sus
  derechos ARCO), y los teléfonos vuelven a ver solo lo suyo.

## IP real detrás de Cloudflare

Resuelto en código por ADR-132 (salida B, más abajo), que se activa con `PROXY_SECRET`. Esta sección explica el
problema que queda si el secreto no está encendido.

Sin `PROXY_SECRET`, el límite de frecuencia por IP (`backend/src/config.ts`, `LIMITES_TASA`) cuenta el primer valor de
`x-forwarded-for`. Vercel sobrescribe esa cabecera con la IP que se le conecta y, detrás de un proxy,
«no reenvía IPs externas» ([Vercel, cabeceras](https://vercel.com/docs/headers/request-headers), revisada el 24 de
diciembre de 2026). Conservar la IP original detrás de un proxy es una función de su plan Enterprise
([Vercel, proxy inverso](https://vercel.com/docs/security/reverse-proxy)). En `www.vecinoseguro.tech` quien se conecta
a Vercel es Cloudflare, así que lo más probable es que todos los vecinos que entran por el mismo nodo de Cloudflare
compartan un cupo. Desde ADR-155 leer con sesión se cuenta por persona, así que el problema queda en quien no tiene
sesión (1200 lecturas por minuto entre todos) y en lo que sigue con un tope bajo por IP: publicar, 30 por minuto entre
todos. Ensayo no tiene el problema porque no pasa por Cloudflare.

**Cómo comprobarlo hoy, sin código:** Vercel → proyecto → Logs, filtrar por el dominio `www.vecinoseguro.tech` y
mirar la IP de origen de las peticiones. Si son direcciones de los rangos de Cloudflare
(<https://www.cloudflare.com/ips/>) en lugar de IPs de operadores peruanos, el problema es real. Tampoco está
confirmado qué hace Cloud Run con un `x-forwarded-for` que ya llega con valor (si lo conserva y agrega al final, el
primer valor sigue siendo el que puso Vercel): se comprueba con una petición de prueba a la URL `run.app` al
implementar la salida que se elija.

Además, la URL `run.app` es pública (la llama Vercel), y quien la llame directo puede escribir cualquier
`x-forwarded-for` y saltarse el límite por IP. El límite por sesión sí se mantiene.

Dos salidas. ADR-132 elige la B, que está en `staging` desde el PR 38 y se activa con `PROXY_SECRET`:

- **A. Pasar el dominio a «solo DNS» en Cloudflare** (nube gris). Vercel vuelve a ver la IP real sin tocar código. Se
  pierden las funciones del proxy que describe el ADR-053 (modo de lucha contra bots, supervisión de scripts).
- **B. Mantener el proxy y confiar en `CF-Connecting-IP` solo cuando la petición viene de Cloudflare.** Un
  `middleware` de Next.js compara la IP que vio Vercel con los rangos publicados por Cloudflare
  (<https://www.cloudflare.com/ips/>); si coincide, toma `CF-Connecting-IP`. Reenvía al backend esa IP junto con una
  cabecera secreta compartida (`PROXY_SECRET`, en Vercel y en Secret Manager; en Terraform, `usar_proxy_secret`, y el
  orden de carga en el paso 5), y el backend solo cree en esa IP si la
  cabecera secreta es correcta. Esto cierra también el atajo de la URL `run.app`. Es código en los dos lados, con
  pruebas.

## Respaldo y restauración de Barrio Real

Cloud SQL, como lo crea `main.tf:272-275`: respaldo automático diario (guarda los últimos 7) y recuperación a un punto
en el tiempo con los registros de los últimos 7 días, que es el máximo en la edición Enterprise. En esa edición la
recuperación a un punto viene apagada si no se pide; `main.tf` la pide (`point_in_time_recovery_enabled = true`)
([referencia de `gcloud sql instances create`](https://docs.cloud.google.com/sdk/gcloud/reference/sql/instances/create)).

- **Comprobar después del primer día:** `gcloud sql backups list --instance vecino-seguro-prod`.
- **Restaurar sin pisar la base viva** (siempre primero así): clonar a un instante en una instancia nueva,
  revisar, y recién entonces decidir.

  ```powershell
  gcloud sql instances clone vecino-seguro-prod vecino-seguro-restaurada --point-in-time "2026-12-27T15:00:00Z"
  ```

  El clon cobra por hora mientras exista: borrarlo al terminar. Para revisarlo, comparar con la base viva el número
  de filas por tabla y la cabeza del registro (`max(secuencia)` y su `hash_entrada` en `registro_hashes`). No hay hoy
  un comando que recorra la cadena de una base entera con `verificarCadena` (`backend/src/db/registro.ts`).
- **Restaurar sobre la instancia viva** (`gcloud sql backups restore`) reemplaza todo lo que tiene: solo tras revisar
  el clon.
- **Copia fuera de Google**: una vez por semana, `pg_dump` en formato `custom` desde el equipo de José (por el Cloud SQL
  Auth Proxy), guardada cifrada. Los respaldos conservan datos que alguien pudo borrar con sus derechos ARCO
  (Ley 29733): se guardan como máximo 30 días y se destruyen después.
- Un respaldo restaurado trae su propia tabla `schema_migrations`; el job `vecino-migrar` aplica solo lo que falte.

## Estado de Terraform en un bucket (opcional, no aplicado)

Hoy el estado queda en `infra/terraform/terraform.tfstate`, en la computadora de José (git lo ignora). No guarda
claves, porque el usuario de la base se crea fuera de Terraform, pero sin ese archivo no se puede cambiar ni destruir lo
creado. Para moverlo a Cloud Storage, después del paso 6 y sin prisa:

1. Crear el bucket (José): `gcloud storage buckets create gs://<id-del-proyecto>-tfstate --location southamerica-east1
   --uniform-bucket-level-access --public-access-prevention` y activar versiones:
   `gcloud storage buckets update gs://<id-del-proyecto>-tfstate --versioning`.
2. Descomentar el bloque `backend "gcs"` de `infra/terraform/versions.tf` con ese nombre de bucket.
3. `terraform init -migrate-state` y confirmar. Comprobar con `terraform plan '-var-file=prod.tfvars'`: no debe proponer
   cambios.
4. Guardar una copia del `terraform.tfstate` local hasta ver que el remoto funciona; después borrarlo.

Cuesta centavos al mes (un archivo de pocos KB con sus versiones). Volver atrás: comentar el bloque y
`terraform init -migrate-state` de nuevo. El cambio en `versions.tf` va en un PR aparte: el CI corre
`init -backend=false` y no lo nota.

## Costo mensual estimado

Precios de lista en USD para São Paulo (`southamerica-east1`), consultados el 24 de diciembre de 2026. Las páginas de
precios de Google no muestran fecha. Se convierte a soles al tipo de cambio del día. Supone una base de menos de 1 GB y
1000 horas al mes de app a la vista entre todos (100 vecinos, 20 minutos al día). Cada hora a la vista son 90 peticiones
(avisos cada minuto, sismos cada 2) y 360 más con un contacto del Círculo en los dos sentidos: entre 90 000 y 450 000 al
mes. Cloud Run no cobra los primeros 2 millones.

| Concepto | Supuesto | USD/mes | Fuente |
|---|---|---|---|
| Cloud SQL `db-g1-small` | Edición Enterprise, zonal, 730 h × $0,0525 | 38,33 | [Cloud SQL, precios](https://cloud.google.com/sql/pricing) |
| Disco de Cloud SQL | 10 GB SSD × $0,255 | 2,55 | ídem |
| Respaldos de Cloud SQL | Menos de 1 GB × $0,12 | ≈ 0,12 | ídem |
| Cloud Run, `min_instancias = 1` | Facturación por petición (`cpu_idle = true`): instancia ociosa 1 vCPU + 0,5 GiB × $0,0000035/s; lo activo y las peticiones entran en la capa gratuita | ≈ 13,8 | [Cloud Run, precios](https://cloud.google.com/run/pricing) |
| Secret Manager | 2 o 3 versiones activas, pocos accesos: dentro de la capa gratuita (6 versiones, 10 000 accesos) | 0 | [Secret Manager, precios](https://cloud.google.com/secret-manager/pricing) |
| Artifact Registry | 10 imágenes; los primeros 0,5 GiB son gratis y después $0,10 por GiB | < 0,10 | [Artifact Registry, precios](https://cloud.google.com/artifact-registry/pricing) |
| **Total con una instancia siempre lista** | | **≈ 55** | |
| Total con `min_instancias = 0` | Cloud Run queda dentro de la capa gratuita; a cambio, arranques en frío | ≈ 41 | |

- No está confirmado si la capa gratuita de Cloud Run descuenta también el tiempo ocioso de la instancia mínima. Si lo
  hace, esa fila baja a unos $8,8.
- `db-g1-small` no tiene el acuerdo de nivel de servicio (SLA) de Cloud SQL, según la misma página de precios.
- Con alta disponibilidad (HA), la base costaría el doble ($76,65 más $0,51 por GB de disco). No está en este plan.
- Salida de datos a internet, sin contar en la tabla: hacia Sudamérica cuesta $0,19 por GiB
  ([Google Cloud, precios de red](https://cloud.google.com/vpc/network-pricing), revisada el 28 de diciembre de 2026). La
  lista con 300 avisos pesa 206 KB, entre 35 y 55 KB comprimida, y solo viaja cuando cambió; si no, son 0,6 KB (ADR-164,
  medido en local). Si cambia cada 10 minutos, una hora a la vista baja unos 0,4 MB: 0,4 GB al mes, menos de $0,10. No está
  confirmado que Vercel pida la lista comprimida a Cloud Run; si no la pide, serían 1,5 GB y unos $0,30. Para saberlo, ver
  «salida de datos» en el informe de facturación a la semana.
- Tampoco se estimaron los registros de PITR. Con esta carga deberían ser centavos.
- El presupuesto de `presupuesto.tf` avisa al 50, 75 y 90 % de `presupuesto_usd` (300 por defecto): **avisa, no
  corta**. El tope real de Cloud Run es `max_instancias`; Cloud SQL cobra lo mismo con o sin uso.

## Plan B: si Google Cloud no queda listo el 26

**Plan B recomendado: no cambiar nada y reintentar.** No se fusiona `staging` → `main` ni se toca Vercel. Para los
vecinos todo sigue exactamente como hoy:

- Cada teléfono ve solo los avisos que él mismo publicó: no se ven los de los vecinos.
- El Círculo, el aviso a la autoridad y los sismos siguen como los atiende hoy `main` desde Next.js.
- Ensayo (`ensayo.vecinoseguro.tech`) sigue funcionando para el equipo con Neon.

Lo que se pierde es solo tiempo: nada se rompe ni se borra. Los pasos 1 a 7 se pueden dejar hechos aunque falle el
8; quedan apagados (el servicio corre la imagen de ejemplo) y lo que cuestan es lo de la tabla. Si el fallo llega
después del merge (8c) y antes de publicar (8f), producción sigue en la versión vieja mientras la publicación
automática de Vercel siga apagada: no se enciende hasta que el despliegue de `main` pase la revisión de 8e.

**Lo que no conviene como plan B: abrir la API de Vercel en producción con Neon Free.** Técnicamente es la misma
ruta que usa Ensayo, pero:

- Hoy está cerrada en producción a propósito (`backendEnVercelActivo` en `scripts/reglas-env.mjs`, ADR-124): abrirla
  es código y una decisión nueva.
- El cómputo de Neon no se suspende mientras haya un teléfono con la app a la vista, y el plan gratuito se agota antes
  de fin de mes (sección siguiente). Al agotarse, Neon suspende la base y
  **los vecinos dejan de poder publicar, ver los avisos de los demás y usar el Círculo** hasta el mes siguiente o
  hasta pagar.
- Tiene el mismo problema de IP detrás de Cloudflare.

Si aun así hiciera falta un puente de pocos días, sería con un proyecto de Neon propio para producción (no
`barrio_ensayo`) en un plan de pago, y con el límite de IP resuelto antes.

## Neon: consumo de Ensayo frente al plan gratuito

Plan Free de Neon, según [neon.com/pricing](https://neon.com/pricing) y
[neon.com/docs/introduction/plans](https://neon.com/docs/introduction/plans) (actualizadas el 23 de diciembre de 2026):
100 CU-hora de cómputo por proyecto y por mes, 1 GB de almacenamiento por proyecto, 5 GB de salida por mes, la base se
suspende tras 5 minutos sin consultas, 6 horas de historial para restaurar (hasta 1 GB de cambios), una sola
instantánea manual y 10 ramas.

**El cómputo es lo que se agota, no el almacenamiento.** Neon solo suspende la base si pasan 5 minutos sin ninguna
consulta ([ciclo de vida del cómputo](https://neon.com/docs/introduction/compute-lifecycle)). En Ensayo, cada teléfono
o pestaña con la app a la vista consulta la base cada minuto, aun sin el Círculo: los avisos cada minuto
(`AppProvider.tsx`) y los sismos cada 2 minutos, que ya no tocan la base (ADR-155). El
Círculo agrega una lectura cada 20 segundos por contacto vinculado y una escritura cada 20 segundos por cada persona a
la que se le comparte la ubicación (`CirculoProvider.tsx`). Con la app oculta, esas consultas se pausan
(`src/lib/sondeo.ts`), salvo dos casos del Círculo: quien tiene las notificaciones permitidas y un contacto que le
comparte sigue leyendo cada minuto, y quien comparte su ubicación sigue enviando lo que el GPS acaba de leer. Un
teléfono bloqueado suele detener también eso; una pestaña abierta en una computadora, no.

Con el cómputo mínimo de 0,25 CU (el que usa Neon en sus ejemplos; no está confirmado que el Free no permita menos):

| Uso de Ensayo | CU-hora al mes | Frente a las 100 del plan |
|---|---|---|
| La app a la vista 4 h al día en total (pruebas del equipo) | ≈ 30 | sobra |
| La app a la vista unas 13 h al día | ≈ 100 | al límite |
| Una pestaña a la vista, o con uno de esos dos casos del Círculo, todo el día y toda la noche | ≈ 182 | se agota hacia el día 16 o 17 |

Si se agota, Neon suspende la base hasta el mes siguiente y Ensayo responde 503 con `baseDeDatos: false`. El Círculo
consultando cada 20 segundos no cambia mucho el total de horas: lo que importa es **cuántas horas al día hay al menos
una app consultando**. Pesa en el autoescalado solo con muchos usuarios a la vez. El almacenamiento (decenas de MB) queda
muy por debajo del límite.

La salida de datos depende de cuántas veces cambian los avisos, no de cuánta gente mira (ADR-164). Preguntar si algo cambió
trae 0,1 KB; la lista entera, 145 KB con 300 avisos, solo se relee si cambió, una vez por cada instancia encendida. Los 5 GB
alcanzan para unas 34 000 relecturas al mes, unas 1100 al día.

Para que no se agote: cerrar las pestañas de prueba. El plan Launch cobra $0,106 por CU-hora
sin mínimo mensual: 24 horas todos los días serían unos $19 al mes más $0,35 por GB.

### Respaldo de `barrio_ensayo`

Los pasos los hace José; ningún agente se conecta a `barrio_ensayo`.

1. **Antes de cada migración:** crear en la consola de Neon una rama `respaldo-AAAAMMDD` desde la rama principal. Es
   instantánea, no cobra cómputo mientras nadie la consulte y solo ocupa lo que cambie después. Se borra la anterior
   (el Free permite 10 ramas). Protege de una migración mala o de un borrado por error, no de perder el proyecto.
2. **Cada semana, una copia fuera de Neon:** `pg_dump` en formato `custom` desde el equipo de José, con el cliente de
   PostgreSQL 17 que ya tiene instalado y la dirección **directa** puesta por él en una variable de entorno de la
   sesión (no en el historial ni en un archivo del repositorio):

   ```powershell
   & "C:\Program Files\PostgreSQL\17\bin\pg_dump.exe" --format=custom --no-owner --file "ensayo-2026-12-27.dump" $env:DATABASE_URL_ENSAYO
   ```

   El archivo va a una carpeta cifrada y se borra a los 30 días: aunque los datos sean seudónimos y de prueba, un
   respaldo guarda lo que alguien borró con sus derechos ARCO.
3. **Probar la restauración una vez:** `pg_restore` en una base nueva de una rama temporal de Neon (nunca sobre
   `barrio_ensayo`). Comparar con el original el número de filas por tabla y la cabeza del registro
   (`SELECT max(secuencia), (SELECT hash_entrada FROM registro_hashes ORDER BY secuencia DESC LIMIT 1) FROM registro_hashes`).
   Borrar la rama al terminar.

La ventana de 6 horas de restauración del Free sirve para deshacer un error del mismo día, no como respaldo.
