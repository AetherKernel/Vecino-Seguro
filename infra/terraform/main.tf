locals {
  servicio = "vecino-api"
  etiquetas = {
    proyecto = "vecino-seguro"
    entorno  = var.entorno
  }
  apis = [
    "run.googleapis.com",
    "artifactregistry.googleapis.com",
    "secretmanager.googleapis.com",
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "sts.googleapis.com",
    "sqladmin.googleapis.com",
    "billingbudgets.googleapis.com",
  ]
  # El webhook de la autoridad es opcional y queda apagado: sin el, el aviso es simulado y la app lo dice.
  # PROXY_SECRET (ADR-132) tambien: Terraform administra todas las variables del servicio, y una puesta a mano en
  # Cloud Run desapareceria en el siguiente apply.
  secretos = concat(
    ["AUTH_SECRET", "DATABASE_URL"],
    var.usar_webhook_autoridad ? ["ESCALATION_WEBHOOK_URL"] : [],
    var.usar_proxy_secret ? ["PROXY_SECRET"] : []
  )
}

data "google_project" "actual" {}

resource "google_project_service" "apis" {
  for_each           = toset(local.apis)
  service            = each.value
  disable_on_destroy = false
}

# --- Imagenes ----------------------------------------------------------------------

resource "google_artifact_registry_repository" "imagenes" {
  location      = var.region
  repository_id = "vecino-seguro"
  format        = "DOCKER"
  description   = "Imagenes del backend de Vecino Seguro (${var.entorno})"
  labels        = local.etiquetas

  # Solo las 10 imagenes mas recientes: el almacenamiento tambien cuesta.
  cleanup_policies {
    id     = "conservar-recientes"
    action = "KEEP"
    most_recent_versions {
      keep_count = 10
    }
  }

  depends_on = [google_project_service.apis]
}

# --- Cuentas de servicio --------------------------------------------------------------

# Identidad con la que corre el servicio: solo lee sus dos secretos.
resource "google_service_account" "api" {
  account_id   = "vecino-api"
  display_name = "Vecino Seguro API (${var.entorno})"
  depends_on   = [google_project_service.apis]
}

# Identidad que usa GitHub Actions via Workload Identity Federation: sin llaves JSON.
resource "google_service_account" "despliegue" {
  account_id   = "github-despliegue"
  display_name = "Despliegue desde GitHub Actions (${var.entorno})"
  depends_on   = [google_project_service.apis]
}

# --- Secretos (sin valores: se cargan a mano con gcloud en la Fase 2) ------------------

resource "google_secret_manager_secret" "secretos" {
  for_each  = toset(local.secretos)
  secret_id = each.value
  labels    = local.etiquetas

  replication {
    user_managed {
      replicas {
        location = var.region
      }
    }
  }

  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_iam_member" "api_lee_secretos" {
  for_each  = google_secret_manager_secret.secretos
  secret_id = each.value.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.api.email}"
}

# Conectarse a Cloud SQL por el socket que Cloud Run monta en /cloudsql (solo prod).
resource "google_project_iam_member" "api_cloud_sql" {
  count   = var.crear_cloud_sql ? 1 : 0
  project = var.proyecto_id
  role    = "roles/cloudsql.client"
  member  = "serviceAccount:${google_service_account.api.email}"
}

# --- Servicio y job de migraciones -------------------------------------------------------

