# Alertas al 50, 75 y 90 % del credito del trial (Plan Inicial, Fase 2, paso 3).
# Una alerta avisa, no corta: el tope real de gasto es max_instancias del servicio.

resource "google_billing_budget" "trial" {
  count           = var.cuenta_facturacion == null ? 0 : 1
  billing_account = var.cuenta_facturacion
  display_name    = "vecino-seguro-${var.entorno}"

  budget_filter {
    projects = ["projects/${data.google_project.actual.number}"]
  }

  amount {
    specified_amount {
      currency_code = "USD"
      units         = tostring(var.presupuesto_usd)
    }
  }

  dynamic "threshold_rules" {
    for_each = [0.5, 0.75, 0.9]
    content {
      threshold_percent = threshold_rules.value
    }
  }

  depends_on = [google_project_service.apis]
}
