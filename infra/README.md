# Infraestructura del backend (apagada en la Fase 1)

Terraform para el backend en Google Cloud (ADR-105) y el workflow
[`desplegar-backend.yml`](../.github/workflows/desplegar-backend.yml). **No se aplica nada en la Fase 1**: no hay
facturación, y ejecutar `terraform apply` sin ella falla o, con ella, empieza a gastar crédito.

## Qué crea `infra/terraform`, por entorno

| Recurso | Para qué |
|---|---|
| APIs del proyecto | Cloud Run, Artifact Registry, Secret Manager, IAM, STS, Cloud SQL, presupuestos |
| Artifact Registry `vecino-seguro` | Imágenes del backend; conserva las 10 más recientes |
| Cuenta `vecino-api` | Identidad del servicio: solo lee sus secretos |
| Cuenta `github-despliegue` | Identidad del workflow; publica imágenes y actualiza el servicio y el job |
| Secretos `AUTH_SECRET`, `DATABASE_URL` | Vacíos: el valor se carga a mano con `gcloud secrets versions add` |
| Servicio Cloud Run `vecino-api` | 1 CPU, 512 MiB, `max_instancias` como tope de gasto, sonda en `/api/salud` |
| Job Cloud Run `vecino-migrar` | Misma imagen, corre `node dist/migrar.js` antes de cada despliegue |
| Pool y proveedor WIF `github` | Solo `AetherKernel/Vecino-Seguro` y la rama del entorno; sin llaves JSON |
| Cloud SQL `db-g1-small` | Solo con `crear_cloud_sql = true` (prod), zonal, con respaldos |
| Presupuesto | Alertas al 50, 75 y 90 % del crédito, si se da `cuenta_facturacion` |

| Entorno | Archivo | Escalado | Base |
|---|---|---|---|
| Staging | `staging.tfvars` | 0 a 2 instancias, desde la rama `staging` | Neon Free (São Paulo), fuera de Google Cloud |
| Producción | `prod.tfvars` | 1 a 3 instancias, desde `main` | Cloud SQL `db-g1-small` |

Mientras rija el ADR-124, Ensayo atiende `/api/...` dentro de Vercel ([DESPLIEGUE.md](../docs/DESPLIEGUE.md#ensayo-la-api-dentro-de-vercel-adr-124)):
`staging.tfvars` no hace falta aplicarlo. La guía paso a paso para producción es [docs/DIA-26.md](../docs/DIA-26.md).

## Lo que este Terraform todavía no resuelve

Con el código de hoy, `prod.tfvars` crea la instancia de Cloud SQL, pero el servicio no puede usarla: no monta la
conexión de Cloud SQL (`/cloudsql/...`), la cuenta `vecino-api` no tiene `roles/cloudsql.client` y no se crea ningún
usuario de base. Tampoco fija la edición de Cloud SQL ni define `ESCALATION_WEBHOOK_URL` (sin ella el aviso a la
autoridad queda simulado). Lo que tiene que cumplirse antes de aplicar está en
[docs/DIA-26.md](../docs/DIA-26.md#requisitos-de-código-antes-de-empezar).

## Fase 2: orden de activación

Lo hace una persona del equipo con su cuenta, nunca un agente.

1. Crear el proyecto de Google Cloud (el id es único en todo Google: si `vecino-seguro-prod` está tomado, se usa otro
   y se cambia `proyecto_id` en el `.tfvars`) y vincularlo a la cuenta de facturación.
2. Habilitar a mano las dos APIs que el propio proveedor necesita antes de poder habilitar las demás, y fijar el
   proyecto de cuota de las credenciales locales (la API de presupuestos lo exige):
   `gcloud services enable cloudresourcemanager.googleapis.com serviceusage.googleapis.com --project <id>` y
   `gcloud auth application-default set-quota-project <id>`.
3. Completar `cuenta_facturacion` en el `.tfvars` y, desde `infra/terraform`, `terraform init`.
4. Crear primero solo las APIs y los secretos. El servicio y el job leen la versión `latest` de cada secreto, y un
   secreto recién creado no tiene ninguna: un `apply` completo falla al crear la revisión.
   `terraform apply -var-file=prod.tfvars -target=google_project_service.apis -target=google_secret_manager_secret.secretos`
   En producción se agregan `-target=google_sql_database_instance.principal -target=google_sql_database.vecino`: el
   usuario de la base y su `DATABASE_URL` necesitan que la instancia exista.
5. Crear el usuario de la base con `gcloud sql users create` (fuera de Terraform, para que la contraseña no quede en el
   estado) y cargar los secretos con `gcloud secrets versions add <NOMBRE> --data-file=<archivo>`, desde un archivo
   temporal sin salto de línea final que se borra después: un salto de línea al final impide arrancar a la API.
   `AUTH_SECRET`: el mismo valor que tiene Vercel en el ámbito **Production** (el de Ensayo es otro). `DATABASE_URL`:
   la conexión **directa** a la base; el job de migraciones usa el mismo secreto y se niega a migrar por una dirección
   agrupada de Neon (`-pooler`). Los comandos exactos, en [docs/DIA-26.md](../docs/DIA-26.md#5-usuario-de-la-base-y-secretos--josé--10-min).
6. `terraform apply -var-file=prod.tfvars` completo.
7. En GitHub, crear las variables del workflow con los outputs (`proveedor_wif`, `cuenta_despliegue`, el id del
   proyecto) y, al final, `DESPLIEGUE_ACTIVO=true`.
8. Ejecutar el workflow a mano. Poner `BACKEND_URL` (output `url_servicio`) en Vercel solo cuando se decida que la app
   pública use el backend; hasta entonces los avisos siguen guardándose en el teléfono.

El estado de Terraform queda en `infra/terraform/terraform.tfstate`, en el equipo de quien aplica (ignorado por git).
No lleva valores de secretos, pero sin él no se puede cambiar ni destruir lo creado: conviene moverlo a un bucket
(`backend "gcs"` en `versions.tf`) o, como mínimo, guardarlo respaldado.

## Verificación local

Terraform no está en el repo como dependencia. Para revisar sin credenciales ni llamadas a Google Cloud:

```bash
docker run --rm -v "$PWD/infra/terraform:/tf" -w /tf hashicorp/terraform:1.9 fmt -check
docker run --rm -v "$PWD/infra/terraform:/tf" -w /tf --entrypoint sh hashicorp/terraform:1.9 \
  -c "terraform init -backend=false -input=false && terraform validate"
```
