variable "proyecto_id" {
  description = "Proyecto de Google Cloud: vecino-seguro-staging o vecino-seguro-prod."
  type        = string
}

variable "entorno" {
  description = "staging o prod. Cambia nombres, escalado y si se crea Cloud SQL."
  type        = string

  validation {
    condition     = contains(["staging", "prod"], var.entorno)
    error_message = "El entorno debe ser staging o prod."
  }
}

variable "region" {
  description = "Region de Cloud Run, Artifact Registry y Cloud SQL (Sao Paulo, la mas cercana a Lima)."
  type        = string
  default     = "southamerica-east1"
}

variable "repositorio_github" {
  description = "Unico repositorio que puede desplegar con Workload Identity Federation."
  type        = string
  default     = "AetherKernel/Vecino-Seguro"
}

variable "rama_despliegue" {
  description = "Rama desde la que el workflow puede desplegar en este entorno."
  type        = string
  default     = "main"
}

variable "imagen" {
  description = "Imagen inicial del servicio. El workflow la reemplaza en cada despliegue."
  type        = string
  default     = "us-docker.pkg.dev/cloudrun/container/hello"
}

variable "min_instancias" {
  description = "0 en staging (escala a cero); 1 en prod para evitar arranques en frio."
  type        = number
  default     = 0
}

variable "max_instancias" {
  description = "Tope de instancias: limita el gasto de Cloud Run y las conexiones a la base (ADR-153)."
  type        = number
  default     = 2

  validation {
    condition     = var.max_instancias >= 1 && var.max_instancias <= 4
    error_message = "max_instancias debe estar entre 1 y 4: al desplegar se duplican, y db-g1-small admite 50 conexiones (ADR-153)."
  }
}

variable "crear_cloud_sql" {
  description = "true solo en prod: Cloud SQL db-g1-small sin alta disponibilidad. Staging usa Neon Free."
  type        = bool
  default     = false
}

variable "usar_webhook_autoridad" {
  description = "true crea el secreto ESCALATION_WEBHOOK_URL y lo pasa al servicio. Apagado: el aviso a la autoridad es simulado."
  type        = bool
  default     = false
}

variable "usar_proxy_secret" {
  description = "true crea el secreto PROXY_SECRET (ADR-132) y lo pasa al servicio. Su valor tiene que estar antes en Vercel (Production): si solo lo tiene el backend, todas las peticiones comparten un cupo."
  type        = bool
  default     = false
}

variable "cuenta_facturacion" {
  description = "ID de la cuenta de facturacion para las alertas de presupuesto. null = sin alertas."
  type        = string
  default     = null
}

variable "presupuesto_usd" {
  description = "Credito del trial que vigilan las alertas al 50, 75 y 90 %."
  type        = number
  default     = 300
}
