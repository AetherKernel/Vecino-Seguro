output "url_servicio" {
  description = "Valor de BACKEND_URL en Vercel para este entorno."
  value       = google_cloud_run_v2_service.api.uri
}

output "proveedor_wif" {
  description = "Variable de repositorio GCP_WIF_PROVIDER del workflow de despliegue."
  value       = google_iam_workload_identity_pool_provider.github.name
}

output "cuenta_despliegue" {
  description = "Variable de repositorio GCP_CUENTA_DESPLIEGUE del workflow de despliegue."
  value       = google_service_account.despliegue.email
}

output "repositorio_imagenes" {
  description = "Prefijo de las imagenes en Artifact Registry."
  value       = "${var.region}-docker.pkg.dev/${var.proyecto_id}/${google_artifact_registry_repository.imagenes.repository_id}"
}

output "conexion_cloud_sql" {
  description = "Nombre de conexion de Cloud SQL para el host de DATABASE_URL (/cloudsql/<este valor>). null sin Cloud SQL."
  value       = one(google_sql_database_instance.principal[*].connection_name)
}
