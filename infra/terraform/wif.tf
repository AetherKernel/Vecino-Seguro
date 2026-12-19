# Workload Identity Federation: GitHub Actions obtiene credenciales de corta duracion
# sin ninguna llave JSON guardada en GitHub. Solo este repositorio y su rama de despliegue.

resource "google_iam_workload_identity_pool" "github" {
  workload_identity_pool_id = "github"
  display_name              = "GitHub Actions"
  depends_on                = [google_project_service.apis]
}

resource "google_iam_workload_identity_pool_provider" "github" {
  workload_identity_pool_id          = google_iam_workload_identity_pool.github.workload_identity_pool_id
  workload_identity_pool_provider_id = "vecino-seguro"
  display_name                       = "Vecino Seguro"

  attribute_mapping = {
    "google.subject"       = "assertion.sub"
    "attribute.repository" = "assertion.repository"
    "attribute.ref"        = "assertion.ref"
  }

  # Cualquier otro repositorio o rama queda fuera aunque conozca el pool.
  attribute_condition = "assertion.repository == '${var.repositorio_github}' && assertion.ref == 'refs/heads/${var.rama_despliegue}'"

  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }
}

resource "google_service_account_iam_member" "github_suplanta_despliegue" {
  service_account_id = google_service_account.despliegue.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.github.name}/attribute.repository/${var.repositorio_github}"
}

# Lo minimo para publicar la imagen, actualizar el servicio y correr el job de migraciones.
resource "google_project_iam_member" "despliegue" {
  for_each = toset([
    "roles/run.developer",
    "roles/artifactregistry.writer",
  ])
  project = var.proyecto_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.despliegue.email}"
}

# Desplegar un servicio que corre como vecino-api exige poder "actuar como" esa cuenta.
resource "google_service_account_iam_member" "despliegue_actua_como_api" {
  service_account_id = google_service_account.api.name
  role               = "roles/iam.serviceAccountUser"
  member             = "serviceAccount:${google_service_account.despliegue.email}"
}
