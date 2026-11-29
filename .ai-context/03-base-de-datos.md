# 03 · Base de datos

> Actualizado: 2026-11-29

## Hoy: no hay base de datos propia

| Dónde | Qué guarda | Notas |
|---|---|---|
| `localStorage` del dispositivo | Reportes propios, alias, vínculos y claves del círculo | Se pierde al borrar el navegador |
| Upstash Redis | Sobres cifrados del círculo de cuidado | TTL de minutos; sin las variables, un `Map` en memoria |
| IPFS (Pinata) | Evidencia multimedia sin metadatos | Público y permanente: solo lo que el vecino decide subir |
| Arbitrum Sepolia | Hash del reporte, recompensas VSG, vínculo de identidad | Se retira (VS-01) |
| Cookie JWT (Auth.js) | Sesión de Google | Sin base de datos |

## Propuesto: Postgres

Esquema por definir en el ADR del backend (VS-02). Tablas mínimas acordadas:

| Tabla | Para qué |
|---|---|
| `reportes` | Hash canónico, categoría, zona, coordenada truncada, CID, fecha |
| `corroboraciones` | Quién corroboró qué reporte (cierra el hueco de la lista de corroboradores) |
| `registro_hashes` | Cadena de hashes encadenados, reemplazo del anclaje en blockchain |
| `pagos` | Más adelante: libro contable con claves de idempotencia |
