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
}

# Identidad que usa GitHub Actions via Workload Identity Federation: sin llaves JSON.
resource "google_service_account" "despliegue" {
  account_id   = "github-despliegue"
  display_name = "Despliegue desde GitHub Actions (${var.entorno})"
}

# --- Secretos (sin valores: se cargan a mano con gcloud en la Fase 2) ------------------

resource "google_secret_manager_secret" "secretos" {
  for_each  = toset(["AUTH_SECRET", "DATABASE_URL"])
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

# --- Servicio y job de migraciones -------------------------------------------------------

resource "google_cloud_run_v2_service" "api" {
  name                = local.servicio
  location            = var.region
  ingress             = "INGRESS_TRAFFIC_ALL"
  deletion_protection = var.entorno == "prod"
  labels              = local.etiquetas

  template {
    service_account                  = google_service_account.api.email
    max_instance_request_concurrency = 40
    timeout                          = "15s"

    scaling {
      min_instance_count = var.min_instancias
      max_instance_count = var.max_instancias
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

  depends_on = [google_secret_manager_secret_iam_member.api_lee_secretos]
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

      containers {
        image   = var.imagen
        command = ["node", "dist/migrar.js"]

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

  depends_on = [google_secret_manager_secret_iam_member.api_lee_secretos]
}

# --- Cloud SQL (solo prod) ---------------------------------------------------------------

resource "google_sql_database_instance" "principal" {
  count               = var.crear_cloud_sql ? 1 : 0
  name                = "vecino-seguro-${var.entorno}"
  region              = var.region
  database_version    = "POSTGRES_16"
  deletion_protection = true

  settings {
    tier              = "db-g1-small"
    availability_type = "ZONAL"
    user_labels       = local.etiquetas

    backup_configuration {
      enabled                        = true
      point_in_time_recovery_enabled = true
    }

    ip_configuration {
      ssl_mode = "ENCRYPTED_ONLY"
    }
  }

  depends_on = [google_project_service.apis]
}

resource "google_sql_database" "vecino" {
  count    = var.crear_cloud_sql ? 1 : 0
  name     = "vecino"
  instance = google_sql_database_instance.principal[0].name
}
