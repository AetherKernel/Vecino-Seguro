# Infraestructura del backend en Google Cloud (ADR-105). APAGADA en la Fase 1.
#
# Nada de esto se aplica hasta la Fase 2 del Plan Inicial, cuando exista la cuenta de
# facturacion y una persona del equipo ejecute `terraform apply` a mano. Ver README.md.

terraform {
  required_version = ">= 1.6"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.0"
    }
  }

  # Estado local por defecto. En la Fase 2 conviene moverlo a un bucket por entorno:
  # backend "gcs" {
  #   bucket = "vecino-seguro-<entorno>-tfstate"
  #   prefix = "backend"
  # }
}

provider "google" {
  project = var.proyecto_id
  region  = var.region

  # El presupuesto (google_billing_budget) responde 403 con credenciales de usuario sin estas dos lineas: la cuota
  # se cobra al propio proyecto y no al proyecto de Google asociado a gcloud.
  billing_project       = var.proyecto_id
  user_project_override = true
}
