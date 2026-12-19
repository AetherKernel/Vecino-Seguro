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

## Fase 2: orden de activación

Lo hace una persona del equipo con su cuenta, nunca un agente.

1. Vincular `vecino-seguro-staging` y `vecino-seguro-prod` a la cuenta de facturación.
2. Completar `cuenta_facturacion` en cada `.tfvars`, y desde `infra/terraform`:
   `terraform init` y `terraform apply -var-file=staging.tfvars` (luego `prod.tfvars`, con su propio estado).
3. Cargar los secretos: `AUTH_SECRET` (el mismo valor que en Vercel) y `DATABASE_URL` (Neon o Cloud SQL).
4. En GitHub, crear las variables del workflow con los outputs (`proveedor_wif`, `cuenta_despliegue`, el id del
   proyecto) y, al final, `DESPLIEGUE_ACTIVO=true`.
5. Ejecutar el workflow a mano y poner `BACKEND_URL` (output `url_servicio`) en Vercel.

## Verificación local

Terraform no está en el repo como dependencia. Para revisar sin credenciales ni llamadas a Google Cloud:

```bash
docker run --rm -v "$PWD/infra/terraform:/tf" -w /tf hashicorp/terraform:1.9 fmt -check
docker run --rm -v "$PWD/infra/terraform:/tf" -w /tf --entrypoint sh hashicorp/terraform:1.9 \
  -c "terraform init -backend=false -input=false && terraform validate"
```