resource "google_cloud_run_v2_service" "api" {
  name                = local.servicio
  location            = var.region
  ingress             = "INGRESS_TRAFFIC_ALL"
  deletion_protection = var.entorno == "prod"
  labels              = local.etiquetas

  template {
    service_account = google_service_account.api.email
    # Mas que MAX_EN_CURSO (backend/src/config.ts): lo que sobra lo rechaza la API con un mensaje claro (ADR-153).
    max_instance_request_concurrency = 250
    timeout                          = "15s"

    scaling {
      min_instance_count = var.min_instancias
      max_instance_count = var.max_instancias
    }

    # Socket de Cloud SQL en /cloudsql/<proyecto>:<region>:<instancia>. Sin Cloud SQL (staging) no se monta nada.
    dynamic "volumes" {
      for_each = google_sql_database_instance.principal[*].connection_name
      content {
        name = "cloudsql"
        cloud_sql_instance {
          instances = [volumes.value]
        }
      }
    }

    containers {
      image = var.imagen

      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
        cpu_idle = true
      }

      env {
        name  = "NODE_ENV"
        value = "production"
      }

      dynamic "env" {
        for_each = google_secret_manager_secret.secretos
        content {
          name = env.key
          value_source {
            secret_key_ref {
              secret  = env.value.secret_id
              version = "latest"
            }
          }
        }
      }

      dynamic "volume_mounts" {
        for_each = google_sql_database_instance.principal[*].connection_name
        content {
          name       = "cloudsql"
          mount_path = "/cloudsql"
        }
      }

      startup_probe {
        http_get {
          path = "/api/salud"
        }
        period_seconds    = 5
        failure_threshold = 6
      }
    }
  }

  # El workflow cambia la imagen en cada despliegue; Terraform no debe revertirla.
  lifecycle {
    ignore_changes = [template[0].containers[0].image, client, client_version]
  }

  depends_on = [google_secret_manager_secret_iam_member.api_lee_secretos, google_project_iam_member.api_cloud_sql]
}

# La API es publica: Vercel le reenvia /api/... desde el navegador del vecino.
# La autenticacion la hace el propio servicio leyendo la cookie de Auth.js.
resource "google_cloud_run_v2_service_iam_member" "publico" {
  name     = google_cloud_run_v2_service.api.name
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}

resource "google_cloud_run_v2_job" "migrar" {
  name                = "vecino-migrar"
  location            = var.region
  deletion_protection = false
  labels              = local.etiquetas

  template {
    task_count = 1
    template {
      service_account = google_service_account.api.email
      max_retries     = 0
      timeout         = "120s"

      dynamic "volumes" {
        for_each = google_sql_database_instance.principal[*].connection_name
        content {
          name = "cloudsql"
          cloud_sql_instance {
            instances = [volumes.value]
          }
        }
      }

      containers {
        image   = var.imagen
        command = ["node", "dist/migrar.js"]

        dynamic "volume_mounts" {
          for_each = google_sql_database_instance.principal[*].connection_name
          content {
            name       = "cloudsql"
            mount_path = "/cloudsql"
          }
        }

        env {
          name = "DATABASE_URL"
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.secretos["DATABASE_URL"].secret_id
              version = "latest"
            }
          }
        }
      }
    }
  }

  lifecycle {
    ignore_changes = [template[0].template[0].containers[0].image, client, client_version]
  }

  depends_on = [google_secret_manager_secret_iam_member.api_lee_secretos, google_project_iam_member.api_cloud_sql]
}

# --- Cloud SQL (solo prod) ---------------------------------------------------------------
# El usuario de la base no se crea aqui: su contrasena quedaria en el estado de Terraform. Se crea con
# `gcloud sql users create` y DATABASE_URL = postgresql://<usuario>:<clave>@/vecino?host=/cloudsql/<conexion>.

resource "google_sql_database_instance" "principal" {
  count               = var.crear_cloud_sql ? 1 : 0
  name                = "vecino-seguro-${var.entorno}"
  region              = var.region
  database_version    = "POSTGRES_16"
  deletion_protection = true

  settings {
    # Sin edicion explicita, PostgreSQL 16 nace Enterprise Plus, que no admite db-g1-small.
    edition           = "ENTERPRISE"
    tier              = "db-g1-small"
    availability_type = "ZONAL"
    user_labels       = local.etiquetas

    backup_configuration {
      enabled                        = true
      point_in_time_recovery_enabled = true
    }

    # IP publica sin redes autorizadas: solo se entra por el conector de Cloud SQL (el socket de Cloud Run o el
    # Cloud SQL Auth Proxy), que cifra y autentica con IAM.
    ip_configuration {
      ipv4_enabled = true
      ssl_mode     = "ENCRYPTED_ONLY"
    }
  }

  depends_on = [google_project_service.apis]
}

resource "google_sql_database" "vecino" {
  count    = var.crear_cloud_sql ? 1 : 0
  name     = "vecino"
  instance = google_sql_database_instance.principal[0].name

  # La instancia tiene deletion_protection, pero la base no: un destroy la borraria primero.
  lifecycle {
    prevent_destroy = true
  }
}
