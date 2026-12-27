# Produccion: una instancia siempre encendida y Cloud SQL db-g1-small sin alta disponibilidad.
proyecto_id     = "vecino-seguro-prod"
entorno         = "prod"
rama_despliegue = "main"
min_instancias  = 1
max_instancias  = 3
crear_cloud_sql = true
# cuenta_facturacion = "XXXXXX-XXXXXX-XXXXXX"  # se completa en la Fase 2
# usar_proxy_secret  = true  # se descomenta en docs/DIA-26.md, paso 3 (ADR-132)
